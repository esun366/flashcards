import { useEffect, useRef, useState } from 'react'
import { listOllamaModels } from '../ai/ollama'
import { useAiSettings } from '../ai/settings'
import { Breadcrumbs } from '../components/Breadcrumbs'

interface Status {
  kind: 'ok' | 'error'
  text: string
}

export function SettingsPage() {
  const [settings, update] = useAiSettings()
  const [status, setStatus] = useState<Status | null>(null)
  const [models, setModels] = useState<string[] | null>(null)
  const [busy, setBusy] = useState(false)

  async function refresh(url = settings.ollamaUrl) {
    setBusy(true)
    setStatus(null)
    try {
      const list = await listOllamaModels(url)
      setModels(list)
      if (list.length === 0) {
        setStatus({ kind: 'error', text: 'Connected, but no models are installed. Run `ollama pull llama3.1` (or another model) first.' })
      } else {
        if (!list.includes(settings.ollamaModel)) update({ ollamaModel: list[0] })
        setStatus({ kind: 'ok', text: `Connected. ${list.length} model${list.length === 1 ? '' : 's'} available.` })
      }
    } catch (error) {
      setModels(null)
      setStatus({ kind: 'error', text: error instanceof Error ? error.message : 'Could not reach Ollama.' })
    } finally {
      setBusy(false)
    }
  }

  // Probe once on mount; later probes are user-triggered.
  const refreshRef = useRef(refresh)
  useEffect(() => {
    refreshRef.current = refresh
  })
  useEffect(() => {
    const timer = setTimeout(() => void refreshRef.current(), 0)
    return () => clearTimeout(timer)
  }, [])

  return (
    <div className="page">
      <Breadcrumbs items={[{ label: 'Subjects', to: '/' }, { label: 'Settings' }]} />
      <div className="page-header">
        <h1>Settings</h1>
      </div>

      <section className="panel">
        <h2 className="panel-title">Question generator</h2>
        <p className="muted">
          "Generate from notes" runs a local model through Ollama. Nothing leaves this machine, and everything
          else in the app works without it.
        </p>
        <label className="field">
          <span className="field-label">Ollama server URL</span>
          <div className="inline-form">
            <input
              className="input"
              value={settings.ollamaUrl}
              onChange={(e) => update({ ollamaUrl: e.target.value })}
              spellCheck={false}
            />
            <button className="btn" onClick={() => refresh()} disabled={busy}>
              {busy ? 'Connecting…' : 'Test connection'}
            </button>
          </div>
        </label>
        <label className="field">
          <span className="field-label">Model</span>
          {models && models.length > 0 ? (
            <select className="input" value={settings.ollamaModel} onChange={(e) => update({ ollamaModel: e.target.value })}>
              {models.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          ) : (
            <input
              className="input"
              placeholder="e.g. llama3.1"
              value={settings.ollamaModel}
              onChange={(e) => update({ ollamaModel: e.target.value })}
              spellCheck={false}
            />
          )}
        </label>
        {status && <p className={status.kind === 'ok' ? 'notice notice-ok' : 'notice notice-error'}>{status.text}</p>}
        <p className="muted small">
          Install from ollama.com, then run <code>ollama pull llama3.1</code> (or any instruct model). Larger
          models write noticeably better questions. Ollama allows requests from localhost by default; if this app
          is served from another host, start Ollama with <code>OLLAMA_ORIGINS</code> set to that origin.
        </p>
      </section>
    </div>
  )
}
