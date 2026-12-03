import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useState, type RefObject } from 'react'
import { scrollToTop } from '../utils/scroll'

/** Bottom-right "up" button. Watches the window, or a scrolling element such as the track overlay. */
export default function BackToTop({ container }: { container?: RefObject<HTMLElement> }) {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const el = container?.current
    const target: HTMLElement | Window = el ?? window
    const onScroll = () => setVisible((el ? el.scrollTop : window.scrollY) > 400)
    onScroll()
    target.addEventListener('scroll', onScroll, { passive: true })
    return () => target.removeEventListener('scroll', onScroll)
  }, [container])

  return (
    <AnimatePresence>
      {visible && (
        <motion.button
          type="button"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 12 }}
          onClick={() => scrollToTop(container?.current)}
          className="fixed bottom-5 right-5 z-40 flex h-12 w-12 items-center justify-center rounded-full border border-white/20 bg-black/70 text-fg backdrop-blur-xl transition-colors hover:bg-white hover:text-black sm:bottom-8 sm:right-8"
          aria-label="Back to top"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M12 19V5M5 12l7-7 7 7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </motion.button>
      )}
    </AnimatePresence>
  )
}
