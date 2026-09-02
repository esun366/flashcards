import type { DeckStats } from '../db/progress'

/** Segmented bar showing known / learning / new proportions. */
export function ProgressBar({ stats }: { stats: DeckStats }) {
  const total = Math.max(stats.total, 1)
  const pct = (n: number) => `${(n / total) * 100}%`
  return (
    <div className="progress-bar" role="img" aria-label={`${stats.known} known, ${stats.learning} learning, ${stats.fresh} new`}>
      <span className="progress-known" style={{ width: pct(stats.known) }} />
      <span className="progress-learning" style={{ width: pct(stats.learning) }} />
      <span className="progress-new" style={{ width: pct(stats.fresh) }} />
    </div>
  )
}
