import React, { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import Universe from './components/Universe.jsx'
import Mapper from './pages/Mapper.jsx'
import XRay from './pages/XRay.jsx'
import Compare from './pages/Compare.jsx'
import Contribute from './pages/Contribute.jsx'
import EvalLab from './pages/EvalLab.jsx'
import Admin from './pages/Admin.jsx'
import { usePermissions } from './lib/perm.js'
import Explore from './pages/Explore.jsx'
import StatusPill from './components/StatusPill.jsx'
import AuthBar, { AuthHost } from './components/a-AuthBar.jsx'
import ChatWidget from './components/ch-ChatWidget.jsx'

const TABS = [
  ['mapper', 'Mapper'], ['xray', 'Syllabus X-Ray'], ['explore', 'Bridge Map'],
  ['compare', 'Compare'], ['contribute', 'Contribute & Gaps'], ['eval', 'Eval Lab'],
]

const Landing = lazy(() => import('./pages/Landing.jsx'))

// Signed-out visitors see the landing page; signed-in users get the feature workspace.
export default function App() {
  const { user, loading } = usePermissions()
  if (loading) return <div className="app" />
  if (!user) return <Suspense fallback={<div className="app" />}><Landing /><AuthHost /></Suspense>
  return <Workspace />
}

// Publishes the header's real height as --hdr so every page starts below it.
function useHeaderHeight() {
  const ref = useRef(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const set = () => document.documentElement.style.setProperty('--hdr', Math.ceil(el.getBoundingClientRect().bottom) + 'px')
    set()
    const ro = new ResizeObserver(set); ro.observe(el)
    window.addEventListener('resize', set)
    return () => { ro.disconnect(); window.removeEventListener('resize', set) }
  }, [])
  return ref
}

function Workspace() {
  const hdr = useHeaderHeight()
  const { can, loading } = usePermissions()
  const [tab, setTab] = useState('mapper')
  const isAdmin = can('users:manage')
  useEffect(() => { if (tab === 'admin' && !loading && !isAdmin) setTab('mapper') }, [tab, loading, isAdmin])
  // focus drives the 3D universe: {branch, topic, appIds:[ids], noMatch:bool, nonce}
  const [focus, setFocus] = useState(null)
  const [newAppId, setNewAppId] = useState(null)   // set after a live add to trigger the burst animation
  const [prefill, setPrefill] = useState(null)     // {branch, topic} to prefill Mapper (from X-Ray, Gaps, etc.)
  const shared = { focus, setFocus, newAppId, setNewAppId, prefill, setPrefill, goto: setTab }
  const Page = { mapper: Mapper, xray: XRay, explore: Explore, compare: Compare, contribute: Contribute, eval: EvalLab, admin: Admin }[tab]
  return (
    <div className="app">
      <Universe focus={focus} newAppId={newAppId} interactive={tab === 'explore'} onNodeClick={(n) => { if (tab !== 'explore') setTab('explore') }} />
      <header className="topbar glass" ref={hdr}>
        <div className="brand"><span className="logo" /><span className="brand-t">Syllabus <b>to</b> Solutions</span></div>
        <nav aria-label="Features">
          {[...TABS, ...(isAdmin ? [['admin', 'Admin']] : [])].map(([k, l]) => (
            <button key={k} className={'tab ' + (tab === k ? 'on' : '')} onClick={() => setTab(k)}>{l}</button>
          ))}
        </nav>
        <div className="topbar-r">
          <StatusPill />
          <AuthBar goto={setTab} />
        </div>
      </header>
      <main className={'stage ' + (tab === 'explore' ? 'stage-explore' : '')}>
        <AnimatePresence mode="wait">
          <motion.div key={tab} className="page" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }} transition={{ duration: 0.35 }}>
            <Page {...shared} />
          </motion.div>
        </AnimatePresence>
      </main>
      <ChatWidget goto={setTab} setPrefill={setPrefill} />
    </div>
  )
}

