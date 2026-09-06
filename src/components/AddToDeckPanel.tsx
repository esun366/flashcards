import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useNavigate } from 'react-router-dom'
import { db, type Deck } from '../db/db'
import { addCards, createDeck, createSubject } from '../db/repo'
import type { DraftQuestion } from './QuestionEditor'
import { plural } from '../lib/format'

interface AddToDeckPanelProps {
  questions: DraftQuestion[]
  /** Deck to preselect, e.g. when arriving from a deck page. */
  initialDeckId: number | null
  onCancel: () => void
}

export function AddToDeckPanel({ questions, initialDeckId, onCancel }: AddToDeckPanelProps) {
  const navigate = useNavigate()
  const subjects = useLiveQuery(() => db.subjects.orderBy('name').toArray(), [])
  const initialDeck = useLiveQuery(() => (initialDeckId ? db.decks.get(initialDeckId) : undefined), [initialDeckId])

  // `undefined` means "not chosen yet": fall back to the preselected deck's subject, then the first subject.
  const [chosenSubject, setChosenSubject] = useState<number | null | undefined>(undefined)
  const subjectId: number | null =
    chosenSubject !== undefined ? chosenSubject : (initialDeck?.subjectId ?? subjects?.[0]?.id ?? null)

  const decks = useLiveQuery<Deck[]>(
    () => (subjectId !== null ? db.decks.where('subjectId').equals(subjectId).sortBy('name') : Promise.resolve([])),
    [subjectId],
  )

  const [chosenDeck, setChosenDeck] = useState<number | 'new' | undefined>(undefined)
  let deckChoice: number | 'new'
  if (!decks || decks.length === 0 || subjectId === null) {
    deckChoice = 'new'
  } else if (chosenDeck === 'new') {
    deckChoice = 'new'
  } else if (typeof chosenDeck === 'number' && decks.some((d) => d.id === chosenDeck)) {
    deckChoice = chosenDeck
  } else if (initialDeckId && decks.some((d) => d.id === initialDeckId)) {
    deckChoice = initialDeckId
  } else {
    deckChoice = decks[0].id
  }
  const mode: 'existing' | 'new' = deckChoice === 'new' ? 'new' : 'existing'
  const deckId = typeof deckChoice === 'number' ? deckChoice : null

  const [newSubjectName, setNewSubjectName] = useState('')
  const [newDeckName, setNewDeckName] = useState('')
  const [includeExplanations, setIncludeExplanations] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const canSubmit =
    questions.length > 0 &&
    !busy &&
    (mode === 'existing' ? deckId !== null : newDeckName.trim().length > 0 && (subjectId !== null || newSubjectName.trim().length > 0))

  async function submit() {
    setBusy(true)
    setError(null)
    try {
      let targetDeck = deckId
      if (mode === 'new') {
        let targetSubject = subjectId
        if (targetSubject === null) targetSubject = await createSubject(newSubjectName)
        targetDeck = await createDeck(targetSubject, newDeckName)
      }
      if (targetDeck === null) throw new Error('Pick a deck first.')
      await addCards(
        targetDeck,
        questions.map((q) => ({
          front: q.question,
          back: includeExplanations && q.explanation ? `${q.answer}\n\n${q.explanation}` : q.answer,
        })),
      )
      navigate(`/decks/${targetDeck}`)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not add cards.')
      setBusy(false)
    }
  }

  return (
    <section className="panel setup-panel">
      <h1>Add {plural(questions.length, 'card')} to a deck</h1>
      <p className="muted">Each question becomes a card: question on the front, answer on the back.</p>

      <div className="setup-columns">
        <label className="field">
          <span className="field-label">Subject</span>
          <select
            className="input"
            value={subjectId ?? 'new'}
            onChange={(e) => {
              setChosenSubject(e.target.value === 'new' ? null : Number(e.target.value))
              setChosenDeck(undefined)
            }}
          >
            {subjects?.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
            <option value="new">New subject…</option>
          </select>
          {subjectId === null && (
            <input className="input" placeholder="Subject name" value={newSubjectName} onChange={(e) => setNewSubjectName(e.target.value)} />
          )}
        </label>

        <div className="field">
          <span className="field-label">Deck</span>
          {subjectId !== null && decks && decks.length > 0 && (
            <select
              className="input"
              value={deckChoice}
              onChange={(e) => setChosenDeck(e.target.value === 'new' ? 'new' : Number(e.target.value))}
            >
              {decks.map((d) => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
              <option value="new">New deck…</option>
            </select>
          )}
          {mode === 'new' && (
            <input className="input" placeholder="New deck name" value={newDeckName} onChange={(e) => setNewDeckName(e.target.value)} autoFocus />
          )}
        </div>
      </div>

      <label className="toggle">
        <input type="checkbox" checked={includeExplanations} onChange={(e) => setIncludeExplanations(e.target.checked)} />
        Append the explanation to the back of each card
      </label>

      {error && <p className="notice notice-error">{error}</p>}

      <div className="button-row">
        <button className="btn btn-primary btn-lg" onClick={submit} disabled={!canSubmit}>
          {busy ? 'Adding…' : 'Add cards'}
        </button>
        <button className="btn btn-lg" onClick={onCancel} disabled={busy}>Cancel</button>
      </div>
    </section>
  )
}
