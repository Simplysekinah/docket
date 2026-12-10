/**
 * The mock API's database: IndexedDB in the browser, so changes survive a
 * refresh just as they would with a real server.
 *
 * The first visit seeds it from the generator. Bump SEED_VERSION whenever the
 * seed or the stored shape changes, and every browser reseeds on its next load.
 */
import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { LegalRequest, Message, Person, PolicyDoc } from '../domain/schemas'
import { generateSeed, type DraftScript } from './seed/generate'

export const SEED_VERSION = 2
const DB_NAME = 'docket-mock-api'

interface SeedMeta {
  version: number
  seededAt: string
}

interface DocketDb extends DBSchema {
  people: { key: string; value: Person }
  policyDocs: { key: string; value: PolicyDoc }
  requests: { key: string; value: LegalRequest }
  messages: { key: string; value: Message; indexes: { byRequest: string } }
  draftScripts: { key: string; value: DraftScript }
  meta: { key: string; value: SeedMeta }
}

export type Db = IDBPDatabase<DocketDb>
export const STORE_NAMES = [
  'people',
  'policyDocs',
  'requests',
  'messages',
  'draftScripts',
  'meta',
] as const

let dbPromise: Promise<Db> | undefined

export function getDb(): Promise<Db> {
  dbPromise ??= openDB<DocketDb>(DB_NAME, 1, {
    upgrade(db) {
      db.createObjectStore('people', { keyPath: 'id' })
      db.createObjectStore('policyDocs', { keyPath: 'id' })
      db.createObjectStore('requests', { keyPath: 'id' })
      db.createObjectStore('messages', { keyPath: 'id' }).createIndex('byRequest', 'requestId')
      db.createObjectStore('draftScripts', { keyPath: 'requestId' })
      db.createObjectStore('meta')
    },
  })
  return dbPromise
}

/** Wipe everything and load a fresh seed, with dates relative to `now`. */
export async function resetDb(now: Date = new Date()): Promise<void> {
  const db = await getDb()
  const seed = generateSeed({ now })
  const tx = db.transaction(STORE_NAMES, 'readwrite')
  await Promise.all(STORE_NAMES.map((name) => tx.objectStore(name).clear()))
  await Promise.all([
    ...seed.people.map((item) => tx.objectStore('people').put(item)),
    ...seed.policyDocs.map((item) => tx.objectStore('policyDocs').put(item)),
    ...seed.requests.map((item) => tx.objectStore('requests').put(item)),
    ...seed.messages.map((item) => tx.objectStore('messages').put(item)),
    ...seed.draftScripts.map((item) => tx.objectStore('draftScripts').put(item)),
    tx.objectStore('meta').put({ version: SEED_VERSION, seededAt: now.toISOString() }, 'seed'),
  ])
  await tx.done
}

/** Seed on the first visit, or when the seed version has changed. */
export async function ensureSeeded(now: Date = new Date()): Promise<void> {
  const db = await getDb()
  const meta = await db.get('meta', 'seed')
  if (meta?.version !== SEED_VERSION) {
    await resetDb(now)
  }
}
