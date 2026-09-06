import { useCallback, useState } from 'react'

export interface AiSettings {
  ollamaUrl: string
  ollamaModel: string
}

export const DEFAULT_SETTINGS: AiSettings = {
  ollamaUrl: 'http://localhost:11434',
  ollamaModel: '',
}

const STORAGE_KEY = 'flashcards.ai-settings'

export function loadSettings(): AiSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return { ...DEFAULT_SETTINGS }
    const parsed = JSON.parse(raw) as Partial<AiSettings>
    return {
      ollamaUrl: typeof parsed.ollamaUrl === 'string' && parsed.ollamaUrl ? parsed.ollamaUrl : DEFAULT_SETTINGS.ollamaUrl,
      ollamaModel: typeof parsed.ollamaModel === 'string' ? parsed.ollamaModel : '',
    }
  } catch {
    return { ...DEFAULT_SETTINGS }
  }
}

export function saveSettings(settings: AiSettings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
  } catch {
    // Storage may be unavailable (private mode); settings simply won't persist.
  }
}

/** True when there is enough configuration to make a request. */
export function isConfigured(settings: AiSettings): boolean {
  return settings.ollamaUrl.trim().length > 0 && settings.ollamaModel.trim().length > 0
}

export function useAiSettings() {
  const [settings, setSettings] = useState<AiSettings>(loadSettings)
  const update = useCallback((changes: Partial<AiSettings>) => {
    setSettings((current) => {
      const next = { ...current, ...changes }
      saveSettings(next)
      return next
    })
  }, [])
  return [settings, update] as const
}
