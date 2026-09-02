export function formatDate(timestamp: number): string {
  return new Date(timestamp).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

export function formatRelativeDue(dueAt: number, now = Date.now()): string {
  const diff = dueAt - now
  if (diff <= 0) return 'due now'
  const hours = Math.round(diff / 3_600_000)
  if (hours < 24) return `due in ${hours}h`
  const days = Math.round(diff / 86_400_000)
  return `due in ${days}d`
}

export function plural(count: number, singular: string, pluralForm = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : pluralForm}`
}
