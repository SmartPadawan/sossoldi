/**
 * This file is the same for every installation: which Firebase project to
 * work on is a script property (Project settings > Script properties), so
 * it survives pasting a new version of the code. SETUP.md §19.2.
 */
const PROJECT_PROPERTY = 'PROGETTO_FIREBASE'
/** Only needed when the bucket hasn't the usual name. */
const BUCKET_PROPERTY = 'ARCHIVIO_FOTO'

function property(name: string): string {
  return (PropertiesService.getScriptProperties().getProperty(name) ?? '').trim()
}

export function projectId(): string {
  const id = property(PROJECT_PROPERTY)
  if (!id) {
    throw new Error(
      `Manca la proprietà ${PROJECT_PROPERTY}: Impostazioni progetto > Proprietà script > Aggiungi, con l'ID del progetto Firebase (SETUP.md, 19.2).`,
    )
  }
  return id
}

export function bucket(): string {
  return property(BUCKET_PROPERTY) || `${projectId()}.firebasestorage.app`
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
