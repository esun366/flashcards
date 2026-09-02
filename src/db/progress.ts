import type { Card } from './db'

/** Consecutive "Got it" grades needed before a card counts as known. */
export const KNOWN_STREAK = 2

/** Review intervals (days) for each Leitner box, starting at box 1. */
export const REVIEW_INTERVALS_DAYS = [1, 3, 7, 14, 30, 60]

const DAY_MS = 24 * 60 * 60 * 1000

export type ProgressFields = Pick<
  Card,
  'status' | 'timesSeen' | 'timesCorrect' | 'streak' | 'box' | 'dueAt' | 'lastSeenAt'
>

export function freshProgress(): ProgressFields {
  return {
    status: 'new',
    timesSeen: 0,
    timesCorrect: 0,
    streak: 0,
    box: 0,
    dueAt: null,
    lastSeenAt: null,
  }
}

export function intervalForBox(box: number): number {
  const index = Math.min(Math.max(box, 1), REVIEW_INTERVALS_DAYS.length) - 1
  return REVIEW_INTERVALS_DAYS[index] * DAY_MS
}

/**
 * Apply a self-grade to a card's study state and return the new state.
 * - Miss: streak resets, card goes back to "learning" and leaves the review schedule.
 * - Hit on a known card: promote one Leitner box and push the due date out.
 * - Hit on a new/learning card: bump the streak; once it reaches KNOWN_STREAK
 *   the card becomes known and enters box 1.
 */
export function gradeCard(card: ProgressFields, correct: boolean, now = Date.now()): ProgressFields {
  const next: ProgressFields = {
    status: card.status,
    timesSeen: card.timesSeen + 1,
    timesCorrect: card.timesCorrect,
    streak: card.streak,
    box: card.box,
    dueAt: card.dueAt,
    lastSeenAt: now,
  }

  if (!correct) {
    next.streak = 0
    next.status = 'learning'
    next.box = 0
    next.dueAt = null
    return next
  }

  next.timesCorrect += 1
  next.streak += 1

  if (card.status === 'known') {
    next.box = Math.min(card.box + 1, REVIEW_INTERVALS_DAYS.length)
    next.dueAt = now + intervalForBox(next.box)
  } else if (next.streak >= KNOWN_STREAK) {
    next.status = 'known'
    next.box = 1
    next.dueAt = now + intervalForBox(1)
  } else {
    next.status = 'learning'
  }

  return next
}

export function isDue(card: ProgressFields, now = Date.now()): boolean {
  return card.status === 'known' && card.dueAt != null && card.dueAt <= now
}

/** True when a card belongs in a Learn queue: not yet known, or known but due for review. */
export function needsStudy(card: ProgressFields, now = Date.now()): boolean {
  return card.status !== 'known' || isDue(card, now)
}

export interface DeckStats {
  total: number
  known: number
  learning: number
  fresh: number
  due: number
  timesSeen: number
  timesCorrect: number
  /** 0–100, or null when nothing has been studied yet. */
  accuracy: number | null
}

export function computeDeckStats(cards: ProgressFields[], now = Date.now()): DeckStats {
  const stats: DeckStats = {
    total: cards.length,
    known: 0,
    learning: 0,
    fresh: 0,
    due: 0,
    timesSeen: 0,
    timesCorrect: 0,
    accuracy: null,
  }
  for (const card of cards) {
    if (card.status === 'known') stats.known += 1
    else if (card.status === 'learning') stats.learning += 1
    else stats.fresh += 1
    if (isDue(card, now)) stats.due += 1
    stats.timesSeen += card.timesSeen
    stats.timesCorrect += card.timesCorrect
  }
  if (stats.timesSeen > 0) {
    stats.accuracy = Math.round((stats.timesCorrect / stats.timesSeen) * 100)
  }
  return stats
}

export function shuffle<T>(items: readonly T[]): T[] {
  const result = items.slice()
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}
