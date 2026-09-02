import { useState } from 'react'
import type { Card } from '../db/db'
import { isDue } from '../db/progress'
import { deleteCard, updateCard } from '../db/repo'
import { CardEditor } from './CardEditor'
import { StatusBadge } from './StatusBadge'
import { formatRelativeDue } from '../lib/format'

export function CardList({ cards }: { cards: Card[] }) {
  const [editingId, setEditingId] = useState<number | null>(null)
  const [now] = useState(() => Date.now())

  async function handleDelete(card: Card) {
    if (!window.confirm(`Delete card "${card.front || card.back}"?`)) return
    await deleteCard(card.id)
  }

  if (cards.length === 0) {
    return <p className="empty">This deck has no cards yet. Add one above or import a list.</p>
  }

  return (
    <ol className="card-list">
      {cards.map((card, index) => (
        <li key={card.id} className="card-row">
          {editingId === card.id ? (
            <CardEditor
              initial={{ front: card.front, back: card.back, image: card.image }}
              submitLabel="Save"
              onCancel={() => setEditingId(null)}
              onSubmit={async (draft) => {
                await updateCard(card.id, { front: draft.front, back: draft.back, image: draft.image })
                setEditingId(null)
              }}
            />
          ) : (
            <>
              <span className="card-row-index">{index + 1}</span>
              <div className="card-row-body">
                <div className="card-row-sides">
                  <div className="card-row-side">
                    {card.image && <img className="image-thumb" src={card.image} alt="" />}
                    <span>{card.front}</span>
                  </div>
                  <div className="card-row-side card-row-back">{card.back}</div>
                </div>
                <div className="card-row-meta">
                  <StatusBadge status={card.status} due={isDue(card, now)} />
                  <span className="muted">
                    {card.timesSeen === 0
                      ? 'not studied yet'
                      : `${card.timesCorrect}/${card.timesSeen} correct`}
                    {card.status === 'known' && card.dueAt != null && ` · ${formatRelativeDue(card.dueAt, now)}`}
                  </span>
                </div>
              </div>
              <div className="card-row-actions">
                <button className="btn btn-ghost btn-sm" onClick={() => setEditingId(card.id)}>Edit</button>
                <button className="btn btn-ghost btn-sm btn-danger-text" onClick={() => handleDelete(card)}>Delete</button>
              </div>
            </>
          )}
        </li>
      ))}
    </ol>
  )
}
