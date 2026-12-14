import React, { useEffect, useMemo, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { api, BRANCH_COLORS } from '../api.js'

const BR = Object.keys(BRANCH_COLORS)
const fire = (name, detail) => window.dispatchEvent(new CustomEvent(name, { detail }))

export default function Explore({ setPrefill, goto }) {
  const [graph, setGraph] = useState(null)
  const [apps, setApps] = useState([])
  const [sel, setSel] = useState(null)
  const [active, setActive] = useState([])
  const [q, setQ] = useState('')
  const [miss, setMiss] = useState(false)

  useEffect(() => {
    api.graph().then(setGraph).catch(() => setGraph({ nodes: [], edges: [] }))
    api.listApps().then(setApps).catch(() => {})
    const onSel = (e) => setSel(e.detail)
    window.addEventListener('universe:select', onSel)
    return () => { window.removeEventListener('universe:select', onSel); fire('universe:filter', { branches: [] }) }
  }, [])

  const nodes = graph?.nodes || []
  const bridges = useMemo(() => nodes.filter((n) => n.type === 'app' && (n.branches || []).length >= 3), [nodes])
  const counts = useMemo(() => ({ topics: nodes.filter((n) => n.type === 'topic').length, apps: nodes.filter((n) => n.type === 'app').length }), [nodes])

  const toggle = (b) => {
    const next = active.includes(b) ? active.filter((x) => x !== b) : [...active, b]
    setActive(next); fire('universe:filter', { branches: next })
  }
  const search = (e) => {
    e.preventDefault()
    const t = q.trim().toLowerCase(); if (!t) return
    const n = nodes.find((x) => x.label.toLowerCase().includes(t))
    setMiss(!n)
    if (n) { fire('universe:fly', { id: n.id }); setSel(n) }
  }

  const rec = sel?.type === 'app' ? apps.find((a) => 'A:' + a.id === sel.id) : null
  const mapIt = () => {
    if (!sel) return
    if (sel.type === 'app') setPrefill?.({ branch: (sel.branches || [])[0] || 'Computer', topic: sel.label })
    else setPrefill?.({ branch: sel.branch || sel.label, topic: sel.type === 'topic' ? sel.label : '' })
    goto?.('mapper')
  }

  return (
    <>
      <aside className="glass u-panel u-left" aria-label="Graph controls">
        <h2 className="h2" style={{ margin: 0 }}>Bridge Map</h2>
        <p className="muted" style={{ fontSize: '.82rem', margin: '4px 0 12px' }}>
          {graph ? `${counts.topics} syllabus topics → ${counts.apps} AI applications. Drag to orbit, scroll to zoom, click a node.` : 'Loading universe…'}
        </p>
        <div className="label">Branches (click to filter)</div>
        <div className="row" style={{ gap: 6, marginBottom: 14 }}>
          {BR.map((b) => (
            <button key={b} className={'chip ' + (active.includes(b) ? 'on' : '')} onClick={() => toggle(b)} style={active.includes(b) ? { borderColor: BRANCH_COLORS[b] } : undefined}>
              <span className="u-dot" style={{ background: BRANCH_COLORS[b], color: BRANCH_COLORS[b] }} />{b}
            </button>
          ))}
          {active.length > 0 && <button className="chip" onClick={() => { setActive([]); fire('universe:filter', { branches: [] }) }}>clear</button>}
        </div>
        <form onSubmit={search} style={{ marginBottom: 14 }}>
          <label className="label" htmlFor="ugs">Search in graph</label>
          <input id="ugs" className="input" placeholder="e.g. bearing, transformer…" value={q} onChange={(e) => { setQ(e.target.value); setMiss(false) }} />
          {miss && <div className="badge bad" style={{ marginTop: 6 }}>no node matches</div>}
        </form>
        <div className="label">Legend</div>
        <div className="col" style={{ gap: 4, fontSize: '.82rem', marginBottom: 14 }}>
          <span><span className="u-dot" style={{ background: '#fff', width: 14, height: 14, color: '#ffb020' }} /> Branch hub</span>
          <span><span className="u-dot" style={{ background: '#ffe2b0', color: '#ffe2b0', width: 6, height: 6 }} /> Topic star (branch colour)</span>
          <span>◆ Application planet · ◈ ringed = bridge (3+ branches)</span>
        </div>
        <div className="label">Bridge applications ({bridges.length})</div>
        <div className="row" style={{ gap: 6 }}>
          {bridges.map((n) => (
            <button key={n.id} className="chip" title={n.label} onClick={() => { fire('universe:fly', { id: n.id }); setSel(n) }}>
              ◈ {n.label.length > 30 ? n.label.slice(0, 29) + '…' : n.label}
            </button>
          ))}
          {graph && !bridges.length && <span className="muted">none yet</span>}
        </div>
      </aside>

      <AnimatePresence>
        {sel && (
          <motion.aside key={sel.id} className="glass u-panel u-right" aria-live="polite"
            initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 40 }} transition={{ duration: 0.3 }}>
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'nowrap' }}>
              <span className="badge">{sel.type === 'app' ? 'Application' : sel.type === 'topic' ? 'Syllabus topic' : 'Branch'}</span>
              <button className="chip" aria-label="Close details" onClick={() => setSel(null)}>✕</button>
            </div>
            <h3 className="h2" style={{ marginTop: 10 }}>{sel.label}</h3>
            <div className="row" style={{ gap: 6, marginBottom: 10 }}>
              {(sel.type === 'app' ? sel.branches || [] : [sel.branch || sel.label]).map((b) => (
                <span key={b} className="chip"><span className="u-dot" style={{ background: BRANCH_COLORS[b], color: BRANCH_COLORS[b] }} />{b}</span>
              ))}
              {rec?.difficulty && <span className={'badge ' + (rec.difficulty === 'Beginner' ? 'good' : rec.difficulty === 'Advanced' ? 'bad' : 'warn')}>{rec.difficulty}</span>}
            </div>
            {sel.type === 'app' && (
              <p className="muted" style={{ fontSize: '.88rem' }}>
                {rec ? (rec.what_it_does || rec.description || 'Open in Mapper for the full explanation.') : 'Open in Mapper for the full explanation.'}
              </p>
            )}
            {sel.type === 'topic' && <p className="muted" style={{ fontSize: '.88rem' }}>See which real AI applications this syllabus topic connects to.</p>}
            {sel.type !== 'branch' && (
              <button className="btn btn-primary" onClick={mapIt}>{sel.type === 'app' ? 'Search this in Mapper' : 'Map this topic'}</button>
            )}
          </motion.aside>
        )}
      </AnimatePresence>
    </>
  )
}
