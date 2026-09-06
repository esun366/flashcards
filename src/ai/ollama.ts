import { z } from 'zod'
import { GenerationSchema, normalizeQuestions } from './schema'
import { SYSTEM_PROMPT, buildUserPrompt, type GenerateRequest } from './prompt'
import type { AiSettings } from './settings'
import { GenerateError, type ProviderResult } from './types'

function baseUrl(url: string): string {
  return url.trim().replace(/\/+$/, '')
}

function connectionError(url: string): GenerateError {
  return new GenerateError(
    `Could not reach Ollama at ${url}. Make sure Ollama is running (the menu bar icon, or \`ollama serve\`).`,
  )
}

export async function listOllamaModels(url: string): Promise<string[]> {
  let response: Response
  try {
    response = await fetch(`${baseUrl(url)}/api/tags`)
  } catch {
    throw connectionError(baseUrl(url))
  }
  if (!response.ok) throw new GenerateError(`Ollama returned HTTP ${response.status}.`)
  const data = (await response.json()) as { models?: Array<{ name: string }> }
  return (data.models ?? []).map((m) => m.name).sort()
}

/** Very rough token estimate used to size the context window for long notes. */
function estimateTokens(text: string): number {
  return Math.ceil(text.length / 3.5)
}

export async function generateWithOllama(
  settings: AiSettings,
  request: GenerateRequest,
  signal?: AbortSignal,
): Promise<ProviderResult> {
  const url = baseUrl(settings.ollamaUrl)
  const userPrompt = buildUserPrompt(request)
  const promptTokens = estimateTokens(SYSTEM_PROMPT + userPrompt)
  const numCtx = Math.min(32768, Math.max(8192, promptTokens + 4096))

  const body = {
    model: settings.ollamaModel,
    stream: false,
    format: z.toJSONSchema(GenerationSchema),
    options: { temperature: 0.4, num_ctx: numCtx },
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: userPrompt },
    ],
  }

  let response: Response
  try {
    response = await fetch(`${url}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal,
    })
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') throw new GenerateError('Cancelled.')
    throw connectionError(url)
  }

  if (!response.ok) {
    let detail = ''
    try {
      detail = ((await response.json()) as { error?: string }).error ?? ''
    } catch {
      // ignore
    }
    if (response.status === 404 || /not found/i.test(detail)) {
      throw new GenerateError(
        `Ollama does not have the model "${settings.ollamaModel}". Run \`ollama pull ${settings.ollamaModel}\` or pick another model in Settings.`,
      )
    }
    throw new GenerateError(`Ollama error${detail ? `: ${detail}` : ` (HTTP ${response.status})`}.`)
  }

  const data = (await response.json()) as {
    message?: { content?: string }
    prompt_eval_count?: number
    eval_count?: number
  }
  const content = data.message?.content ?? ''

  let json: unknown
  try {
    json = JSON.parse(content)
  } catch {
    throw new GenerateError('The local model did not return valid JSON. Try again, or use a larger model.')
  }
  const parsed = GenerationSchema.safeParse(json)
  if (!parsed.success) {
    throw new GenerateError('The local model returned JSON in the wrong shape. Try again, or use a larger model.')
  }

  return {
    questions: normalizeQuestions(parsed.data),
    usage: {
      inputTokens: data.prompt_eval_count ?? 0,
      outputTokens: data.eval_count ?? 0,
    },
  }
}
