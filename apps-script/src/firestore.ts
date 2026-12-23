import { decodeFields, encodeFields, type Fields, type Plain } from './values'

/**
 * Minimal Firestore REST client. Requests carry the OAuth token of the Google
 * account running the script: an IAM principal of the Firebase project, so
 * the security rules (written for the app) don't apply to it.
 * https://firebase.google.com/docs/firestore/reference/rest
 */

export interface HttpRequest {
  method: 'get' | 'post' | 'patch' | 'delete'
  headers: Record<string, string>
  body?: string
}

export interface HttpResponse {
  status: number
  text: string
}

export type Http = (url: string, request: HttpRequest) => HttpResponse

export interface Doc {
  id: string
  /** Relative to the database root, e.g. "households/casa/expenses/abc". */
  path: string
  data: { [key: string]: Plain }
  updateTime: string
}

interface RawDoc {
  name: string
  fields?: Fields
  updateTime: string
}

export class FirestoreError extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export type Write =
  | {
      update: { name: string; fields: Fields }
      updateMask?: { fieldPaths: string[] }
      currentDocument?: { exists?: boolean; updateTime?: string }
      updateTransforms?: { fieldPath: string; setToServerValue: 'REQUEST_TIME' }[]
    }
  | { delete: string }

export class Firestore {
  private readonly http: Http
  private readonly projectId: string
  private readonly token: () => string

  constructor(http: Http, projectId: string, token: () => string) {
    this.http = http
    this.projectId = projectId
    this.token = token
  }

  private get database(): string {
    return `projects/${this.projectId}/databases/(default)`
  }

  /** Full resource name of a document path. */
  name(path: string): string {
    return `${this.database}/documents/${path}`
  }

  private url(suffix: string): string {
    return `https://firestore.googleapis.com/v1/${suffix}`
  }

  private call<T>(method: HttpRequest['method'], url: string, body?: unknown): T {
    const response = this.http(url, {
      method,
      headers: {
        Authorization: `Bearer ${this.token()}`,
        // Bill the Firebase project, not Apps Script's hidden one (where
        // the Firestore API isn't enabled).
        'X-Goog-User-Project': this.projectId,
        'Content-Type': 'application/json',
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    if (response.status < 200 || response.status >= 300) {
      let message = response.text
      try {
        message = (JSON.parse(response.text) as { error?: { message?: string } }).error?.message ?? message
      } catch {
        // Not JSON: keep the raw text.
      }
      throw new FirestoreError(response.status, `Firestore ${response.status}: ${message}`)
    }
    return (response.text ? JSON.parse(response.text) : {}) as T
  }

  private toDoc(raw: RawDoc): Doc {
    const path = raw.name.slice(`${this.database}/documents/`.length)
    return { id: path.split('/').pop() ?? '', path, data: decodeFields(raw.fields ?? {}), updateTime: raw.updateTime }
  }

  get(path: string): Doc | null {
    try {
      return this.toDoc(this.call<RawDoc>('get', this.url(this.name(path))))
    } catch (error) {
      if (error instanceof FirestoreError && error.status === 404) return null
      throw error
    }
  }

  /** Every document of a collection (paged). */
  list(collectionPath: string): Doc[] {
    const docs: Doc[] = []
    let pageToken = ''
    do {
      const query = `pageSize=300${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''}`
      const page = this.call<{ documents?: RawDoc[]; nextPageToken?: string }>(
        'get',
        this.url(`${this.name(collectionPath)}?${query}`),
      )
      docs.push(...(page.documents ?? []).map((d) => this.toDoc(d)))
      pageToken = page.nextPageToken ?? ''
    } while (pageToken)
    return docs
  }

  /** Documents of `collectionId` under `parentPath` with from <= field <= to, in order. */
  rangeQuery(parentPath: string, collectionId: string, field: string, from: string, to: string): Doc[] {
    const structuredQuery = {
      from: [{ collectionId }],
      where: {
        compositeFilter: {
          op: 'AND',
          filters: [
            { fieldFilter: { field: { fieldPath: field }, op: 'GREATER_THAN_OR_EQUAL', value: { stringValue: from } } },
            { fieldFilter: { field: { fieldPath: field }, op: 'LESS_THAN_OR_EQUAL', value: { stringValue: to } } },
          ],
        },
      },
      orderBy: [{ field: { fieldPath: field }, direction: 'ASCENDING' }],
    }
    const rows = this.call<{ document?: RawDoc }[]>('post', this.url(`${this.name(parentPath)}:runQuery`), {
      structuredQuery,
    })
    return rows.filter((r) => r.document).map((r) => this.toDoc(r.document as RawDoc))
  }

  beginTransaction(): string {
    return this.call<{ transaction: string }>('post', this.url(`${this.database}/documents:beginTransaction`), {
      options: { readWrite: {} },
    }).transaction
  }

  /** Reads documents inside a transaction; null for the missing ones, in input order. */
  batchGet(paths: string[], transaction?: string): (Doc | null)[] {
    if (paths.length === 0) return []
    const rows = this.call<{ found?: RawDoc; missing?: string }[]>(
      'post',
      this.url(`${this.database}/documents:batchGet`),
      { documents: paths.map((p) => this.name(p)), ...(transaction ? { transaction } : {}) },
    )
    const found = new Map<string, Doc>()
    for (const row of rows) if (row.found) found.set(row.found.name, this.toDoc(row.found))
    return paths.map((p) => found.get(this.name(p)) ?? null)
  }

  commit(writes: Write[], transaction?: string): void {
    this.call('post', this.url(`${this.database}/documents:commit`), {
      writes,
      ...(transaction ? { transaction } : {}),
    })
  }

  rollback(transaction: string): void {
    this.call('post', this.url(`${this.database}/documents:rollback`), { transaction })
  }

  /** Sets the given fields (others untouched), creating the document if needed. */
  merge(path: string, data: { [key: string]: Plain }): void {
    this.commit([
      {
        update: { name: this.name(path), fields: encodeFields(data) },
        updateMask: { fieldPaths: Object.keys(data).map((k) => `\`${k}\``) },
      },
    ])
  }
}
