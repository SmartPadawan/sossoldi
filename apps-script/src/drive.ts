import { fill } from '../../src/copy/it'
import { reports } from '../../src/copy/reports'
import { bucket, currentHouse } from './config'
import { myEmail, token } from './gas'
import { receiptFileName, receiptIdFromName, type DetailRow } from './report'

/**
 * Drive layout, one root per house (all in the Drive of the account running
 * the script):
 *   So'ssoldi – Report/{anno}/  reports of the owner's house
 *   So'ssoldi – Report ({casa})/{anno}/  reports of every other house,
 *     shared (view only) with that house's accounts
 *   …/{anno}/Scontrini/{anno}-{mm}/  receipt copies
 *   …/Backup/  weekly copies of the data, if the house wants them
 */

function isOwnersHouse(): boolean {
  return currentHouse().owner
}

/** Script property holding the root folder id (the owner's house keeps the original key). */
function rootKey(): string {
  return isOwnersHouse() ? 'ROOT_FOLDER_ID' : `ROOT_FOLDER_ID_${currentHouse().id}`
}

function rootName(): string {
  return isOwnersHouse() ? reports.rootFolder : fill(reports.houseRootFolder, { radice: reports.rootFolder, casa: currentHouse().id })
}

function child(parent: GoogleAppsScript.Drive.Folder, name: string): GoogleAppsScript.Drive.Folder {
  const found = parent.getFoldersByName(name)
  while (found.hasNext()) {
    const folder = found.next()
    if (!folder.isTrashed()) return folder
  }
  return parent.createFolder(name)
}

/** The current house's report root, remembered by id (it survives a rename). */
export function rootFolder(): GoogleAppsScript.Drive.Folder {
  const props = PropertiesService.getScriptProperties()
  const key = rootKey()
  const id = props.getProperty(key)
  if (id) {
    try {
      const folder = DriveApp.getFolderById(id)
      if (!folder.isTrashed()) return shared(folder)
    } catch {
      // Deleted: find or create it again.
    }
  }
  const folder = child(DriveApp.getRootFolder(), rootName())
  props.setProperty(key, folder.getId())
  return shared(folder)
}

/**
 * Another house's folder is shared, view only, with its accounts: they find
 * it in "Condivisi con me" and can download the reports. Whatever is inside
 * (years, reports, receipts) inherits the access.
 */
function shared(folder: GoogleAppsScript.Drive.Folder): GoogleAppsScript.Drive.Folder {
  if (isOwnersHouse()) return folder
  const me = myEmail().toLowerCase()
  const already = new Set(
    [...folder.getViewers(), ...folder.getEditors()].map((u) => u.getEmail().toLowerCase()),
  )
  for (const email of currentHouse().emails) {
    if (email !== me && !already.has(email)) folder.addViewer(email)
  }
  return folder
}

export function yearFolder(year: number): GoogleAppsScript.Drive.Folder {
  return child(rootFolder(), String(year))
}

export function backupFolder(): GoogleAppsScript.Drive.Folder {
  return child(rootFolder(), reports.backupFolder)
}

function receiptsFolder(year: number, month: number): GoogleAppsScript.Drive.Folder {
  return child(child(yearFolder(year), reports.receiptsFolder), `${year}-${String(month).padStart(2, '0')}`)
}

function download(path: string): GoogleAppsScript.Base.Blob | null {
  const url = `https://storage.googleapis.com/storage/v1/b/${bucket()}/o/${encodeURIComponent(path)}?alt=media`
  const response = UrlFetchApp.fetch(url, { headers: { Authorization: `Bearer ${token()}` }, muteHttpExceptions: true })
  const status = response.getResponseCode()
  if (status === 404) return null
  if (status !== 200) throw new Error(`Storage ${status}: ${response.getContentText().slice(0, 200)}`)
  return response.getBlob()
}

/**
 * Copies the receipts of these rows (same month) to Drive, once: a copy
 * already there (found by the expense id in its name) is reused.
 * Returns expense id → Drive link.
 */
export function copyReceipts(rows: DetailRow[], year: number, month: number): Map<string, string> {
  const links = new Map<string, string>()
  const withReceipt = rows.filter((r) => r.receiptPath)
  if (withReceipt.length === 0) return links
  const folder = receiptsFolder(year, month)
  const existing = new Map<string, GoogleAppsScript.Drive.File>()
  const files = folder.getFiles()
  while (files.hasNext()) {
    const file = files.next()
    const id = receiptIdFromName(file.getName())
    if (id && !file.isTrashed()) existing.set(id, file)
  }
  for (const row of withReceipt) {
    let file = existing.get(row.id)
    if (!file) {
      const blob = download(row.receiptPath as string)
      if (!blob) continue
      file = folder.createFile(blob.setName(receiptFileName(row)))
    }
    links.set(row.id, file.getUrl())
  }
  return links
}

/** An existing spreadsheet with this name in the folder, or a new one there. */
export function spreadsheetIn(folder: GoogleAppsScript.Drive.Folder, name: string): GoogleAppsScript.Spreadsheet.Spreadsheet {
  const found = folder.getFilesByName(name)
  while (found.hasNext()) {
    const file = found.next()
    if (!file.isTrashed() && file.getMimeType() === MimeType.GOOGLE_SHEETS) return SpreadsheetApp.openById(file.getId())
  }
  const spreadsheet = SpreadsheetApp.create(name)
  DriveApp.getFileById(spreadsheet.getId()).moveTo(folder)
  return spreadsheet
}
