import { Link } from 'react-router-dom'

export function NotFound() {
  return (
    <div className="page">
      <h1>Not found</h1>
      <p className="muted">That page doesn't exist.</p>
      <Link className="btn" to="/">Back to subjects</Link>
    </div>
  )
}
