import { useMemo, useRef, useState } from 'react'
import { addCards } from '../db/repo'
import {
  csvToCards,
  parsePasted,
  resolveRowSeparator,
  resolveTermSeparator,
  type RowSeparator,
  type TermSeparator,
} from '../lib/importExport'
import { plural } from '../lib/format'

export function ImportPanel({ deckId, onDone }: { deckId: number; onDone: (message: string) => void }) {
  const [text, setText] = useState('')
  const [termSep, setTermSep] = useState<TermSeparator>('tab')
  const [termCustom, setTermCustom] = useState(' - ')
  const [rowSep, setRowSep] = useState<RowSeparator>('newline')
  const [rowCustom, setRowCustom] = useState('\n\n')
  const [message, setMessage] = useState<string | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  const preview = useMemo(
    () => parsePasted(text, resolveTermSeparator(termSep, termCustom), resolveRowSeparator(rowSep, rowCustom)),
    [text, termSep, termCustom, rowSep, rowCustom],
  )

  async function handleImportPasted() {
    if (preview.cards.length === 0) return
    const added = await addCards(deckId, preview.cards)
    setText('')
    onDone(`Imported ${plural(added, 'card')}${preview.skipped ? `, skipped ${preview.skipped} line(s) without a separator` : ''}.`)
  }

  async function handleCsv(file: File | undefined) {
    if (!file) return
    try {
      const result = csvToCards(await file.text())
      if (result.cards.length === 0) {
        setMessage('No cards found in that file. Expected two columns: front, back.')
        return
      }
      const added = await addCards(deckId, result.cards)
      onDone(`Imported ${plural(added, 'card')} from ${file.name}${result.skipped ? `, skipped ${result.skipped} row(s)` : ''}.`)
    } catch {
      setMessage('Could not read that CSV file.')
    } finally {
      if (fileInput.current) fileInput.current.value = ''
    }
  }

  return (
    <div className="import-panel">
      <div className="import-section">
        <h3 className="panel-subtitle">Paste a list</h3>
        <p className="muted">One card per line, term then definition. Works with Quizlet's export format.</p>
        <textarea
          className="input textarea import-textarea"
          rows={8}
          placeholder={'Thermocline\tLayer where temperature drops rapidly with depth\nHalocline\tLayer where salinity changes sharply with depth'}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <div className="separator-options">
          <fieldset className="option-group">
            <legend>Between term and definition</legend>
            <label><input type="radio" checked={termSep === 'tab'} onChange={() => setTermSep('tab')} /> Tab</label>
            <label><input type="radio" checked={termSep === 'comma'} onChange={() => setTermSep('comma')} /> Comma</label>
            <label>
              <input type="radio" checked={termSep === 'custom'} onChange={() => setTermSep('custom')} /> Custom
              <input
                className="input input-tiny"
                value={termCustom}
                onChange={(e) => setTermCustom(e.target.value)}
                onFocus={() => setTermSep('custom')}
                aria-label="Custom term separator"
              />
            </label>
          </fieldset>
          <fieldset className="option-group">
            <legend>Between cards</legend>
            <label><input type="radio" checked={rowSep === 'newline'} onChange={() => setRowSep('newline')} /> New line</label>
            <label><input type="radio" checked={rowSep === 'semicolon'} onChange={() => setRowSep('semicolon')} /> Semicolon</label>
            <label>
              <input type="radio" checked={rowSep === 'custom'} onChange={() => setRowSep('custom')} /> Custom
              <input
                className="input input-tiny"
                value={rowCustom.replace(/\n/g, '\\n')}
                onChange={(e) => setRowCustom(e.target.value.replace(/\\n/g, '\n'))}
                onFocus={() => setRowSep('custom')}
                aria-label="Custom card separator"
              />
            </label>
          </fieldset>
        </div>
        <div className="import-footer">
          <span className="muted">
            {text.trim()
              ? `${plural(preview.cards.length, 'card')} detected${preview.skipped ? `, ${preview.skipped} line(s) will be skipped` : ''}`
              : 'Paste text to see a preview'}
          </span>
          <button className="btn btn-primary" disabled={preview.cards.length === 0} onClick={handleImportPasted}>
            Import {preview.cards.length > 0 ? preview.cards.length : ''} cards
          </button>
        </div>
        {preview.cards.length > 0 && (
          <ul className="preview-list">
            {preview.cards.slice(0, 5).map((card, i) => (
              <li key={i}>
                <strong>{card.front}</strong> <span className="muted">→</span> {card.back}
              </li>
            ))}
            {preview.cards.length > 5 && <li className="muted">…and {preview.cards.length - 5} more</li>}
          </ul>
        )}
      </div>

      <div className="import-section">
        <h3 className="panel-subtitle">Import a CSV file</h3>
        <p className="muted">Two columns: front, back. A header row is skipped automatically.</p>
        <label className="btn">
          Choose CSV file…
          <input ref={fileInput} type="file" accept=".csv,text/csv" hidden onChange={(e) => handleCsv(e.target.files?.[0])} />
        </label>
      </div>

      {message && <p className="notice">{message}</p>}
    </div>
  )
}
