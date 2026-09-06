import type { GeneratedQuestion } from '../ai/schema'

export interface DraftQuestion extends GeneratedQuestion {
  included: boolean
}

interface QuestionEditorProps {
  draft: DraftQuestion
  index: number
  onChange: (next: DraftQuestion) => void
  onDelete: () => void
}

export function QuestionEditor({ draft, index, onChange, onDelete }: QuestionEditorProps) {
  const isChoice = draft.kind === 'multiple_choice'

  function setChoice(i: number, text: string) {
    const choices = draft.choices.map((c, j) => (j === i ? text : c))
    // Keep the answer in sync when the correct option is being edited.
    const answer = draft.choices[i] === draft.answer ? text : draft.answer
    onChange({ ...draft, choices, answer })
  }

  function removeChoice(i: number) {
    const choices = draft.choices.filter((_, j) => j !== i)
    if (choices.length < 2) {
      onChange({ ...draft, kind: 'short_answer', choices: [] })
    } else {
      const answer = choices.includes(draft.answer) ? draft.answer : choices[0]
      onChange({ ...draft, choices, answer })
    }
  }

  function addChoice() {
    onChange({ ...draft, choices: [...draft.choices, ''] })
  }

  function toShortAnswer() {
    onChange({ ...draft, kind: 'short_answer', choices: [] })
  }

  function toMultipleChoice() {
    onChange({ ...draft, kind: 'multiple_choice', choices: [draft.answer, '', '', ''] })
  }

  return (
    <li className={`question-card ${draft.included ? '' : 'excluded'}`}>
      <div className="question-head">
        <label className="toggle">
          <input type="checkbox" checked={draft.included} onChange={(e) => onChange({ ...draft, included: e.target.checked })} />
          <span className="question-num">Q{index + 1}</span>
        </label>
        <span className={`badge ${isChoice ? 'badge-new' : 'badge-learning'}`}>{isChoice ? 'Multiple choice' : 'Short answer'}</span>
        <span className="tabs-spacer" />
        {isChoice ? (
          <button className="btn btn-ghost btn-sm" onClick={toShortAnswer}>Make short answer</button>
        ) : (
          <button className="btn btn-ghost btn-sm" onClick={toMultipleChoice}>Make multiple choice</button>
        )}
        <button className="btn btn-ghost btn-sm btn-danger-text" onClick={onDelete}>Remove</button>
      </div>

      <label className="field">
        <span className="field-label">Question</span>
        <textarea className="input textarea" rows={2} value={draft.question} onChange={(e) => onChange({ ...draft, question: e.target.value })} />
      </label>

      {isChoice ? (
        <div className="field">
          <span className="field-label">Choices (select the correct one)</span>
          <ul className="choice-edit-list">
            {draft.choices.map((choice, i) => (
              <li key={i} className="choice-edit">
                <input
                  type="radio"
                  name={`correct-${draft.id}`}
                  checked={choice === draft.answer && choice !== ''}
                  onChange={() => onChange({ ...draft, answer: choice })}
                  aria-label={`Mark choice ${i + 1} correct`}
                />
                <input className="input" value={choice} onChange={(e) => setChoice(i, e.target.value)} placeholder={`Choice ${i + 1}`} />
                <button className="btn btn-ghost btn-sm" onClick={() => removeChoice(i)} aria-label="Remove choice">✕</button>
              </li>
            ))}
          </ul>
          {draft.choices.length < 6 && (
            <button className="btn btn-ghost btn-sm self-start" onClick={addChoice}>+ Add choice</button>
          )}
        </div>
      ) : (
        <label className="field">
          <span className="field-label">Answer</span>
          <input className="input" value={draft.answer} onChange={(e) => onChange({ ...draft, answer: e.target.value })} />
        </label>
      )}

      <label className="field">
        <span className="field-label">Explanation (optional)</span>
        <textarea className="input textarea" rows={1} value={draft.explanation} onChange={(e) => onChange({ ...draft, explanation: e.target.value })} />
      </label>
    </li>
  )
}
