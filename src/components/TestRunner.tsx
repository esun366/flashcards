import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { GeneratedQuestion } from '../ai/schema'
import { answersMatch } from '../lib/answers'
import { useKeyboard } from '../hooks/useKeyboard'
import { Kbd } from './Kbd'

interface Answered {
  question: GeneratedQuestion
  given: string
  correct: boolean
  overridden: boolean
}

interface TestRunnerProps {
  questions: GeneratedQuestion[]
  onExit: () => void
  /** Called with the ids of questions the user wants turned into cards. */
  onAddToDeck: (ids: string[]) => void
}

export function TestRunner({ questions, onExit, onAddToDeck }: TestRunnerProps) {
  const [index, setIndex] = useState(0)
  const [answered, setAnswered] = useState<Answered[]>([])
  const [pending, setPending] = useState<Answered | null>(null)
  const [typed, setTyped] = useState('')
  const [finished, setFinished] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const continueRef = useRef<HTMLButtonElement>(null)

  const question = questions[index]

  useEffect(() => {
    if (finished) return
    if (pending) continueRef.current?.focus()
    else inputRef.current?.focus()
  }, [index, pending, finished])

  function answer(given: string) {
    if (pending || !question) return
    setPending({ question, given, correct: answersMatch(given, question.answer), overridden: false })
  }

  function next() {
    if (!pending) return
    const all = [...answered, pending]
    setAnswered(all)
    setPending(null)
    setTyped('')
    if (index + 1 >= questions.length) setFinished(true)
    else setIndex(index + 1)
  }

  function restart() {
    setIndex(0)
    setAnswered([])
    setPending(null)
    setTyped('')
    setFinished(false)
  }

  function handleTypedSubmit(event: FormEvent) {
    event.preventDefault()
    answer(typed)
  }

  useKeyboard((event) => {
    if (finished) return
    if (pending) {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        next()
      }
      return
    }
    if (question?.kind === 'multiple_choice') {
      const n = Number.parseInt(event.key, 10)
      if (n >= 1 && n <= question.choices.length) {
        event.preventDefault()
        answer(question.choices[n - 1])
      }
    }
  })

  if (questions.length === 0) {
    return (
      <section className="panel setup-panel">
        <p className="muted">No questions selected.</p>
        <button className="btn" onClick={onExit}>Back</button>
      </section>
    )
  }

  if (finished) {
    const correct = answered.filter((a) => a.correct).length
    const pct = Math.round((correct / answered.length) * 100)
    const missedIds = answered.filter((a) => !a.correct).map((a) => a.question.id)
    return (
      <div className="page study-page">
        <section className="panel setup-panel">
          <h1>Test results</h1>
          <div className="stats-grid">
            <div className="stat"><span className="stat-value">{pct}%</span><span className="stat-label">Score</span></div>
            <div className="stat"><span className="stat-value stat-known">{correct}</span><span className="stat-label">Correct</span></div>
            <div className="stat"><span className="stat-value stat-learning">{answered.length - correct}</span><span className="stat-label">Missed</span></div>
          </div>
          <div className="button-row">
            <button className="btn btn-primary btn-lg" onClick={() => onAddToDeck(missedIds)} disabled={missedIds.length === 0}>
              Add missed to a deck ({missedIds.length})
            </button>
            <button className="btn btn-lg" onClick={() => onAddToDeck(questions.map((q) => q.id))}>
              Add all to a deck
            </button>
            <button className="btn btn-lg" onClick={restart}>Retake</button>
            <button className="btn btn-lg" onClick={onExit}>Back to questions</button>
          </div>
        </section>
        <ol className="review-list">
          {answered.map((entry, i) => (
            <li key={i} className={`review-item ${entry.correct ? 'review-correct' : 'review-wrong'}`}>
              <span className="review-mark">{entry.correct ? '✓' : '✗'}</span>
              <div>
                <div className="review-prompt">{entry.question.question}</div>
                <div className="muted">
                  {entry.correct ? (
                    <>Answer: {entry.question.answer}{entry.overridden && ' (marked correct manually)'}</>
                  ) : (
                    <>You said: {entry.given || '(blank)'} · Correct: {entry.question.answer}</>
                  )}
                </div>
                {entry.question.explanation && <div className="muted small">{entry.question.explanation}</div>}
              </div>
            </li>
          ))}
        </ol>
      </div>
    )
  }

  return (
    <div className="page study-page">
      <div className="study-toolbar">
        <span className="study-counter">Question {index + 1} / {questions.length}</span>
        <button className="btn btn-ghost btn-sm" onClick={onExit}>Quit</button>
      </div>

      <section className="panel quiz-panel">
        <span className="face-label">{question.kind === 'multiple_choice' ? 'Multiple choice' : 'Short answer'}</span>
        <p className="quiz-prompt">{question.question}</p>

        {question.kind === 'multiple_choice' ? (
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
              {question.explanation && <div className="small">{question.explanation}</div>}
            </div>
            <div className="button-row">
              {!pending.correct && question.kind === 'short_answer' && (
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
        {question.kind === 'multiple_choice' ? <><Kbd>1</Kbd>–<Kbd>{String(question.choices.length)}</Kbd> pick · </> : <><Kbd>Enter</Kbd> check · </>}
        <Kbd>Enter</Kbd> continue
      </p>
    </div>
  )
}
