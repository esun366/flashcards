import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/db'

export function useDeckId(param: string | undefined): number | null {
  const id = Number(param)
  return Number.isInteger(id) && id > 0 ? id : null
}

/** Live deck, its subject and its cards (sorted by position). */
export function useDeckData(deckId: number | null) {
  const deck = useLiveQuery(() => (deckId ? db.decks.get(deckId) : undefined), [deckId])
  const subject = useLiveQuery(
    () => (deck ? db.subjects.get(deck.subjectId) : undefined),
    [deck?.subjectId],
  )
  const cards = useLiveQuery(
    async () => {
      if (!deckId) return []
      const rows = await db.cards.where('deckId').equals(deckId).toArray()
      return rows.sort((a, b) => a.position - b.position || a.id - b.id)
    },
    [deckId],
  )
  const loading = deck === undefined || cards === undefined
  return { deck: deck ?? null, subject: subject ?? null, cards: cards ?? [], loading }
}
