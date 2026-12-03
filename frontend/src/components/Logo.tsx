import { Link } from 'react-router-dom'
import { scrollToTop } from '../utils/scroll'

/** A racing line clipping an apex: the mark. */
export function LogoMark({ className = 'h-7 w-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="logo-g" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0%" stopColor="#2EE6FF" />
          <stop offset="100%" stopColor="#FF2E88" />
        </linearGradient>
      </defs>
      <path d="M4 28 C 10 28, 12 6, 16 6 S 22 28, 28 28" fill="none" stroke="url(#logo-g)" strokeWidth="3.2" strokeLinecap="round" />
      <circle cx="16" cy="6" r="2.6" fill="#fff" />
    </svg>
  )
}

export default function Logo() {
  return (
    <Link to="/" onClick={() => scrollToTop()} className="group flex items-center gap-2.5" aria-label="Apex Atlas home">
      <LogoMark />
      <span className="font-display text-[15px] font-bold uppercase tracking-[0.08em]">
        Apex<span className="text-muted transition group-hover:text-fg">Atlas</span>
      </span>
    </Link>
  )
}
