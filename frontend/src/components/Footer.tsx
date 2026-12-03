import { Link } from 'react-router-dom'
import { LogoMark } from './Logo'
import { NAV } from './Navbar'

export default function Footer() {
  return (
    <footer className="mt-24 border-t border-line">
      <div className="shell flex flex-col gap-8 pb-24 pt-10 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <LogoMark className="h-6 w-6" />
          <span className="text-sm text-muted">
            Created by <span className="font-semibold text-fg">Tharun D</span>
          </span>
        </div>
        <nav className="flex flex-wrap gap-x-6 gap-y-2 font-mono text-xs uppercase tracking-wider text-dim">
          {NAV.map((item) => (
            <Link key={item.to} to={item.to} className="transition hover:text-fg">
              {item.label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  )
}
