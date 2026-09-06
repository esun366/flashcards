import type { ReactNode } from 'react'
import { Link, NavLink } from 'react-router-dom'

export function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="app">
      <header className="app-header">
        <Link to="/" className="brand">
          <span className="brand-mark" aria-hidden="true" />
          Flashcards
        </Link>
        <nav className="nav-links">
          <NavLink to="/" end>Subjects</NavLink>
          <NavLink to="/generate">Generate from notes</NavLink>
          <NavLink to="/settings">Settings</NavLink>
        </nav>
      </header>
      <main className="app-main">{children}</main>
    </div>
  )
}
