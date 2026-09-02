import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { shuffle } from '../db/progress'
import { useDeckData, useDeckId } from '../hooks/useDeckData'
import { useKeyboard } from '../hooks/useKeyboard'
import { Breadcrumbs } from '../components/Breadcrumbs'
import { CardFace } from '../components/CardFace'
import { Kbd } from '../components/Kbd'
import { NotFound } from './NotFound'

export function FlashcardsPage() {
  const params = useParams()
  const deckId = useDeckId(params.deckId)
  const { deck, subject, cards, loading } = useDeckData(deckId)

  const [shuffledIds, setShuffledIds] = useState<number[] | null>(null)
  const [index, setIndex] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [startWithBack, setStartWithBack] = useState(false)

  const ordered = useMemo(() => {
    if (!shuffledIds) return cards
    const byId = new Map(cards.map((c) => [c.id, c]))
    const known = shuffledIds.map((id) => byId.get(id)).filter((c) => c !== undefined)
    // Cards added since shuffling go to the end.
    const seen = new Set(shuffledIds)
    return [...known, ...cards.filter((c) => !seen.has(c.id))]
  }, [cards, shuffledIds])

  const safeIndex = Math.min(index, Math.max(ordered.length - 1, 0))
  const card = ordered[safeIndex]

  function go(delta: number) {
    const next = safeIndex + delta
    if (next < 0 || next >= ordered.length) return
    setIndex(next)
    setFlipped(false)
  }

  function toggleShuffle() {
    setShuffledIds((current) => (current ? null : shuffle(cards.map((c) => c.id))))
    setIndex(0)
    setFlipped(false)
  }

  function restart() {
    setIndex(0)
    setFlipped(false)
  }

  useKeyboard((event) => {
    switch (event.key) {
      case ' ':
      case 'Enter':
        event.preventDefault()
        setFlipped((f) => !f)
        break
      case 'ArrowRight':
      case 'ArrowDown':
        event.preventDefault()
        go(1)
        break
      case 'ArrowLeft':
      case 'ArrowUp':
        event.preventDefault()
        go(-1)
        break
      case 's':
      case 'S':
        toggleShuffle()
        break
      case 'r':
      case 'R':
        restart()
        break
      default:
        break
    }
  })

  if (loading) return null
  if (!deck || !deckId) return <NotFound />

  const crumbs = [
    { label: 'Subjects', to: '/' },
    { label: subject?.name ?? 'Subject', to: subject ? `/subjects/${subject.id}` : undefined },
    { label: deck.name, to: `/decks/${deckId}` },
    { label: 'Flashcards' },
  ]

  if (!card) {
    return (
      <div className="page">
        <Breadcrumbs items={crumbs} />
        <p className="empty">This deck has no cards to flip through.</p>
        <Link className="btn" to={`/decks/${deckId}`}>Back to deck</Link>
      </div>
    )
  }

  const showBackFirst = startWithBack
  const frontText = showBackFirst ? card.back : card.front
  const backText = showBackFirst ? card.front : card.back
  const atEnd = safeIndex === ordered.length - 1

  return (
    <div className="page study-page">
      <Breadcrumbs items={crumbs} />
      <div className="study-toolbar">
        <span className="study-counter">{safeIndex + 1} / {ordered.length}</span>
        <div className="button-row">
          <label className="toggle">
            <input type="checkbox" checked={shuffledIds !== null} onChange={toggleShuffle} />
            Shuffle
          </label>
          <label className="toggle">
            <input
              type="checkbox"
              checked={startWithBack}
              onChange={(e) => {
                setStartWithBack(e.target.checked)
                setFlipped(false)
              }}
            />
            Start with definition
          </label>
        </div>
      </div>

      <div className="flashcard-stage">
        <button
          type="button"
          key={`${card.id}-${showBackFirst}`}
          className={`flashcard ${flipped ? 'flipped' : ''}`}
          onClick={() => setFlipped((f) => !f)}
          aria-label={flipped ? 'Show front' : 'Show back'}
        >
          <div className="flashcard-inner">
            <div className="flashcard-side flashcard-front">
              <CardFace text={frontText} image={showBackFirst ? undefined : card.image} label={showBackFirst ? 'Definition' : 'Term'} />
            </div>
            <div className="flashcard-side flashcard-back">
              <CardFace text={backText} image={showBackFirst ? card.image : undefined} label={showBackFirst ? 'Term' : 'Definition'} />
            </div>
          </div>
        </button>
      </div>

      <div className="study-nav">
        <button className="btn btn-lg" onClick={() => go(-1)} disabled={safeIndex === 0} aria-label="Previous card">
          ←
        </button>
        <button className="btn btn-lg" onClick={() => setFlipped((f) => !f)}>
          Flip
        </button>
        {atEnd ? (
          <button className="btn btn-lg" onClick={restart}>Restart</button>
        ) : (
          <button className="btn btn-lg" onClick={() => go(1)} aria-label="Next card">
            →
          </button>
        )}
      </div>

      <p className="hint">
        <Kbd>Space</Kbd> flip · <Kbd>←</Kbd> <Kbd>→</Kbd> navigate · <Kbd>S</Kbd> shuffle · <Kbd>R</Kbd> restart
      </p>
    </div>
  )
}
