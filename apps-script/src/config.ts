/**
 * Settings of this installation, at the top of the pasted file: the app's
 * "Copia lo script" button fills them in (Altro > Report su Drive). Copied
 * from the repository instead they are empty, and the script properties of
 * the same names are used. SETUP.md §19.2.
 */
declare const PROGETTO_FIREBASE: string
declare const ARCHIVIO_FOTO: string
declare const VERSIONE_SCRIPT: string

export function scriptVersion(): string {
  return VERSIONE_SCRIPT
}

function property(name: string): string {
  return (PropertiesService.getScriptProperties().getProperty(name) ?? '').trim()
}

export function projectId(): string {
  const id = PROGETTO_FIREBASE || property('PROGETTO_FIREBASE')
  if (!id) {
    throw new Error(
      "Non so su quale progetto Firebase lavorare: copia lo script dall'app (Altro > Report su Drive), che lo scrive da sola.",
    )
  }
  return id
}

export function bucket(): string {
  return ARCHIVIO_FOTO || property('ARCHIVIO_FOTO') || `${projectId()}.firebasestorage.app`
}

export interface House {
  /** households/{id}; also names its report folder and its emails. */
  id: string
  /** The accounts that opened the app in this house. */
  emails: readonly string[]
  /** The house of the account running the script: its folder isn't shared by the script. */
  owner: boolean
}

/**
 * The house being worked on: every job runs once per house (see
 * eachHouse in main.ts), each in its own households/{id} and Drive folder.
 */
let current: House | null = null

export function setHousehold(house: House): void {
  current = house
}

export function currentHouse(): House {
  if (!current) throw new Error('No house selected')
  return current
}

/** Firestore path of the current house, "households/{id}". */
export function household(): string {
  return `households/${currentHouse().id}`
}
export const TIME_ZONE = 'Europe/Rome'
export const GENERALI_ID = 'generali'
