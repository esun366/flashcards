import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { computeDeckStats } from '../db/progress'
import { addCards, resetDeckProgress } from '../db/repo'
import { useDeckData, useDeckId } from '../hooks/useDeckData'
import { Breadcrumbs } from '../components/Breadcrumbs'
import { CardEditor } from '../components/CardEditor'
import { CardList } from '../components/CardList'
import { DeckStatsPanel } from '../components/DeckStatsPanel'
import { ImportPanel } from '../components/ImportPanel'
import { cardsToCsv, downloadText, safeFilename } from '../lib/importExport'
import { plural } from '../lib/format'
import { NotFound } from './NotFound'

type Tab = 'add' | 'import'

export function DeckPage() {
  const params = useParams()
  const deckId = useDeckId(params.deckId)
  const { deck, subject, cards, loading } = useDeckData(deckId)
  const [tab, setTab] = useState<Tab>('add')
  const [notice, setNotice] = useState<string | null>(null)
  const stats = useMemo(() => computeDeckStats(cards), [cards])

  if (loading) return null
  if (!deck || !deckId) return <NotFound />

  const studyable = stats.total - stats.known + stats.due

  async function handleReset() {
    if (!window.confirm('Reset all study progress for this deck? Cards stay, but known/learning state, counts and session history are cleared.')) return
    await resetDeckProgress(deckId!)
  }

  function handleExport() {
    downloadText(`${safeFilename(deck!.name)}.csv`, cardsToCsv(cards), 'text/csv')
  }

  return (
    <div className="page">
      <Breadcrumbs
        items={[
          { label: 'Subjects', to: '/' },
          { label: subject?.name ?? 'Subject', to: subject ? `/subjects/${subject.id}` : undefined },
          { label: deck.name },
        ]}
      />
      <div className="page-header">
        <div>
          <h1>{deck.name}</h1>
          {deck.description && <p className="muted">{deck.description}</p>}
        </div>
        <span className="muted">{plural(stats.total, 'card')}</span>
      </div>

      <div className="study-modes">
        <Link className={`mode-tile ${cards.length === 0 ? 'disabled' : ''}`} to={`/decks/${deckId}/flashcards`}>
          <span className="mode-title">Flashcards</span>
          <span className="mode-desc">Flip through the deck at your own pace.</span>
        </Link>
        <Link className={`mode-tile mode-primary ${cards.length === 0 ? 'disabled' : ''}`} to={`/decks/${deckId}/learn`}>
          <span className="mode-title">Learn</span>
          <span className="mode-desc">
            {studyable > 0 ? `${plural(studyable, 'card')} to work through.` : 'All caught up — everything is known.'}
          </span>
        </Link>
        <Link className={`mode-tile ${cards.length < 2 ? 'disabled' : ''}`} to={`/decks/${deckId}/quiz`}>
          <span className="mode-title">Quiz</span>
          <span className="mode-desc">Multiple choice or typed answers.</span>
        </Link>
      </div>

      <DeckStatsPanel deckId={deckId} stats={stats} onReset={handleReset} />

      <section className="panel">
        <div className="tabs">
          <button className={`tab ${tab === 'add' ? 'active' : ''}`} onClick={() => setTab('add')}>Add card</button>
          <button className={`tab ${tab === 'import' ? 'active' : ''}`} onClick={() => setTab('import')}>Import</button>
          <span className="tabs-spacer" />
          <Link className="btn btn-ghost btn-sm" to={`/generate?deck=${deckId}`}>Generate from notes…</Link>
          <button className="btn btn-ghost btn-sm" onClick={handleExport} disabled={cards.length === 0}>
            Export CSV
          </button>
        </div>
        {tab === 'add' ? (
          <CardEditor
            submitLabel="Add card"
            resetAfterSubmit
            onSubmit={async (draft) => {
              await addCards(deckId!, [draft])
            }}
          />
        ) : (
          <ImportPanel
            deckId={deckId}
            onDone={(message) => {
              setNotice(message)
              setTab('add')
            }}
          />
        )}
        {notice && (
          <p className="notice notice-row">
            <span>{notice}</span>
            <button className="btn btn-ghost btn-sm" onClick={() => setNotice(null)} aria-label="Dismiss">✕</button>
          </p>
        )}
      </section>

      <section>
        <h2 className="section-title">Cards</h2>
        <CardList cards={cards} />
      </section>
    </div>
  )
}
