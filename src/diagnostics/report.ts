import type { AppState } from './state'

/**
 * The text to send to whoever helps. For a person or an AI who knows the
 * code, so: plain lines, stable names. No expense, amount, name or email.
 */
export function reportText(state: AppState, device: { agent: string; installed: boolean; width: number }): string {
  const time = (ms: number | null | undefined) => (ms ? new Date(ms).toISOString().slice(0, 16).replace('T', ' ') : '-')
  const { history, script } = state
  const lines = [
    `So'ssoldi – resoconto del ${time(state.at)} (ora UTC)`,
    `Versione: ${state.version}`,
    `Telefono: ${device.agent}`,
    `App installata: ${device.installed ? 'sì' : 'no'}, larghezza ${device.width}`,
    `Rete: ${state.online ? 'sì' : 'no'}; server: ${state.connected ? 'collegato' : `ultimo contatto ${time(state.lastServer)}`}`,
    `In attesa: ${state.waiting}; rifiutati: ${state.refused}; foto: ${state.photos ?? '?'}`,
    history
      ? `Storico: ${history.count} spese, ${history.complete ? 'completo' : 'incompleto'}, controllato ${time(history.syncedAt)}`
      : 'Storico: non leggibile',
    `Spazio: ${state.spaceBytes === null ? '?' : `${Math.round(state.spaceBytes / 1_048_576)} MB`}`,
    script
      ? `Script: ricorrenti ${time(script.recurringAt)}, backup ${time(script.backupAt)}, ${script.upToDate ? 'aggiornato' : 'vecchio'}${script.failedJob ? `, fallito: ${script.failedJob}` : ''}`
      : `Script: ${script === null ? 'non attivo' : 'non si sa'}`,
    '',
    state.errors.length === 0 ? 'Errori: nessuno' : 'Errori, dal più recente:',
    ...state.errors.map((e) => `${time(e.at)}${e.times > 1 ? ` ×${e.times}` : ''} ${e.text}`),
  ]
  return lines.join('\n')
}

export function thisDevice() {
  return {
    agent: navigator.userAgent,
    installed: window.matchMedia('(display-mode: standalone)').matches,
    width: window.innerWidth,
  }
}
