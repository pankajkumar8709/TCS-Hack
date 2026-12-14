import React, { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import Universe from './components/Universe.jsx'
import Mapper from './pages/Mapper.jsx'
import XRay from './pages/XRay.jsx'
import Compare from './pages/Compare.jsx'
import Contribute from './pages/Contribute.jsx'
import EvalLab from './pages/EvalLab.jsx'
import Explore from './pages/Explore.jsx'
import StatusPill from './components/StatusPill.jsx'

const TABS = [
  ['mapper', 'Mapper'], ['xray', 'Syllabus X-Ray'], ['explore', 'Bridge Map'],
  ['compare', 'Compare'], ['contribute', 'Contribute & Gaps'], ['eval', 'Eval Lab'],
]

export default function App() {
  const [tab, setTab] = useState('mapper')
  // focus drives the 3D universe: {branch, topic, appIds:[ids], noMatch:bool, nonce}
  const [focus, setFocus] = useState(null)
  const [newAppId, setNewAppId] = useState(null)   // set after a live add to trigger the burst animation
  const [prefill, setPrefill] = useState(null)     // {branch, topic} to prefill Mapper (from X-Ray, Gaps, etc.)
  const shared = { focus, setFocus, newAppId, setNewAppId, prefill, setPrefill, goto: setTab }
  const Page = { mapper: Mapper, xray: XRay, explore: Explore, compare: Compare, contribute: Contribute, eval: EvalLab }[tab]
  return (
    <div className="app">
      <Universe focus={focus} newAppId={newAppId} interactive={tab === 'explore'} onNodeClick={(n) => { if (tab !== 'explore') setTab('explore') }} />
      <header className="topbar glass">
        <div className="brand"><span className="logo" />Syllabus <b>to</b> Solutions</div>
        <nav>
          {TABS.map(([k, l]) => (
            <button key={k} className={'tab ' + (tab === k ? 'on' : '')} onClick={() => setTab(k)}>{l}</button>
          ))}
        </nav>
        <StatusPill />
      </header>
      <main className={'stage ' + (tab === 'explore' ? 'stage-explore' : '')}>
        <AnimatePresence mode="wait">
          <motion.div key={tab} className="page" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }} transition={{ duration: 0.35 }}>
            <Page {...shared} />
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  )
}
