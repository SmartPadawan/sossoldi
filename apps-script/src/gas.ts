import { projectId, TIME_ZONE } from './config'
import { Firestore, type Http } from './firestore'

/** Apps Script adapters (UrlFetchApp, OAuth token, dates in Rome). */

export const http: Http = (url, request) => {
  const response = UrlFetchApp.fetch(url, {
    method: request.method,
    headers: request.headers,
    payload: request.body,
    muteHttpExceptions: true,
  })
  return { status: response.getResponseCode(), text: response.getContentText() }
}

/** The token of the account running the script, with the scopes of appsscript.json. */
export function token(): string {
  return ScriptApp.getOAuthToken()
}

export function firestore(): Firestore {
  return new Firestore(http, projectId(), token)
}

/** Today in Rome, "YYYY-MM-DD". */
export function todayRome(): string {
  return Utilities.formatDate(new Date(), TIME_ZONE, 'yyyy-MM-dd')
}

export function nowLabel(): string {
  return Utilities.formatDate(new Date(), TIME_ZONE, 'dd/MM/yyyy HH:mm')
}

export function myEmail(): string {
  return Session.getEffectiveUser().getEmail()
}
