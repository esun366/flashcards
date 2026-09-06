import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useSearchParams } from 'react-router-dom'
import { generateQuestions, type GenerateResult } from '../ai/generate'
import { MAX_NOTES_CHARS, type KindSetting } from '../ai/prompt'
import { isConfigured, useAiSettings } from '../ai/settings'
import { db } from '../db/db'
import { AddToDeckPanel } from '../components/AddToDeckPanel'
import { Breadcrumbs } from '../components/Breadcrumbs'
import { QuestionEditor, type DraftQuestion } from '../components/QuestionEditor'
import { TestRunner } from '../components/TestRunner'
import { plural } from '../lib/format'

type View = 'compose' | 'test' | 'add'

interface StoredDraft {
  notes: string
  count: number
  kinds: KindSetting
  focus: string
  questions: DraftQuestion[]
  meta: Omit<GenerateResult, 'questions'> | null
}

const DRAFT_KEY = 'flashcards.generate-draft'

function loadDraft(): StoredDraft {
  const fallback: StoredDraft = { notes: '', count: 10, kinds: 'mixed', focus: '', questions: [], meta: null }
  try {
    const raw = sessionStorage.getItem(DRAFT_KEY)
    return raw ? { ...fallback, ...(JSON.parse(raw) as Partial<StoredDraft>) } : fallback
  } catch {
    return fallback
  }
}

function formatUsage(meta: Omit<GenerateResult, 'questions'>): string {
  const secs = (meta.durationMs / 1000).toFixed(1)
  const tokens = `${meta.usage.inputTokens.toLocaleString()} in / ${meta.usage.outputTokens.toLocaleString()} out tokens`
  return `${meta.model} · ${secs}s · ${tokens}`
}

export function GeneratePage() {
  const [settings] = useAiSettings()
  const [params] = useSearchParams()
  const deckParam = Number(params.get('deck'))
  const initialDeckId = Number.isInteger(deckParam) && deckParam > 0 ? deckParam : null
  const targetDeck = useLiveQuery(() => (initialDeckId ? db.decks.get(initialDeckId) : undefined), [initialDeckId])

  const [draft, setDraft] = useState<StoredDraft>(loadDraft)
  const [view, setView] = useState<View>('compose')
  const [testIds, setTestIds] = useState<string[] | null>(null)
  const [addIds, setAddIds] = useState<string[] | null>(null)
  const [generating, setGenerating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [showNotes, setShowNotes] = useState(true)
  const abortRef = useRef<AbortController | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    try {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft))
    } catch {
      // Draft persistence is best-effort.
    }
  }, [draft])

  useEffect(() => () => abortRef.current?.abort(), [])

  const configured = isConfigured(settings)
  const included = draft.questions.filter((q) => q.included)

  function patch(changes: Partial<StoredDraft>) {
    setDraft((d) => ({ ...d, ...changes }))
  }

  async function handleFile(file: File | undefined) {
    if (!file) return
    try {
      const text = await file.text()
      patch({ notes: text })
    } catch {
      setError('Could not read that file.')
    } finally {
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  async function generate() {
    if (generating) return
    setError(null)
    setGenerating(true)
    const controller = new AbortController()
    abortRef.current = controller
    try {
      const result = await generateQuestions(
        settings,
        { notes: draft.notes, count: draft.count, kinds: draft.kinds, focus: draft.focus },
        controller.signal,
      )
      const { questions, ...meta } = result
      patch({ questions: questions.map((q) => ({ ...q, included: true })), meta })
      setShowNotes(false)
    } catch (e) {
      if (!controller.signal.aborted) setError(e instanceof Error ? e.message : 'Generation failed.')
    } finally {
      abortRef.current = null
      setGenerating(false)
    }
  }

  function cancel() {
    abortRef.current?.abort()
  }

  function updateQuestion(next: DraftQuestion) {
    patch({ questions: draft.questions.map((q) => (q.id === next.id ? next : q)) })
  }

  function deleteQuestion(id: string) {
    patch({ questions: draft.questions.filter((q) => q.id !== id) })
  }

  function startTest() {
    setTestIds(included.map((q) => q.id))
    setView('test')
  }

  function startAdd(ids: string[]) {
    setAddIds(ids)
    setView('add')
  }

  if (view === 'test' && testIds) {
    const questions = draft.questions.filter((q) => testIds.includes(q.id))
    return (
      <div className="page">
        <Breadcrumbs items={[{ label: 'Subjects', to: '/' }, { label: 'Generate from notes', to: '/generate' }, { label: 'Test' }]} />
        <TestRunner questions={questions} onExit={() => setView('compose')} onAddToDeck={startAdd} />
      </div>
    )
  }

  if (view === 'add' && addIds) {
    const questions = draft.questions.filter((q) => addIds.includes(q.id))
    return (
      <div className="page">
        <Breadcrumbs items={[{ label: 'Subjects', to: '/' }, { label: 'Generate from notes', to: '/generate' }, { label: 'Add to deck' }]} />
        <AddToDeckPanel questions={questions} initialDeckId={initialDeckId} onCancel={() => setView('compose')} />
      </div>
    )
  }

  const tooLong = draft.notes.length > MAX_NOTES_CHARS

  return (
    <div className="page">
      <Breadcrumbs items={[{ label: 'Subjects', to: '/' }, { label: 'Generate from notes' }]} />
      <div className="page-header">
        <div>
          <h1>Generate from notes</h1>
          <p className="muted">
            Paste class notes and get practice questions back. Take them as a test, or turn them into cards.
            {targetDeck && <> Cards will be offered to <strong>{targetDeck.name}</strong>.</>}
          </p>
        </div>
      </div>

      {!configured && (
        <p className="notice">
          Ollama isn't connected yet. <Link to="/settings">Open Settings</Link> to pick a local model.
        </p>
      )}

      <section className="panel">
        <div className="tabs">
          <button className="tab active" onClick={() => setShowNotes((v) => !v)}>
            Notes {draft.notes.trim() ? `(${draft.notes.length.toLocaleString()} characters)` : ''}
          </button>
          <span className="tabs-spacer" />
          {!showNotes && (
            <button className="btn btn-ghost btn-sm" onClick={() => setShowNotes(true)}>Edit notes</button>
          )}
        </div>

        {showNotes && (
          <>
            <textarea
              className="input textarea notes-textarea"
              rows={12}
              placeholder="Paste your notes here — lecture notes, a textbook chapter summary, anything in plain text."
              value={draft.notes}
              onChange={(e) => patch({ notes: e.target.value })}
              disabled={generating}
            />
            <div className="button-row">
              <label className="btn btn-sm">
                Upload .txt or .md…
                <input ref={fileRef} type="file" accept=".txt,.md,.markdown,text/plain,text/markdown" hidden onChange={(e) => handleFile(e.target.files?.[0])} />
              </label>
              {draft.notes && (
                <button className="btn btn-ghost btn-sm" onClick={() => patch({ notes: '' })} disabled={generating}>Clear</button>
              )}
              {tooLong && <span className="error-text">Too long — keep it under {MAX_NOTES_CHARS.toLocaleString()} characters.</span>}
            </div>

            <div className="setup-columns generate-options">
              <label className="field">
                <span className="field-label">Number of questions</span>
                <input
                  className="input"
                  type="number"
                  min={1}
                  max={50}
                  value={draft.count}
                  onChange={(e) => patch({ count: Math.max(1, Math.min(50, Number(e.target.value) || 1)) })}
                  disabled={generating}
                />
              </label>
              <label className="field">
                <span className="field-label">Question type</span>
                <select className="input" value={draft.kinds} onChange={(e) => patch({ kinds: e.target.value as KindSetting })} disabled={generating}>
                  <option value="mixed">Mixed</option>
                  <option value="multiple_choice">Multiple choice only</option>
                  <option value="short_answer">Short answer only</option>
                </select>
              </label>
              <label className="field">
                <span className="field-label">Focus (optional)</span>
                <input
                  className="input"
                  placeholder='e.g. "dates and names" or "only the second half"'
                  value={draft.focus}
                  onChange={(e) => patch({ focus: e.target.value })}
                  disabled={generating}
                />
              </label>
            </div>

            <div className="generate-footer">
              <span className="muted">
                {configured ? `Using ${settings.ollamaModel} via Ollama, locally` : 'No model configured'}
              </span>
              {generating ? (
                <div className="button-row">
                  <span className="spinner" aria-hidden="true" />
                  <span className="muted">
                    Generating {plural(draft.count, 'question')}… local models can take a minute
                  </span>
                  <button className="btn" onClick={cancel}>Cancel</button>
                </div>
              ) : (
                <button className="btn btn-primary btn-lg" onClick={generate} disabled={!configured || !draft.notes.trim() || tooLong}>
                  {draft.questions.length > 0 ? 'Regenerate' : 'Generate questions'}
                </button>
              )}
            </div>
          </>
        )}
        {error && <p className="notice notice-error">{error}</p>}
      </section>

      {draft.questions.length > 0 && (
        <>
          <div className="page-header">
            <div>
              <h2 className="section-title">{plural(draft.questions.length, 'question')}</h2>
              {draft.meta && <p className="muted small">{formatUsage(draft.meta)}</p>}
            </div>
            <div className="button-row">
              <button className="btn btn-primary" onClick={startTest} disabled={included.length === 0}>
                Take as test ({included.length})
              </button>
              <button className="btn" onClick={() => startAdd(included.map((q) => q.id))} disabled={included.length === 0}>
                Add to deck ({included.length})
              </button>
              <button className="btn btn-ghost" onClick={generate} disabled={generating || !configured || !draft.notes.trim() || tooLong}>
                {generating ? 'Generating…' : 'Regenerate'}
              </button>
            </div>
          </div>
          <p className="muted small">Untick a question to leave it out. Edit anything before testing or saving.</p>
          <ol className="question-list">
            {draft.questions.map((q, i) => (
              <QuestionEditor key={q.id} draft={q} index={i} onChange={updateQuestion} onDelete={() => deleteQuestion(q.id)} />
            ))}
          </ol>
        </>
      )}
    </div>
  )
}
