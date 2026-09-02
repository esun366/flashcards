import { useRef, useState, type FormEvent } from 'react'
import { fileToDataUrl } from '../lib/image'

export interface CardDraft {
  front: string
  back: string
  image?: string
}

interface CardEditorProps {
  initial?: CardDraft
  submitLabel: string
  onSubmit: (draft: CardDraft) => Promise<void> | void
  onCancel?: () => void
  /** Keep the form mounted and clear it after a successful submit (used for "add card"). */
  resetAfterSubmit?: boolean
}

export function CardEditor({ initial, submitLabel, onSubmit, onCancel, resetAfterSubmit }: CardEditorProps) {
  const [front, setFront] = useState(initial?.front ?? '')
  const [back, setBack] = useState(initial?.back ?? '')
  const [image, setImage] = useState<string | undefined>(initial?.image)
  const [error, setError] = useState<string | null>(null)
  const frontRef = useRef<HTMLTextAreaElement>(null)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!front.trim() && !back.trim() && !image) return
    await onSubmit({ front: front.trim(), back: back.trim(), image })
    if (resetAfterSubmit) {
      setFront('')
      setBack('')
      setImage(undefined)
      frontRef.current?.focus()
    }
  }

  async function handleImage(file: File | undefined) {
    if (!file) return
    setError(null)
    try {
      setImage(await fileToDataUrl(file))
    } catch {
      setError('Could not read that image.')
    }
  }

  return (
    <form className="card-editor" onSubmit={handleSubmit}>
      <div className="card-editor-fields">
        <label className="field">
          <span className="field-label">Front (term)</span>
          <textarea
            ref={frontRef}
            className="input textarea"
            rows={2}
            value={front}
            onChange={(e) => setFront(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                e.currentTarget.form?.requestSubmit()
              }
            }}
          />
        </label>
        <label className="field">
          <span className="field-label">Back (definition)</span>
          <textarea
            className="input textarea"
            rows={2}
            value={back}
            onChange={(e) => setBack(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                e.currentTarget.form?.requestSubmit()
              }
            }}
          />
        </label>
      </div>
      <div className="card-editor-footer">
        <div className="image-controls">
          {image ? (
            <>
              <img className="image-thumb" src={image} alt="" />
              <button className="btn btn-ghost btn-sm" type="button" onClick={() => setImage(undefined)}>
                Remove image
              </button>
            </>
          ) : (
            <label className="btn btn-ghost btn-sm">
              Add image…
              <input type="file" accept="image/*" hidden onChange={(e) => handleImage(e.target.files?.[0])} />
            </label>
          )}
          {error && <span className="error-text">{error}</span>}
        </div>
        <div className="button-row">
          {onCancel && (
            <button className="btn" type="button" onClick={onCancel}>Cancel</button>
          )}
          <button className="btn btn-primary" type="submit" disabled={!front.trim() && !back.trim() && !image}>
            {submitLabel}
          </button>
        </div>
      </div>
      <p className="hint">Enter submits · Shift+Enter adds a line break</p>
    </form>
  )
}
