import type { Card } from '../db/db'

export interface ParsedCard {
  front: string
  back: string
}

export interface ParseResult {
  cards: ParsedCard[]
  /** Non-empty rows that had no separator and were skipped. */
  skipped: number
}

export type TermSeparator = 'tab' | 'comma' | 'custom'
export type RowSeparator = 'newline' | 'semicolon' | 'custom'

export function resolveTermSeparator(kind: TermSeparator, custom: string): string {
  if (kind === 'tab') return '\t'
  if (kind === 'comma') return ','
  return custom
}

export function resolveRowSeparator(kind: RowSeparator, custom: string): string {
  if (kind === 'newline') return '\n'
  if (kind === 'semicolon') return ';'
  return custom
}

/**
 * Parse pasted text in the "term<sep>definition" per-row format.
 * Only the first occurrence of the term separator splits a row, so definitions
 * may contain the separator character.
 */
export function parsePasted(text: string, termSep: string, rowSep: string): ParseResult {
  const cards: ParsedCard[] = []
  let skipped = 0
  const normalized = text.replace(/\r\n?/g, '\n')
  const rows = rowSep === '\n' ? normalized.split('\n') : normalized.split(rowSep)

  for (const raw of rows) {
    const row = raw.trim()
    if (!row) continue
    if (!termSep) {
      skipped += 1
      continue
    }
    const index = row.indexOf(termSep)
    if (index === -1) {
      skipped += 1
      continue
    }
    const front = row.slice(0, index).trim()
    const back = row.slice(index + termSep.length).trim()
    if (!front && !back) continue
    cards.push({ front, back })
  }

  return { cards, skipped }
}

/** Minimal RFC 4180 CSV parser: handles quoted fields, escaped quotes and newlines inside quotes. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let inQuotes = false
  const input = text.replace(/^﻿/, '')

  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i]
    if (inQuotes) {
      if (ch === '"') {
        if (input[i + 1] === '"') {
          field += '"'
          i += 1
        } else {
          inQuotes = false
        }
      } else {
        field += ch
      }
      continue
    }

    if (ch === '"') {
      inQuotes = true
    } else if (ch === ',') {
      row.push(field)
      field = ''
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && input[i + 1] === '\n') i += 1
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else {
      field += ch
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field)
    rows.push(row)
  }

  return rows.filter((r) => r.some((cell) => cell.trim().length > 0))
}

const HEADER_WORDS = new Set(['front', 'back', 'term', 'definition', 'question', 'answer', 'word', 'meaning'])

/** Turn CSV text into cards, using the first two columns and skipping a recognizable header row. */
export function csvToCards(text: string): ParseResult {
  const rows = parseCsv(text)
  const cards: ParsedCard[] = []
  let skipped = 0

  rows.forEach((row, index) => {
    const [front = '', back = ''] = row
    if (index === 0 && HEADER_WORDS.has(front.trim().toLowerCase()) && HEADER_WORDS.has(back.trim().toLowerCase())) {
      return
    }
    if (row.length < 2 || (!front.trim() && !back.trim())) {
      skipped += 1
      return
    }
    cards.push({ front: front.trim(), back: back.trim() })
  })

  return { cards, skipped }
}

function csvEscape(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`
  }
  return value
}

export function cardsToCsv(cards: Pick<Card, 'front' | 'back'>[]): string {
  const lines = ['front,back']
  for (const card of cards) {
    lines.push(`${csvEscape(card.front)},${csvEscape(card.back)}`)
  }
  return lines.join('\r\n') + '\r\n'
}

export function downloadText(filename: string, content: string, type = 'text/plain') {
  const blob = new Blob([content], { type })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}

export function safeFilename(name: string): string {
  return name.replace(/[^a-z0-9-_ ]/gi, '').trim().replace(/\s+/g, '-').toLowerCase() || 'deck'
}
