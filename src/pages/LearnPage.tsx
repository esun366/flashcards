import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { db, type Card } from '../db/db'
import { KNOWN_STREAK, computeDeckStats, gradeCard, isDue, needsStudy, shuffle } from '../db/progress'
import { endSession, startSession, updateSession } from '../db/repo'
import { useDeckData, useDeckId } from '../hooks/useDeckData'
import { useKeyboard } from '../hooks/useKeyboard'
import { Breadcrumbs } from '../components/Breadcrumbs'
import { CardFace } from '../components/CardFace'
import { Kbd } from '../components/Kbd'
import { StatusBadge } from '../components/StatusBadge'
import { plural } from '../lib/format'
import { NotFound } from './NotFound'

/** How far back in the queue a card goes after "Still learning". */
const REQUEUE_MISS = 2
/** How far back a card goes after a "Got it" that hasn't yet made it known. */
const REQUEUE_HIT = 5

type Phase = 'setup' | 'study' | 'done'

interface StudyState {
  queue: number[]
  cards: Map<number, Card>
  total: number
  revealed: boolean
  correct: number
  incorrect: number
  newlyKnown: number
  sessionId: number
}

export function LearnPage() {
  const params = useParams()
  const deckId = useDeckId(params.deckId)
  const { deck, subject, cards, loading } = useDeckData(deckId)

  const [phase, setPhase] = useState<Phase>('setup')
  const [shuffleCards, setShuffleCards] = useState(true)
  const [includeKnown, setIncludeKnown] = useState(false)
  const [answerWithTerm, setAnswerWithTerm] = useState(false)
  const [study, setStudy] = useState<StudyState | null>(null)
  const [endedEarly, setEndedEarly] = useState(false)
  const sessionEnded = useRef(false)
  const busy = useRef(false)

  const [now, setNow] = useState(() => Date.now())
  const stats = useMemo(() => computeDeckStats(cards, now), [cards, now])
  const notDueKnown = stats.known - stats.due
  const toStudy = cards.filter((c) => includeKnown || needsStudy(c, now))

  // Close the session row if the user navigates away mid-session.
  useEffect(() => {
    const id = study?.sessionId
    return () => {
      if (id != null && !sessionEnded.current) {
        sessionEnded.current = true
        void endSession(id)
      }
    }
  }, [study?.sessionId])

  function backToSetup() {
    setNow(Date.now())
    setPhase('setup')
  }

  async function start() {
    const selected = shuffleCards ? shuffle(toStudy) : toStudy
    if (selected.length === 0) return
    const sessionId = await startSession(deckId!, 'learn')
    sessionEnded.current = false
    setEndedEarly(false)
    setStudy({
      queue: selected.map((c) => c.id),
      cards: new Map(selected.map((c) => [c.id, c])),
      total: selected.length,
      revealed: false,
      correct: 0,
      incorrect: 0,
      newlyKnown: 0,
      sessionId,
    })
    setPhase('study')
  }

  async function finish(early: boolean) {
    if (!study) return
    if (!sessionEnded.current) {
      sessionEnded.current = true
      await endSession(study.sessionId)
    }
    setEndedEarly(early)
    setPhase('done')
  }

  async function grade(correct: boolean) {
    if (!study || !study.revealed || busy.current) return
    busy.current = true
    try {
      const currentId = study.queue[0]
      const card = study.cards.get(currentId)
      if (!card) return

      const progress = gradeCard(card, correct)
      const becameKnown = card.status !== 'known' && progress.status === 'known'
      const updated: Card = { ...card, ...progress }
      await db.cards.update(currentId, progress)

      const rest = study.queue.slice(1)
      let queue = rest
      if (progress.status !== 'known') {
        const gap = Math.min(correct ? REQUEUE_HIT : REQUEUE_MISS, rest.length)
        queue = [...rest.slice(0, gap), currentId, ...rest.slice(gap)]
      }

      const nextCards = new Map(study.cards)
      nextCards.set(currentId, updated)
      const next: StudyState = {
        ...study,
        queue,
        cards: nextCards,
        revealed: false,
        correct: study.correct + (correct ? 1 : 0),
        incorrect: study.incorrect + (correct ? 0 : 1),
        newlyKnown: study.newlyKnown + (becameKnown ? 1 : 0),
      }
      await updateSession(study.sessionId, {
        correct: next.correct,
        incorrect: next.incorrect,
        newlyKnown: next.newlyKnown,
      })
      setStudy(next)

      if (queue.length === 0) {
        sessionEnded.current = true
        await endSession(study.sessionId)
        setEndedEarly(false)
        setPhase('done')
      }
    } finally {
      busy.current = false
    }
  }

  useKeyboard((event) => {
    if (phase === 'setup') {
      if (event.key === 'Enter') {
        event.preventDefault()
        void start()
      }
      return
    }
    if (phase !== 'study' || !study) return
    if (!study.revealed) {
      if (event.key === ' ' || event.key === 'Enter' || event.key === 'ArrowUp') {
        event.preventDefault()
        setStudy({ ...study, revealed: true })
      }
      return
    }
    if (event.key === 'ArrowLeft' || event.key === '1') {
      event.preventDefault()
      void grade(false)
    } else if (event.key === 'ArrowRight' || event.key === '2') {
      event.preventDefault()
      void grade(true)
    } else if (event.key === ' ') {
      event.preventDefault()
      setStudy({ ...study, revealed: false })
    }
  })

  if (loading) return null
  if (!deck || !deckId) return <NotFound />

  const crumbs = [
    { label: 'Subjects', to: '/' },
    { label: subject?.name ?? 'Subject', to: subject ? `/subjects/${subject.id}` : undefined },
    { label: deck.name, to: `/decks/${deckId}` },
    { label: 'Learn' },
  ]

  if (phase === 'setup') {
    const nothingToDo = toStudy.length === 0
    return (
      <div className="page study-page">
        <Breadcrumbs items={crumbs} />
        <section className="panel setup-panel">
          <h1>Learn</h1>
          <p className="muted">
            Cards cycle through a queue. Grade yourself after each one: misses come back soon,
            and a card is marked known after {KNOWN_STREAK} correct answers in a row.
          </p>
          <ul className="setup-summary">
            <li><strong>{stats.fresh}</strong> new</li>
            <li><strong>{stats.learning}</strong> still learning</li>
            <li><strong>{stats.due}</strong> known and due for review</li>
            <li><strong>{notDueKnown}</strong> known, not due yet</li>
          </ul>
          <div className="setup-options">
            <label className="toggle">
              <input type="checkbox" checked={shuffleCards} onChange={(e) => setShuffleCards(e.target.checked)} />
              Shuffle
            </label>
            <label className="toggle">
              <input type="checkbox" checked={answerWithTerm} onChange={(e) => setAnswerWithTerm(e.target.checked)} />
              Show definition first, answer with the term
            </label>
            <label className="toggle">
              <input type="checkbox" checked={includeKnown} onChange={(e) => setIncludeKnown(e.target.checked)} />
              Include known cards that aren't due yet ({notDueKnown})
            </label>
          </div>
          {nothingToDo ? (
            <p className="notice">
              {cards.length === 0
                ? 'This deck has no cards yet.'
                : 'Nothing to study right now — every card is known and none are due. Tick "Include known cards" to review anyway.'}
            </p>
          ) : (
            <p className="muted">{plural(toStudy.length, 'card')} in this session.</p>
          )}
          <div className="button-row">
            <button className="btn btn-primary btn-lg" onClick={start} disabled={nothingToDo}>
              Start
            </button>
            <Link className="btn btn-lg" to={`/decks/${deckId}`}>Back to deck</Link>
          </div>
          <p className="hint"><Kbd>Enter</Kbd> to start</p>
        </section>
      </div>
    )
  }

  if (phase === 'done' && study) {
    const answered = study.correct + study.incorrect
    const pct = answered > 0 ? Math.round((study.correct / answered) * 100) : 0
    const remaining = study.queue.length
    return (
      <div className="page study-page">
        <Breadcrumbs items={crumbs} />
        <section className="panel setup-panel">
          <h1>{endedEarly ? 'Session ended' : 'Deck clear!'}</h1>
          {remaining > 0 && <p className="muted">{plural(remaining, 'card')} still in the queue — pick up where you left off any time.</p>}
          <div className="stats-grid">
            <div className="stat"><span className="stat-value stat-known">{study.correct}</span><span className="stat-label">Got it</span></div>
            <div className="stat"><span className="stat-value stat-learning">{study.incorrect}</span><span className="stat-label">Still learning</span></div>
            <div className="stat"><span className="stat-value">{pct}%</span><span className="stat-label">Accuracy</span></div>
            <div className="stat"><span className="stat-value">{study.newlyKnown}</span><span className="stat-label">Newly known</span></div>
          </div>
          <div className="button-row">
            <button className="btn btn-primary btn-lg" onClick={backToSetup}>Study again</button>
            <Link className="btn btn-lg" to={`/decks/${deckId}`}>Back to deck</Link>
          </div>
        </section>
      </div>
    )
  }

  if (!study) return null
  const card = study.cards.get(study.queue[0])
  if (!card) return null

  const done = study.total - study.queue.length
  const promptText = answerWithTerm ? card.back : card.front
  const answerText = answerWithTerm ? card.front : card.back
  const remainingForKnown = card.status === 'known' ? 0 : Math.max(KNOWN_STREAK - card.streak, 1)

  return (
    <div className="page study-page">
      <Breadcrumbs items={crumbs} />
      <div className="study-toolbar">
        <div className="learn-progress">
          <div className="learn-progress-bar">
            <span style={{ width: `${(done / study.total) * 100}%` }} />
          </div>
          <span className="study-counter">{done} / {study.total} cleared</span>
        </div>
        <button className="btn btn-ghost btn-sm" onClick={() => finish(true)}>End session</button>
      </div>

      <div className="learn-card-meta">
        <StatusBadge status={card.status} due={isDue(card)} />
        <span className="muted">
          {card.status === 'known'
            ? 'Review — a miss sends it back to learning'
            : `${remainingForKnown} more correct to mark known`}
        </span>
      </div>

      <div className="flashcard-stage">
        <button
          type="button"
          key={card.id}
          className={`flashcard ${study.revealed ? 'flipped' : ''}`}
          onClick={() => setStudy({ ...study, revealed: !study.revealed })}
          aria-label={study.revealed ? 'Hide answer' : 'Reveal answer'}
        >
          <div className="flashcard-inner">
            <div className="flashcard-side flashcard-front">
              <CardFace text={promptText} image={answerWithTerm ? undefined : card.image} label={answerWithTerm ? 'Definition' : 'Term'} />
            </div>
            <div className="flashcard-side flashcard-back">
              <CardFace text={answerText} image={answerWithTerm ? card.image : undefined} label={answerWithTerm ? 'Term' : 'Definition'} />
            </div>
          </div>
        </button>
      </div>

      {study.revealed ? (
        <div className="study-nav grade-row">
          <button className="btn btn-lg btn-miss" onClick={() => grade(false)}>
            Still learning
            <span className="btn-hint"><Kbd>←</Kbd> or <Kbd>1</Kbd></span>
          </button>
          <button className="btn btn-lg btn-hit" onClick={() => grade(true)}>
            Got it
            <span className="btn-hint"><Kbd>→</Kbd> or <Kbd>2</Kbd></span>
          </button>
        </div>
      ) : (
        <div className="study-nav">
          <button className="btn btn-lg btn-primary" onClick={() => setStudy({ ...study, revealed: true })}>
            Show answer
            <span className="btn-hint"><Kbd>Space</Kbd></span>
          </button>
        </div>
      )}

      <p className="hint">
        {study.newlyKnown > 0 && `${plural(study.newlyKnown, 'card')} marked known this session · `}
        {study.queue.length} in queue
      </p>
    </div>
  )
}
