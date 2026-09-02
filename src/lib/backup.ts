import { db, type Card, type Deck, type Session, type Subject } from '../db/db'

export interface Backup {
  app: 'flashcards'
  version: 1
  exportedAt: number
  subjects: Subject[]
  decks: Deck[]
  cards: Card[]
  sessions: Session[]
}

export async function exportBackup(): Promise<Backup> {
  const [subjects, decks, cards, sessions] = await Promise.all([
    db.subjects.toArray(),
    db.decks.toArray(),
    db.cards.toArray(),
    db.sessions.toArray(),
  ])
  return { app: 'flashcards', version: 1, exportedAt: Date.now(), subjects, decks, cards, sessions }
}

function isBackup(value: unknown): value is Backup {
  if (!value || typeof value !== 'object') return false
  const v = value as Record<string, unknown>
  return v.app === 'flashcards' && Array.isArray(v.subjects) && Array.isArray(v.decks) && Array.isArray(v.cards)
}

/**
 * Replace everything in the database with the contents of a backup file.
 * Ids are preserved so relationships stay intact.
 */
export async function restoreBackup(json: string) {
  const parsed: unknown = JSON.parse(json)
  if (!isBackup(parsed)) {
    throw new Error('That file is not a Flashcards backup.')
  }
  await db.transaction('rw', db.subjects, db.decks, db.cards, db.sessions, async () => {
    await Promise.all([db.subjects.clear(), db.decks.clear(), db.cards.clear(), db.sessions.clear()])
    await db.subjects.bulkAdd(parsed.subjects)
    await db.decks.bulkAdd(parsed.decks)
    await db.cards.bulkAdd(parsed.cards)
    await db.sessions.bulkAdd(parsed.sessions ?? [])
  })
}
