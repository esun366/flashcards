import { useState, type FormEvent } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useParams } from 'react-router-dom'
import { db } from '../db/db'
import { computeDeckStats } from '../db/progress'
import { createDeck, deleteDeck, updateDeck } from '../db/repo'
import { Breadcrumbs } from '../components/Breadcrumbs'
import { ProgressBar } from '../components/ProgressBar'
import { plural } from '../lib/format'
import { NotFound } from './NotFound'

export function SubjectPage() {
  const params = useParams()
  const subjectId = Number(params.subjectId)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [editingId, setEditingId] = useState<number | null>(null)
  const [editName, setEditName] = useState('')
  const [editDescription, setEditDescription] = useState('')

  const subject = useLiveQuery(() => db.subjects.get(subjectId), [subjectId])
  const decks = useLiveQuery(
    () => db.decks.where('subjectId').equals(subjectId).sortBy('name'),
    [subjectId],
  )
  const statsByDeck = useLiveQuery(async () => {
    if (!decks) return new Map<number, ReturnType<typeof computeDeckStats>>()
    const ids = decks.map((d) => d.id)
    const cards = await db.cards.where('deckId').anyOf(ids).toArray()
    const grouped = new Map<number, typeof cards>()
    for (const card of cards) {
      const list = grouped.get(card.deckId) ?? []
      list.push(card)
      grouped.set(card.deckId, list)
    }
    const now = Date.now()
    return new Map(ids.map((id) => [id, computeDeckStats(grouped.get(id) ?? [], now)]))
  }, [decks])

  if (subject === undefined) return null
  if (subject === null) return <NotFound />

  async function handleCreate(event: FormEvent) {
    event.preventDefault()
    if (!name.trim()) return
    await createDeck(subjectId, name, description)
    setName('')
    setDescription('')
  }

  async function handleRename(event: FormEvent) {
    event.preventDefault()
    if (editingId == null || !editName.trim()) return
    await updateDeck(editingId, { name: editName.trim(), description: editDescription.trim() })
    setEditingId(null)
  }

  async function handleDelete(id: number, deckName: string) {
    const stats = statsByDeck?.get(id)
    const detail = stats ? ` This removes ${plural(stats.total, 'card')} and all progress.` : ''
    if (!window.confirm(`Delete deck "${deckName}"?${detail}`)) return
    await deleteDeck(id)
  }

  return (
    <div className="page">
      <Breadcrumbs items={[{ label: 'Subjects', to: '/' }, { label: subject.name }]} />
      <div className="page-header">
        <h1>{subject.name}</h1>
      </div>

      <form className="stack-form" onSubmit={handleCreate}>
        <div className="inline-form">
          <input
            className="input"
            placeholder="New deck name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-label="New deck name"
          />
          <input
            className="input input-grow"
            placeholder="Description (optional)"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            aria-label="New deck description"
          />
          <button className="btn btn-primary" type="submit" disabled={!name.trim()}>
            Add deck
          </button>
        </div>
      </form>

      {decks && decks.length === 0 && <p className="empty">No decks in this subject yet.</p>}

      <ul className="tile-list">
        {decks?.map((deck) => {
          const stats = statsByDeck?.get(deck.id)
          const editing = editingId === deck.id
          return (
            <li key={deck.id} className="tile tile-column">
              {editing ? (
                <form className="stack-form" onSubmit={handleRename}>
                  <input
                    className="input"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    autoFocus
                    aria-label="Deck name"
                  />
                  <input
                    className="input"
                    value={editDescription}
                    onChange={(e) => setEditDescription(e.target.value)}
                    placeholder="Description"
                    aria-label="Deck description"
                  />
                  <div className="button-row">
                    <button className="btn btn-primary" type="submit">Save</button>
                    <button className="btn" type="button" onClick={() => setEditingId(null)}>Cancel</button>
                  </div>
                </form>
              ) : (
                <>
                  <div className="tile-row">
                    <div className="tile-main">
                      <Link className="tile-title" to={`/decks/${deck.id}`}>{deck.name}</Link>
                      {deck.description && <span className="tile-desc">{deck.description}</span>}
                      {stats && (
                        <span className="tile-meta">
                          {plural(stats.total, 'card')} · {stats.known} known · {stats.learning} learning · {stats.fresh} new
                          {stats.due > 0 && <span className="tile-due"> · {stats.due} due for review</span>}
                        </span>
                      )}
                    </div>
                    <div className="tile-actions">
                      <Link className="btn btn-sm" to={`/decks/${deck.id}/learn`}>Learn</Link>
                      <button
                        className="btn btn-ghost btn-sm"
                        onClick={() => {
                          setEditingId(deck.id)
                          setEditName(deck.name)
                          setEditDescription(deck.description)
                        }}
                      >
                        Edit
                      </button>
                      <button className="btn btn-ghost btn-sm btn-danger-text" onClick={() => handleDelete(deck.id, deck.name)}>
                        Delete
                      </button>
                    </div>
                  </div>
                  {stats && stats.total > 0 && <ProgressBar stats={stats} />}
                </>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
