import type { CardStatus } from '../db/db'

const LABELS: Record<CardStatus, string> = {
  new: 'New',
  learning: 'Learning',
  known: 'Known',
}

export function StatusBadge({ status, due }: { status: CardStatus; due?: boolean }) {
  if (due) return <span className="badge badge-due">Review due</span>
  return <span className={`badge badge-${status}`}>{LABELS[status]}</span>
}
