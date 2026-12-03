import { Link } from 'react-router-dom'

export default function NotFound() {
  return (
    <section className="shell flex min-h-[70vh] flex-col justify-center pt-24">
      <p className="eyebrow">Off track</p>
      <h1 className="display mt-4 text-[clamp(5rem,18vw,14rem)] text-white/90">404</h1>
      <p className="mt-4 text-lg text-muted">Into the gravel. That page doesn&apos;t exist.</p>
      <Link to="/" className="btn-light mt-8 w-max">
        Back to the grid
      </Link>
    </section>
  )
}
