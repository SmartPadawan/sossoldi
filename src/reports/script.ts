import { versione } from '../../apps-script/dist/versione.json'

/** Version of the report script that comes with this app. */
export const SCRIPT_VERSION: string = versione

/** Puts this installation's settings at the top of the script (see scripts/build-apps-script.mjs). */
export function withSettings(code: string, project: string, bucket: string): string {
  const fill = (text: string, name: string, value: string) => {
    const empty = `var ${name} = ''`
    if (!text.includes(empty)) throw new Error(`${name} not found in the script`)
    return text.replace(empty, () => `var ${name} = ${JSON.stringify(value)}`)
  }
  return fill(fill(code, 'PROGETTO_FIREBASE', project), 'ARCHIVIO_FOTO', bucket)
}

/** The two files to paste into the Apps Script editor, loaded on demand (about 75 kB). */
export async function loadScriptFiles(project: string, bucket: string): Promise<{ code: string; manifest: string }> {
  const [code, manifest] = await Promise.all([
    import('../../apps-script/dist/Codice.js?raw'),
    import('../../apps-script/dist/appsscript.json?raw'),
  ])
  return { code: withSettings(code.default, project, bucket), manifest: manifest.default }
}
