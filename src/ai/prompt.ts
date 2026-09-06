import type { QuestionKind } from './schema'

export type KindSetting = QuestionKind | 'mixed'

export interface GenerateRequest {
  notes: string
  count: number
  kinds: KindSetting
  /** Optional steer, e.g. "focus on dates" or "chapter 3 only". */
  focus: string
}

/** Rough guard so a single request stays well inside any model's context window. */
export const MAX_NOTES_CHARS = 60_000

export const SYSTEM_PROMPT = `You turn a student's class notes into practice test questions.

Rules:
- Every question must be answerable from the notes alone. Do not introduce outside facts.
- Cover the notes broadly: each question should test a different fact or idea. Skip trivia like formatting or headings.
- Write clear, self-contained questions. Never refer to "the notes", "the passage", or "above".
- multiple_choice: give exactly four distinct, plausible options of similar length, exactly one of which is correct. The "answer" field must match one option word for word. Avoid "all of the above" and "none of the above".
- short_answer: the answer should be a single word or a short phrase a student can type, not a sentence. Set "choices" to an empty array.
- The explanation is one or two sentences grounded in the notes.
- Do not number the questions.`

const KIND_INSTRUCTIONS: Record<KindSetting, string> = {
  mixed: 'Use a roughly even mix of multiple_choice and short_answer questions.',
  multiple_choice: 'Make every question multiple_choice.',
  short_answer: 'Make every question short_answer.',
}

export function buildUserPrompt(request: GenerateRequest): string {
  const parts = [
    `Write ${request.count} practice questions from the notes below.`,
    KIND_INSTRUCTIONS[request.kinds],
  ]
  if (request.focus.trim()) {
    parts.push(`Additional guidance from the student: ${request.focus.trim()}`)
  }
  parts.push('', '<notes>', request.notes.trim(), '</notes>')
  return parts.join('\n')
}
