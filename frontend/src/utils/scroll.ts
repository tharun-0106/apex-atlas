export function scrollToTop(element?: HTMLElement | null) {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ;(element ?? window).scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' })
}
