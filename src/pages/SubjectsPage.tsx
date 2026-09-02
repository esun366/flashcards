import { useRef, useState, type FormEvent } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router-dom'
import { db } from '../db/db'
import { createSubject, deleteSubject, renameSubject } from '../db/repo'
import { exportBackup, restoreBackup } from '../lib/backup'
import { downloadText } from '../lib/importExport'
import { plural } from '../lib/format'

export function SubjectsPage() {
  const [name, setName] = useState('')
  const [editingId, setEditingId] = useState<number | null>(null)
  const [editName, setEditName] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  const subjects = useLiveQuery(() => db.subjects.orderBy('name').toArray(), [])
  const deckCounts = useLiveQuery(async () => {
    const decks = await db.decks.toArray()
    const cards = await db.cards.toArray()
    const cardsPerDeck = new Map<number, number>()
    for (const card of cards) cardsPerDeck.set(card.deckId, (cardsPerDeck.get(card.deckId) ?? 0) + 1)
    const result = new Map<number, { decks: number; cards: number }>()
    for (const deck of decks) {
      const entry = result.get(deck.subjectId) ?? { decks: 0, cards: 0 }
      entry.decks += 1
      entry.cards += cardsPerDeck.get(deck.id) ?? 0
      result.set(deck.subjectId, entry)
    }
    return result
  }, [])

  async function handleCreate(event: FormEvent) {
    event.preventDefault()
    if (!name.trim()) return
    await createSubject(name)
    setName('')
  }

  async function handleRename(event: FormEvent) {
    event.preventDefault()
    if (editingId == null || !editName.trim()) return
    await renameSubject(editingId, editName)
    setEditingId(null)
  }

  async function handleDelete(id: number, subjectName: string) {
    const counts = deckCounts?.get(id)
    const detail = counts ? ` This removes ${plural(counts.decks, 'deck')} and ${plural(counts.cards, 'card')}.` : ''
    if (!window.confirm(`Delete "${subjectName}"?${detail}`)) return
    await deleteSubject(id)
  }

  async function handleExportBackup() {
    const backup = await exportBackup()
    const stamp = new Date().toISOString().slice(0, 10)
    downloadText(`flashcards-backup-${stamp}.json`, JSON.stringify(backup, null, 2), 'application/json')
  }

  async function handleRestoreBackup(file: File | undefined) {
    if (!file) return
    if (!window.confirm('Restoring a backup replaces ALL current subjects, decks, cards and progress. Continue?')) {
      if (fileInput.current) fileInput.current.value = ''
      return
    }
    try {
      await restoreBackup(await file.text())
      setMessage('Backup restored.')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not restore that file.')
    } finally {
      if (fileInput.current) fileInput.current.value = ''
    }
  }

  return (
    <div className="page">
      <div className="page-header">
        <h1>Subjects</h1>
      </div>

      <form className="inline-form" onSubmit={handleCreate}>
        <input
          className="input"
          placeholder="New subject, e.g. Oceanography"
          value={name}
          onChange={(e) => setName(e.target.value)}
          aria-label="New subject name"
        />
        <button className="btn btn-primary" type="submit" disabled={!name.trim()}>
          Add subject
        </button>
      </form>

      {subjects && subjects.length === 0 && (
        <p className="empty">No subjects yet. Create one above to get started.</p>
      )}

      <ul className="tile-list">
        {subjects?.map((subject) => {
          const counts = deckCounts?.get(subject.id) ?? { decks: 0, cards: 0 }
          const editing = editingId === subject.id
          return (
            <li key={subject.id} className="tile">
              {editing ? (
                <form className="inline-form" onSubmit={handleRename}>
                  <input
                    className="input"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    autoFocus
                    aria-label="Subject name"
                  />
                  <button className="btn btn-primary" type="submit">Save</button>
                  <button className="btn" type="button" onClick={() => setEditingId(null)}>Cancel</button>
                </form>
              ) : (
                <>
                  <div className="tile-main">
                    <Link className="tile-title" to={`/subjects/${subject.id}`}>{subject.name}</Link>
                    <span className="tile-meta">
                      {plural(counts.decks, 'deck')} · {plural(counts.cards, 'card')}
                    </span>
                  </div>
                  <div className="tile-actions">
                    <button
                      className="btn btn-ghost btn-sm"
                      onClick={() => {
                        setEditingId(subject.id)
                        setEditName(subject.name)
                      }}
                    >
                      Rename
                    </button>
                    <button className="btn btn-ghost btn-sm btn-danger-text" onClick={() => handleDelete(subject.id, subject.name)}>
                      Delete
                    </button>
                  </div>
                </>
              )}
            </li>
          )
        })}
      </ul>

      <section className="panel panel-muted">
        <h2 className="panel-title">Backup</h2>
        <p className="muted">
          Everything lives in this browser's local storage. Export a backup file now and then so you can
          restore it if the browser data is cleared.
        </p>
        <div className="button-row">
          <button className="btn" onClick={handleExportBackup}>Export all data (JSON)</button>
          <label className="btn">
            Restore from backup…
            <input
              ref={fileInput}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={(e) => handleRestoreBackup(e.target.files?.[0])}
            />
          </label>
        </div>
        {message && <p className="notice">{message}</p>}
      </section>
    </div>
  )
}
