import type { GeneratedQuestion } from './schema'

export class GenerateError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'GenerateError'
  }
}

export interface Usage {
  inputTokens: number
  outputTokens: number
}

export interface ProviderResult {
  questions: GeneratedQuestion[]
  usage: Usage
}
