import { z } from 'zod'
import { normalizeAnswer } from '../lib/answers'

export const QuestionKindSchema = z.enum(['multiple_choice', 'short_answer'])
export type QuestionKind = z.infer<typeof QuestionKindSchema>

export const RawQuestionSchema = z.object({
  kind: QuestionKindSchema,
  question: z.string().describe('A self-contained question that can be answered from the notes alone.'),
  answer: z
    .string()
    .describe('The correct answer. For multiple_choice it must match one of the choices exactly. For short_answer keep it to a word or short phrase.'),
  choices: z
    .array(z.string())
    .describe('For multiple_choice: exactly four distinct options including the correct answer, in random order. For short_answer: an empty array.'),
  explanation: z.string().describe('One or two sentences explaining why the answer is correct, grounded in the notes.'),
})

export const GenerationSchema = z.object({
  questions: z.array(RawQuestionSchema),
})

export type RawGeneration = z.infer<typeof GenerationSchema>

export interface GeneratedQuestion {
  id: string
  kind: QuestionKind
  question: string
  answer: string
  choices: string[]
  explanation: string
}

function clean(text: string): string {
  return text.replace(/\s+/g, ' ').trim()
}

let counter = 0
export function nextQuestionId(): string {
  counter += 1
  return `q${Date.now().toString(36)}-${counter}`
}

/**
 * Tidy model output so the rest of the app can trust it: trim whitespace, make sure
 * the correct answer is present in the choices, dedupe, and demote multiple-choice
 * questions that ended up with too few options to short-answer.
 */
export function normalizeQuestions(raw: RawGeneration): GeneratedQuestion[] {
  const result: GeneratedQuestion[] = []
  for (const item of raw.questions) {
    const question = clean(item.question)
    const answer = clean(item.answer)
    if (!question || !answer) continue

    let kind = item.kind
    let choices: string[] = []
    let finalAnswer = answer
    if (kind === 'multiple_choice') {
      const seen = new Set<string>()
      for (const choice of item.choices.map(clean)) {
        const key = normalizeAnswer(choice)
        if (key && !seen.has(key)) {
          seen.add(key)
          choices.push(choice)
        }
      }
      // Models often reword the answer slightly ("the Gulf Stream" vs "Gulf Stream");
      // snap it to the matching choice, or add it when it is genuinely missing.
      const match = choices.find((c) => normalizeAnswer(c) === normalizeAnswer(answer))
      if (match) {
        finalAnswer = match
      } else {
        choices = [...choices.slice(0, 3), answer]
        // Put the answer somewhere other than last so its position gives nothing away.
        const slot = Math.floor(Math.random() * choices.length)
        ;[choices[slot], choices[choices.length - 1]] = [choices[choices.length - 1], choices[slot]]
      }
      if (choices.length > 4) {
        choices = choices.filter((c) => c === finalAnswer || choices.indexOf(c) < 4).slice(0, 4)
        if (!choices.includes(finalAnswer)) choices[choices.length - 1] = finalAnswer
      }
      if (choices.length < 2) {
        kind = 'short_answer'
        choices = []
      }
    }

    result.push({
      id: nextQuestionId(),
      kind,
      question,
      answer: finalAnswer,
      choices,
      explanation: clean(item.explanation),
    })
  }
  return result
}
