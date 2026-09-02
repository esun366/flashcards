import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/db'
import type { DeckStats } from '../db/progress'
import { ProgressBar } from './ProgressBar'
import { formatDate } from '../lib/format'

export function DeckStatsPanel({ deckId, stats, onReset }: { deckId: number; stats: DeckStats; onReset: () => void }) {
  const [showHistory, setShowHistory] = useState(false)
  const sessions = useLiveQuery(
    () => db.sessions.where('deckId').equals(deckId).reverse().sortBy('startedAt'),
    [deckId],
  )
  const recent = (sessions ?? []).slice(0, 10)

  return (
    <section className="panel stats-panel">
      <div className="stats-grid">
        <div className="stat">
          <span className="stat-value stat-known">{stats.known}</span>
          <span className="stat-label">Known</span>
        </div>
        <div className="stat">
          <span className="stat-value stat-learning">{stats.learning}</span>
          <span className="stat-label">Still learning</span>
        </div>
        <div className="stat">
          <span className="stat-value stat-new">{stats.fresh}</span>
          <span className="stat-label">New</span>
        </div>
        <div className="stat">
          <span className="stat-value">{stats.accuracy == null ? '—' : `${stats.accuracy}%`}</span>
          <span className="stat-label">Accuracy</span>
        </div>
        <div className="stat">
          <span className={`stat-value ${stats.due > 0 ? 'stat-due' : ''}`}>{stats.due}</span>
          <span className="stat-label">Due for review</span>
        </div>
      </div>
      <ProgressBar stats={stats} />
      <div className="stats-footer">
        <button className="btn btn-ghost btn-sm" onClick={() => setShowHistory((v) => !v)}>
          {showHistory ? 'Hide' : 'Show'} session history{sessions ? ` (${sessions.length})` : ''}
        </button>
        <button className="btn btn-ghost btn-sm btn-danger-text" onClick={onReset} disabled={stats.timesSeen === 0 && stats.known === 0}>
          Reset progress
        </button>
      </div>
      {showHistory && (
        recent.length === 0 ? (
          <p className="muted">No sessions yet.</p>
        ) : (
          <table className="history-table">
            <thead>
              <tr>
                <th>When</th>
                <th>Mode</th>
                <th>Got it</th>
                <th>Missed</th>
                <th>Newly known</th>
              </tr>
            </thead>
            <tbody>
              {recent.map((session) => (
                <tr key={session.id}>
                  <td>{formatDate(session.startedAt)}</td>
                  <td className="capitalize">{session.mode}</td>
                  <td>{session.correct}</td>
                  <td>{session.incorrect}</td>
                  <td>{session.newlyKnown}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )
      )}
    </section>
  )
}
