import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import BackToTop from './BackToTop'
import Footer from './Footer'
import Navbar from './Navbar'

export default function Layout() {
  const { pathname } = useLocation()

  // New page, new scroll; opening a track over the grid keeps the grid's scroll
  const section = pathname.split('/')[1]
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [section])

  return (
    <div className="flex min-h-screen flex-col">
      <a
        href="#content"
        className="sr-only z-[60] rounded bg-white px-4 py-2 text-black focus:not-sr-only focus:fixed focus:left-2 focus:top-2"
      >
        Skip to content
      </a>
      <Navbar />
      <main id="content" className="flex-1">
        <Outlet />
      </main>
      <Footer />
      <BackToTop />
    </div>
  )
}
