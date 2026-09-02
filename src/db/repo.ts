import { db, type Card, type Deck, type Session } from './db'
import { freshProgress } from './progress'

export interface NewCardInput {
  front: string
  back: string
  image?: string
}

// ---- Subjects ----

export function createSubject(name: string) {
  return db.subjects.add({ name: name.trim(), createdAt: Date.now() })
}

export function renameSubject(id: number, name: string) {
  return db.subjects.update(id, { name: name.trim() })
}

export function deleteSubject(id: number) {
  return db.transaction('rw', db.subjects, db.decks, db.cards, db.sessions, async () => {
    const deckIds = await db.decks.where('subjectId').equals(id).primaryKeys()
    await db.cards.where('deckId').anyOf(deckIds).delete()
    await db.sessions.where('deckId').anyOf(deckIds).delete()
    await db.decks.bulkDelete(deckIds)
    await db.subjects.delete(id)
  })
}

// ---- Decks ----

export function createDeck(subjectId: number, name: string, description = '') {
  return db.decks.add({
    subjectId,
    name: name.trim(),
    description: description.trim(),
    createdAt: Date.now(),
  })
}

export function updateDeck(id: number, changes: Partial<Pick<Deck, 'name' | 'description' | 'subjectId'>>) {
  return db.decks.update(id, changes)
}

export function deleteDeck(id: number) {
  return db.transaction('rw', db.decks, db.cards, db.sessions, async () => {
    await db.cards.where('deckId').equals(id).delete()
    await db.sessions.where('deckId').equals(id).delete()
    await db.decks.delete(id)
  })
}

// ---- Cards ----

export function addCards(deckId: number, inputs: NewCardInput[]) {
  return db.transaction('rw', db.cards, async () => {
    const existing = await db.cards.where('deckId').equals(deckId).toArray()
    const start = existing.reduce((max, c) => Math.max(max, c.position), -1) + 1
    const now = Date.now()
    const rows = inputs
      .map((input, i) => ({
        deckId,
        front: input.front.trim(),
        back: input.back.trim(),
        image: input.image || undefined,
        position: start + i,
        createdAt: now,
        ...freshProgress(),
      }))
      .filter((row) => row.front.length > 0 || row.back.length > 0 || row.image)
    await db.cards.bulkAdd(rows)
    return rows.length
  })
}

export function updateCard(id: number, changes: Partial<Pick<Card, 'front' | 'back' | 'image'>>) {
  return db.cards.update(id, changes)
}

export function deleteCard(id: number) {
  return db.cards.delete(id)
}

export function resetDeckProgress(deckId: number) {
  return db.transaction('rw', db.cards, db.sessions, async () => {
    await db.cards.where('deckId').equals(deckId).modify({ ...freshProgress() })
    await db.sessions.where('deckId').equals(deckId).delete()
  })
}

// ---- Sessions ----

export function startSession(deckId: number, mode: 'learn' | 'quiz') {
  return db.sessions.add({
    deckId,
    mode,
    startedAt: Date.now(),
    endedAt: null,
    correct: 0,
    incorrect: 0,
    newlyKnown: 0,
  })
}

export function updateSession(
  id: number,
  changes: Partial<Pick<Session, 'correct' | 'incorrect' | 'newlyKnown' | 'endedAt'>>,
) {
  return db.sessions.update(id, changes)
}

export function endSession(id: number) {
  return db.sessions.update(id, { endedAt: Date.now() })
}
