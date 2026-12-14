import React from 'react'
import { motion } from 'framer-motion'
import { BRANCH_COLORS } from '../api.js'
import Confidence from './m-Confidence.jsx'
import TrustPanel from './m-TrustPanel.jsx'
import ProjectCard from './m-ProjectCard.jsx'

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
function Marked({ text = '', words = [] }) {
  const ws = (words || []).filter((w) => w && w.length > 1)
  if (!ws.length) return text
  const re = new RegExp(`(${ws.map(esc).join('|')})`, 'gi')
  return text.split(re).map((p, i) => (i % 2 ? <mark key={i}>{p}</mark> : p))
}
const chips = (v) => (Array.isArray(v) ? v : String(v || '').split(/[,;]/)).map((s) => String(s).trim()).filter(Boolean)

export default function ResultCard({ r, rank, query }) {
  return (
    <motion.article className="glass card m-result" initial={{ opacity: 0, y: 40, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ delay: rank * 0.14, type: 'spring', stiffness: 120, damping: 18 }}>
      <div className="m-rank">{rank + 1}</div>
      <header className="m-res-head">
        <div>
          <h3>{r.name}</h3>
          <div className="m-chips">
            {(r.branches || []).map((b) => <span key={b} className="chip" style={{ borderColor: BRANCH_COLORS[b], color: BRANCH_COLORS[b] }}><i className="m-dot" style={{ background: BRANCH_COLORS[b] }} />{b}</span>)}
            {r.difficulty && <span className="badge">{r.difficulty}</span>}
            {r.cross_branch && <span className="badge m-cross">⚡ cross-branch</span>}
            {r.stretch && <span className="badge warn">↗ stretch for your level</span>}
          </div>
        </div>
        <Confidence score={r.score} confidence={r.confidence} delay={rank * 0.14} />
      </header>
      {r.explanation && <div className="m-why"><span className="label">Why this link</span><p>{r.explanation}</p></div>}
      {r.evidence && <blockquote className="m-evidence"><Marked text={r.evidence} words={r.highlight} /></blockquote>}
      <TrustPanel result={r} />
      <div className="m-grid2">
        <div><span className="label">What it does</span><p>{r.what_it_does}</p></div>
        <div><span className="label">Data used</span><p>{r.data_used}</p></div>
      </div>
      <div className="m-chips"><span className="label">Technique</span>{chips(r.technique).map((t) => <span className="chip m-tech" key={t}>{t}</span>)}</div>
      {r.concepts?.length > 0 && <div className="m-chips"><span className="label">Concepts</span>{chips(r.concepts).map((t) => <span className="chip m-concept" key={t}>{t}</span>)}</div>}
      {r.projects?.length > 0 && <div className="m-projects">{r.projects.slice(0, 2).map((p, i) => <ProjectCard key={i} idx={i} project={p} result={r} query={query} />)}</div>}
    </motion.article>
  )
}
