/**
 * Fingerprint of an email address: the app ships with these instead of the
 * addresses, so nobody can read them in the published JavaScript.
 *
 * It is not a protection (whoever already knows an address can check it):
 * the data is protected by firestore.rules and storage.rules. A plain
 * synchronous hash is enough (cyrb53, 53 bits). Shared by the app and
 * scripts/instance.ts.
 */
export function emailFingerprint(email: string): string {
  const text = email.trim().toLowerCase()
  let a = 0xdeadbeef
  let b = 0x41c6ce57
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i)
    a = Math.imul(a ^ code, 2654435761)
    b = Math.imul(b ^ code, 1597334677)
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909)
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909)
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36)
}
