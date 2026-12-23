/**
 * What a car runs on. Its fuel type decides which energies it can take on,
 * and so the units everywhere (litres, kg, kWh). No Firestore here.
 */

export const ENERGIES = ['petrol', 'diesel', 'lpg', 'methane', 'electricity'] as const
export type Energy = (typeof ENERGIES)[number]

export const CAR_FUELS = ['petrol', 'diesel', 'hybrid', 'plugin', 'electric', 'lpg', 'methane'] as const
export type CarFuel = (typeof CAR_FUELS)[number]

/** The main one first. LPG and methane cars also burn petrol; a plug-in also charges. */
export const FUEL_ENERGIES: Record<CarFuel, readonly Energy[]> = {
  petrol: ['petrol'],
  diesel: ['diesel'],
  hybrid: ['petrol'],
  plugin: ['petrol', 'electricity'],
  electric: ['electricity'],
  lpg: ['lpg', 'petrol'],
  methane: ['methane', 'petrol'],
}

export const ENERGY_UNIT: Record<Energy, 'l' | 'kg' | 'kWh'> = {
  petrol: 'l',
  diesel: 'l',
  lpg: 'l',
  methane: 'kg',
  electricity: 'kWh',
}
