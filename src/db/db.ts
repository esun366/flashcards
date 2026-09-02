import Dexie, { type EntityTable } from 'dexie'

export type CardStatus = 'new' | 'learning' | 'known'
export type StudyMode = 'learn' | 'quiz'

export interface Subject {
  id: number
  name: string
  createdAt: number
}

export interface Deck {
  id: number
  subjectId: number
  name: string
  description: string
  createdAt: number
}

export interface Card {
  id: number
  deckId: number
  front: string
  back: string
  /** Optional image stored as a data URL. */
  image?: string
  position: number
  createdAt: number
  // Study state (per card, and therefore per deck since a card belongs to one deck)
  status: CardStatus
  timesSeen: number
  timesCorrect: number
  /** Consecutive correct answers; reset on a miss. */
  streak: number
  /** Leitner box for known cards (0 = not yet known). */
  box: number
  /** When a known card should resurface for review. */
  dueAt: number | null
  lastSeenAt: number | null
}

export interface Session {
  id: number
  deckId: number
  mode: StudyMode
  startedAt: number
  endedAt: number | null
  correct: number
  incorrect: number
  /** Cards that reached "known" during this session. */
  newlyKnown: number
}

export const db = new Dexie('flashcards') as Dexie & {
  subjects: EntityTable<Subject, 'id'>
  decks: EntityTable<Deck, 'id'>
  cards: EntityTable<Card, 'id'>
  sessions: EntityTable<Session, 'id'>
}

db.version(1).stores({
  subjects: '++id, name',
  decks: '++id, subjectId',
  cards: '++id, deckId, status, dueAt',
  sessions: '++id, deckId, startedAt',
})
