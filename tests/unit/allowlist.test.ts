import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  housesInRules,
  parseHouses,
  readFailure,
  rulesWithHouses,
  housesForApp,
  accessChanges,
  envFile,
} from '../../scripts/instance.ts'
import { householdOf, HOUSES, memberIndex, readHouses } from '../../src/config/allowlist.ts'
import { emailFingerprint } from '../../src/config/fingerprint.ts'

const firestoreRules = readFileSync('firestore.rules', 'utf8')
const storageRules = readFileSync('storage.rules', 'utf8')

describe('allowlist', () => {
  it('has the same invented houses in .env, Firestore rules and Storage rules', () => {
    const inRules = housesInRules(firestoreRules)
    expect(housesInRules(storageRules)).toEqual(inRules)
    expect([...inRules].map(([email, id]) => [emailFingerprint(email), id])).toEqual(
      HOUSES.flatMap((h) => h.accounts.map((print) => [print, h.id])),
    )
  })

  it('keeps real emails out of the repository: only example.com in the rules', () => {
    for (const email of housesInRules(firestoreRules).keys()) expect(email).toMatch(/@example\.com$/)
  })

  it('finds the house of an email, case-insensitively', () => {
    expect(householdOf('Anna@Example.com')?.id).toBe('casa')
    expect(householdOf('mina@example.com')?.id).toBe('amici')
    expect(householdOf('someone@example.com')).toBeNull()
    expect(householdOf(null)).toBeNull()
    expect(householdOf('')).toBeNull()
    expect([memberIndex('anna@example.com'), memberIndex('MARCO@example.com'), memberIndex('x@example.com')]).toEqual([
      0, 1, 0,
    ])
  })

  it('opens no house when nothing is configured', () => {
    expect(readHouses(undefined)).toEqual([])
    expect(readHouses('')).toEqual([])
  })
})

describe('EMAIL_AUTORIZZATE', () => {
  it('reads plain emails as the only house, "casa"', () => {
    const expected = [{ id: 'casa', emails: ['a@gmail.com', 'b@gmail.com'] }]
    expect(parseHouses('A@gmail.com, b@gmail.com')).toEqual(expected)
    expect(parseHouses('a@gmail.com\r\n\r\nb@gmail.com\n')).toEqual(expected)
  })

  it('reads a house per line, in order', () => {
    expect(parseHouses('# noi\nCasa: a@gmail.com; b@gmail.com\n  amici : c.d@gmail.com')).toEqual([
      { id: 'casa', emails: ['a@gmail.com', 'b@gmail.com'] },
      { id: 'amici', emails: ['c.d@gmail.com'] },
    ])
  })

  it.each([
    ['', /vuoto/],
    ['casa: a@gmail.com\nb@gmail.com', /ogni riga/],
    ['casa mia: a@gmail.com', /senza spazi/],
    ['casa:', /nessuna email/],
    ['casa: a@gmail', /1ª email/],
    ["casa: a'b@gmail.com", /1ª email/],
    ['casa: a@gmail.com\ncasa: b@gmail.com', /stesso nome/],
    ['casa: a@gmail.com\namici: A@gmail.com', /due volte/],
  ])('refuses %j without quoting any email', (text, message) => {
    let error = ''
    try {
      parseHouses(text)
    } catch (e) {
      error = (e as Error).message
    }
    expect(error).toMatch(message)
    expect(error).not.toContain('gmail')
  })
})

describe('publishing', () => {
  const houses = parseHouses('casa: a@gmail.com, b@gmail.com\namici: c@gmail.com')

  it('replaces the invented accounts in both rules files and nothing else', () => {
    for (const source of [firestoreRules, storageRules]) {
      const rules = rulesWithHouses(source, houses)
      expect([...housesInRules(rules)]).toEqual([
        ['a@gmail.com', 'casa'],
        ['b@gmail.com', 'casa'],
        ['c@gmail.com', 'amici'],
      ])
      expect(rules).not.toContain('example.com')
      // Putting the invented ones back gives the original file.
      expect(
        rulesWithHouses(rules, parseHouses('casa: anna@example.com, marco@example.com\namici: mina@example.com')),
      ).toBe(source)
    }
  })

  it('gives the app fingerprints, not emails', () => {
    const env = envFile('mio-progetto', { apiKey: 'k', storageBucket: 's', appId: 'x' }, houses)
    expect(env).not.toContain('gmail')
    expect(env).toContain('VITE_FIREBASE_AUTH_DOMAIN=mio-progetto.web.app\n')
    const read = readHouses(housesForApp(houses))
    expect(householdOf('B@gmail.com', read)?.id).toBe('casa')
    expect(householdOf('c@gmail.com', read)?.id).toBe('amici')
    expect(householdOf('anna@example.com', read)).toBeNull()
  })

  it('notices a house left without accounts, e.g. for a misspelled name', () => {
    const before = housesInRules(rulesWithHouses(firestoreRules, houses))
    const typo = housesInRules(
      rulesWithHouses(firestoreRules, parseHouses('case: a@gmail.com, b@gmail.com\namici: c@gmail.com')),
    )
    expect(accessChanges(before, before)).toEqual({ added: 0, removed: 0, moved: 0, closed: [] })
    expect(accessChanges(before, typo)).toEqual({ added: 0, removed: 0, moved: 2, closed: ['casa'] })
  })

  it('takes for missing only what surely is: photos must not vanish for a hiccup', () => {
    const failure = (status: number, reason?: string) => ({
      response: { status, data: { error: { details: reason ? [{ reason }] : [] } } },
    })
    expect(readFailure(failure(404))).toBe('missing')
    expect(readFailure(failure(403, 'SERVICE_DISABLED'))).toBe('missing')
    expect(
      [failure(403), failure(403, 'IAM_PERMISSION_DENIED'), failure(500), new Error('timeout'), null].map(readFailure),
    ).toEqual(Array(5).fill('unknown'))
  })

  it('knows which copy it is', () => {
    expect(envFile('p', {}, houses, null, 'anna/sossoldi')).toContain('VITE_REPOSITORY=anna/sossoldi\n')
    expect(envFile('p', {}, houses)).toContain('VITE_FIREBASE_STORAGE_BUCKET=\n')
  })
})
