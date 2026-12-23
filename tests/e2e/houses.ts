import type { HouseEmails } from '../../scripts/instance.ts'

/** Every worker has its own two houses: tests run side by side without meeting. */
export const WORKERS = 4

export interface WorkerHouses {
  id: string
  anna: string
  marco: string
  /** Another house, that must never see the first. */
  guestId: string
  guest: string
}

export function housesOf(worker: number): WorkerHouses {
  return {
    id: `casa${worker}`,
    anna: `anna${worker}@example.com`,
    marco: `marco${worker}@example.com`,
    guestId: `amici${worker}`,
    guest: `mina${worker}@example.com`,
  }
}

export const STRANGER = 'estraneo@example.com'

export const E2E_HOUSES: HouseEmails[] = Array.from({ length: WORKERS }, (_, n) => housesOf(n)).flatMap((h) => [
  { id: h.id, emails: [h.anna, h.marco] },
  { id: h.guestId, emails: [h.guest] },
])
