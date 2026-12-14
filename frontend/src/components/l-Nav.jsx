import { motion } from 'framer-motion'

export const openAuth = mode => window.dispatchEvent(new CustomEvent('auth:open', { detail: { mode } }))
export const goTo = id => {
  const el = document.getElementById(id)
  if (el) el.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' })
}
const LINKS = [['problem', 'Problem'], ['how', 'How it works'], ['features', 'Features'], ['trust', 'Trust']]

export default function Nav() {
  return (
    <motion.header className="l-nav" initial={{ opacity: 0, y: -16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1, delay: .6, ease: [.2, .7, .2, 1] }}>
      <button className="l-brand" onClick={() => goTo('top')} aria-label="Syllabus to Solutions, back to top">
        <span className="logo" aria-hidden="true" />
        <span className="l-brand-t">Syllabus <b>to</b> Solutions</span>
      </button>
      <nav className="l-links" aria-label="Sections">
        {LINKS.map(([id, t]) => <button key={id} className="l-link" onClick={() => goTo(id)}>{t}</button>)}
      </nav>
      <div className="l-nav-cta">
        <button className="btn btn-ghost l-sm" onClick={() => openAuth('login')}>Sign in</button>
        <button className="btn btn-primary l-sm" onClick={() => openAuth('signup')}>Get started</button>
      </div>
    </motion.header>
  )
}
