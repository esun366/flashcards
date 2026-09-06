import { generateWithOllama } from './ollama'
import { MAX_NOTES_CHARS, type GenerateRequest } from './prompt'
import type { GeneratedQuestion } from './schema'
import { isConfigured, type AiSettings } from './settings'
import { GenerateError, type Usage } from './types'

export interface GenerateResult {
  questions: GeneratedQuestion[]
  model: string
  usage: Usage
  durationMs: number
}

export async function generateQuestions(
  settings: AiSettings,
  request: GenerateRequest,
  signal?: AbortSignal,
): Promise<GenerateResult> {
  if (!isConfigured(settings)) {
    throw new GenerateError('Connect to Ollama and pick a model in Settings first.')
  }
  if (!request.notes.trim()) {
    throw new GenerateError('Paste some notes first.')
  }
  if (request.notes.length > MAX_NOTES_CHARS) {
    throw new GenerateError(
      `Those notes are very long (${request.notes.length.toLocaleString()} characters). Split them into chunks under ${MAX_NOTES_CHARS.toLocaleString()}.`,
    )
  }

  const started = Date.now()
  const result = await generateWithOllama(settings, request, signal)

  if (result.questions.length === 0) {
    throw new GenerateError('The model returned no usable questions. Try again or add more notes.')
  }

  return {
    ...result,
    model: settings.ollamaModel,
    durationMs: Date.now() - started,
  }
}

export { GenerateError }
