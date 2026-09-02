import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { db, type Card } from '../db/db'
import { computeDeckStats, gradeCard, needsStudy, shuffle } from '../db/progress'
import { endSession, startSession, updateSession } from '../db/repo'
import { useDeckData, useDeckId } from '../hooks/useDeckData'
import { useKeyboard } from '../hooks/useKeyboard'
import { Breadcrumbs } from '../components/Breadcrumbs'
import { Kbd } from '../components/Kbd'
import { plural } from '../lib/format'
import { NotFound } from './NotFound'

type QuestionKind = 'choice' | 'typed'
type KindSetting = QuestionKind | 'mixed'
type PromptSetting = 'front' | 'back' | 'mixed'
type PoolSetting = 'all' | 'unknown'
type Phase = 'setup' | 'quiz' | 'results'

interface Question {
  card: Card
  kind: QuestionKind
  askFront: boolean
  prompt: string
  promptImage?: string
  answer: string
  choices: string[]
}

interface Answered {
  question: Question
  given: string
  correct: boolean
  overridden: boolean
}

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\([^)]*\)/g, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function answersMatch(given: string, expected: string): boolean {
  const a = normalize(given)
  if (!a) return false
  if (a === normalize(expected)) return true
  // Accept any single alternative when the answer lists several (e.g. "sea / ocean").
  return expected
    .split(/\s*[/;]\s*|\s+or\s+/i)
    .some((alt) => alt.trim().length > 0 && normalize(alt) === a)
}

function buildQuestions(cards: Card[], kindSetting: KindSetting, promptSetting: PromptSetting, count: number): Question[] {
  const selected = shuffle(cards).slice(0, count)
  return selected.map((card) => {
    const askFront = promptSetting === 'mixed' ? Math.random() < 0.5 : promptSetting === 'front'
    const answer = askFront ? card.back : card.front
    const pool = Array.from(
      new Set(
        cards
          .filter((c) => c.id !== card.id)
          .map((c) => (askFront ? c.back : c.front))
          .filter((text) => text.trim().length > 0 && normalize(text) !== normalize(answer)),
      ),
    )
    let kind: QuestionKind = kindSetting === 'mixed' ? (Math.random() < 0.5 ? 'choice' : 'typed') : kindSetting
    if (kind === 'choice' && pool.length === 0) kind = 'typed'
    const choices = kind === 'choice' ? shuffle([answer, ...shuffle(pool).slice(0, 3)]) : []
    return {
      card,
      kind,
      askFront,
      prompt: askFront ? card.front : card.back,
      promptImage: askFront ? card.image : undefined,
      answer,
      choices,
    }
  })
}

export function QuizPage() {
  const params = useParams()
  const deckId = useDeckId(params.deckId)
  const { deck, subject, cards, loading } = useDeckData(deckId)

  const [phase, setPhase] = useState<Phase>('setup')
  const [kindSetting, setKindSetting] = useState<KindSetting>('choice')
  const [promptSetting, setPromptSetting] = useState<PromptSetting>('front')
  const [poolSetting, setPoolSetting] = useState<PoolSetting>('all')
  const [countInput, setCountInput] = useState('')

  const [questions, setQuestions] = useState<Question[]>([])
  const [index, setIndex] = useState(0)
  const [answered, setAnswered] = useState<Answered[]>([])
  const [pending, setPending] = useState<Answered | null>(null)
  const [typed, setTyped] = useState('')
  const [sessionId, setSessionId] = useState<number | null>(null)
  const sessionEnded = useRef(false)
  const busy = useRef(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const continueRef = useRef<HTMLButtonElement>(null)

  const stats = useMemo(() => computeDeckStats(cards), [cards])
  const pool = poolSetting === 'all' ? cards : cards.filter((c) => needsStudy(c))
  const maxCount = pool.length
  const parsedCount = Number.parseInt(countInput, 10)
  const count = Number.isFinite(parsedCount) && parsedCount > 0 ? Math.min(parsedCount, maxCount) : maxCount

  useEffect(() => {
    return () => {
      if (sessionId != null && !sessionEnded.current) {
        sessionEnded.current = true
        void endSession(sessionId)
      }
    }
  }, [sessionId])

  useEffect(() => {
    if (phase !== 'quiz') return
    if (pending) continueRef.current?.focus()
    else inputRef.current?.focus()
  }, [phase, index, pending])

  async function start() {
    if (pool.length === 0) return
    const built = buildQuestions(pool, kindSetting, promptSetting, count)
    const id = await startSession(deckId!, 'quiz')
    sessionEnded.current = false
    setSessionId(id)
    setQuestions(built)
    setIndex(0)
    setAnswered([])
    setPending(null)
    setTyped('')
    setPhase('quiz')
  }

  function answer(given: string) {
    if (pending) return
    const question = questions[index]
    setPending({ question, given, correct: answersMatch(given, question.answer), overridden: false })
  }

  function handleTypedSubmit(event: FormEvent) {
    event.preventDefault()
    answer(typed)
  }

  async function next() {
    if (!pending || sessionId == null || busy.current) return
    busy.current = true
    try {
      const card = pending.question.card
      await db.cards.update(card.id, gradeCard(card, pending.correct))
      const all = [...answered, pending]
      setAnswered(all)
      const correct = all.filter((a) => a.correct).length
      await updateSession(sessionId, { correct, incorrect: all.length - correct })
      setPending(null)
      setTyped('')
      if (index + 1 >= questions.length) {
        sessionEnded.current = true
        await endSession(sessionId)
        setPhase('results')
      } else {
        setIndex(index + 1)
      }
    } finally {
      busy.current = false
    }
  }

  useKeyboard((event) => {
    if (phase === 'setup' && event.key === 'Enter') {
      event.preventDefault()
      void start()
      return
    }
    if (phase !== 'quiz') return
    const question = questions[index]
    if (pending) {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        void next()
      }
      return
    }
    if (question.kind === 'choice') {
      const n = Number.parseInt(event.key, 10)
      if (n >= 1 && n <= question.choices.length) {
        event.preventDefault()
        answer(question.choices[n - 1])
      }
    }
  })

  if (loading) return null
  if (!deck || !deckId) return <NotFound />

  const crumbs = [
    { label: 'Subjects', to: '/' },
    { label: subject?.name ?? 'Subject', to: subject ? `/subjects/${subject.id}` : undefined },
    { label: deck.name, to: `/decks/${deckId}` },
    { label: 'Quiz' },
  ]

  if (phase === 'setup') {
    return (
      <div className="page study-page">
        <Breadcrumbs items={crumbs} />
        <section className="panel setup-panel">
          <h1>Quiz</h1>
          <p className="muted">Questions are generated from the deck. Results count toward each card's progress.</p>
          <div className="setup-options setup-columns">
            <fieldset className="option-group">
              <legend>Question type</legend>
              <label><input type="radio" checked={kindSetting === 'choice'} onChange={() => setKindSetting('choice')} /> Multiple choice</label>
              <label><input type="radio" checked={kindSetting === 'typed'} onChange={() => setKindSetting('typed')} /> Typed answer</label>
              <label><input type="radio" checked={kindSetting === 'mixed'} onChange={() => setKindSetting('mixed')} /> Mixed</label>
            </fieldset>
            <fieldset className="option-group">
              <legend>Show</legend>
              <label><input type="radio" checked={promptSetting === 'front'} onChange={() => setPromptSetting('front')} /> Term, answer with definition</label>
              <label><input type="radio" checked={promptSetting === 'back'} onChange={() => setPromptSetting('back')} /> Definition, answer with term</label>
              <label><input type="radio" checked={promptSetting === 'mixed'} onChange={() => setPromptSetting('mixed')} /> Mixed</label>
            </fieldset>
            <fieldset className="option-group">
              <legend>Cards</legend>
              <label><input type="radio" checked={poolSetting === 'all'} onChange={() => setPoolSetting('all')} /> All ({cards.length})</label>
              <label>
                <input type="radio" checked={poolSetting === 'unknown'} onChange={() => setPoolSetting('unknown')} /> Not yet known or due ({stats.total - stats.known + stats.due})
              </label>
              <label className="field-inline">
                Number of questions
                <input
                  className="input input-tiny"
                  type="number"
                  min={1}
                  max={maxCount}
                  placeholder={String(maxCount)}
                  value={countInput}
                  onChange={(e) => setCountInput(e.target.value)}
                />
              </label>
            </fieldset>
          </div>
          {pool.length === 0 ? (
            <p className="notice">No cards match that selection.</p>
          ) : (
            <p className="muted">{plural(count, 'question')}.</p>
          )}
          <div className="button-row">
            <button className="btn btn-primary btn-lg" onClick={start} disabled={pool.length === 0}>Start quiz</button>
            <Link className="btn btn-lg" to={`/decks/${deckId}`}>Back to deck</Link>
          </div>
        </section>
      </div>
    )
  }

  if (phase === 'results') {
    const correct = answered.filter((a) => a.correct).length
    const pct = answered.length > 0 ? Math.round((correct / answered.length) * 100) : 0
    return (
      <div className="page study-page">
        <Breadcrumbs items={crumbs} />
        <section className="panel setup-panel">
          <h1>Results</h1>
          <div className="stats-grid">
            <div className="stat"><span className="stat-value">{pct}%</span><span className="stat-label">Score</span></div>
            <div className="stat"><span className="stat-value stat-known">{correct}</span><span className="stat-label">Correct</span></div>
            <div className="stat"><span className="stat-value stat-learning">{answered.length - correct}</span><span className="stat-label">Missed</span></div>
          </div>
          <div className="button-row">
            <button className="btn btn-primary btn-lg" onClick={start}>Try again</button>
            <button className="btn btn-lg" onClick={() => setPhase('setup')}>Change settings</button>
            <Link className="btn btn-lg" to={`/decks/${deckId}`}>Back to deck</Link>
          </div>
        </section>
        <ol className="review-list">
          {answered.map((entry, i) => (
            <li key={i} className={`review-item ${entry.correct ? 'review-correct' : 'review-wrong'}`}>
              <span className="review-mark">{entry.correct ? '✓' : '✗'}</span>
              <div>
                <div className="review-prompt">{entry.question.prompt}</div>
                <div className="muted">
                  {entry.correct ? (
                    <>Answer: {entry.question.answer}{entry.overridden && ' (marked correct manually)'}</>
                  ) : (
                    <>You said: {entry.given || '(blank)'} · Correct: {entry.question.answer}</>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ol>
      </div>
    )
  }

  const question = questions[index]
  if (!question) return null

  return (
    <div className="page study-page">
      <Breadcrumbs items={crumbs} />
      <div className="study-toolbar">
        <span className="study-counter">Question {index + 1} / {questions.length}</span>
        <Link className="btn btn-ghost btn-sm" to={`/decks/${deckId}`}>Quit</Link>
      </div>

      <section className="panel quiz-panel">
        <span className="face-label">{question.askFront ? 'Term' : 'Definition'}</span>
        {question.promptImage && <img className="face-image" src={question.promptImage} alt="" />}
        <p className="quiz-prompt">{question.prompt}</p>

        {question.kind === 'choice' ? (
          <div className="choice-grid">
            {question.choices.map((choice, i) => {
              let cls = 'choice'
              if (pending) {
                if (choice === question.answer) cls += ' choice-correct'
                else if (choice === pending.given) cls += ' choice-wrong'
                else cls += ' choice-dim'
              }
              return (
                <button key={i} className={cls} onClick={() => answer(choice)} disabled={pending !== null}>
                  <span className="choice-num">{i + 1}</span>
                  <span>{choice}</span>
                </button>
              )
            })}
          </div>
        ) : (
          <form className="typed-form" onSubmit={handleTypedSubmit}>
            <input
              ref={inputRef}
              className="input input-lg"
              placeholder="Type your answer"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              disabled={pending !== null}
              autoComplete="off"
            />
            {!pending && (
              <div className="button-row">
                <button className="btn btn-primary" type="submit">Check</button>
                <button className="btn btn-ghost" type="button" onClick={() => answer('')}>Don't know</button>
              </div>
            )}
          </form>
        )}

        {pending && (
          <div className={`feedback ${pending.correct ? 'feedback-correct' : 'feedback-wrong'}`}>
            <div>
              <strong>{pending.correct ? 'Correct!' : 'Not quite.'}</strong>
              {!pending.correct && <span> The answer is: <em>{question.answer}</em></span>}
            </div>
            <div className="button-row">
              {!pending.correct && question.kind === 'typed' && (
                <button className="btn btn-sm" onClick={() => setPending({ ...pending, correct: true, overridden: true })}>
                  I was right
                </button>
              )}
              <button ref={continueRef} className="btn btn-primary" onClick={next}>
                {index + 1 >= questions.length ? 'See results' : 'Continue'}
              </button>
            </div>
          </div>
        )}
      </section>

      <p className="hint">
        {question.kind === 'choice' ? <><Kbd>1</Kbd>–<Kbd>{String(question.choices.length)}</Kbd> pick · </> : <><Kbd>Enter</Kbd> check · </>}
        <Kbd>Enter</Kbd> continue
      </p>
    </div>
  )
}
