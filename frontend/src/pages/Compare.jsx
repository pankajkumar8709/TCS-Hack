import React, { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { api, BRANCH_COLORS } from '../api.js'
import { SimMeter, Venn } from '../components/t-Venn.jsx'
import './t-tools.css'

const BR = ['Mechanical', 'Civil', 'Electrical', 'Electronics', 'Chemical', 'Computer']
const PRESETS = [
  { l: 'Vibration ↔ Structural health', a: ['Mechanical', 'Vibration analysis'], b: ['Civil', 'Structural health monitoring'] },
  { l: 'Control ↔ Process control', a: ['Electrical', 'Control systems'], b: ['Chemical', 'Process control'] },
  { l: 'Machine vision ↔ Surveying', a: ['Computer', 'Computer vision'], b: ['Civil', 'Remote sensing and GIS'] },
]

function band(s, th) {
  if (!th) return ['', '']
  return s >= th.high ? ['High', 'good'] : s >= th.medium ? ['Medium', 'warn'] : s >= th.no_match ? ['Low', ''] : ['No match', 'bad']
}

function Panel({ side, v, set, topics, color }) {
  const list = topics?.[v.branch] || []
  return (
    <div className="glass card t-cmp-panel" style={{ borderTop: `3px solid ${color}` }}>
      <div className="h2" style={{ color }}>Topic {side}</div>
      <label className="label">Branch</label>
      <select className="select" value={v.branch} onChange={(e) => set({ ...v, branch: e.target.value })}>{BR.map((b) => <option key={b}>{b}</option>)}</select>
      <label className="label">Topic</label>
      <input className="input" list={`t-dl-${side}`} value={v.topic} onChange={(e) => set({ ...v, topic: e.target.value })} placeholder="e.g. Vibration analysis" />
      <datalist id={`t-dl-${side}`}>{list.map((t) => <option key={t} value={t} />)}</datalist>
    </div>
  )
}

function AppList({ title, items, kind, th, onPick, delay = 0 }) {
  return (
    <div className={`glass card t-col ${kind}`}>
      <div className="label">{title} <span className="badge">{items.length}</span></div>
      {items.length === 0 && <div className="muted">None</div>}
      {items.map((a, i) => {
        const [bl, bc] = band(a.score ?? 0, th)
        return (
          <motion.button key={a.id} className="t-app" onClick={() => onPick(a)} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: delay + 0.07 * i }} whileHover={{ x: 3 }}>
            <span style={{ flex: 1, textAlign: 'left' }}>{a.name}</span>
            {a.score != null && <span className={`badge ${bc}`}>{bl} · {a.score.toFixed(2)}</span>}
          </motion.button>
        )
      })}
    </div>
  )
}

export default function Compare({ setPrefill, goto }) {
  const [A, setA] = useState({ branch: 'Mechanical', topic: 'Vibration analysis' })
  const [B, setB] = useState({ branch: 'Civil', topic: 'Structural health monitoring' })
  const [meta, setMeta] = useState(null)
  const [res, setRes] = useState(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  useEffect(() => { api.meta().then(setMeta).catch(() => {}) }, [])

  const run = async (a = A, b = B) => {
    if (!a.topic.trim() || !b.topic.trim()) { setErr('Enter a topic on both sides.'); return }
    setBusy(true); setErr('')
    try { setRes({ ...(await api.compare({ a_branch: a.branch, a_topic: a.topic, b_branch: b.branch, b_topic: b.topic })), a_in: a, b_in: b }) }
    catch (e) { setErr(e.message || 'Compare failed. Is the backend running?'); setRes(null) }
    setBusy(false)
  }
  const preset = (p) => { const a = { branch: p.a[0], topic: p.a[1] }, b = { branch: p.b[0], topic: p.b[1] }; setA(a); setB(b); run(a, b) }
  const pick = (a, side) => { const s = side === 'b' ? res.b_in : res.a_in; setPrefill?.({ branch: s.branch, topic: s.topic }); goto?.('mapper') }
  const th = meta?.thresholds
  const scoreOf = (arr, id) => arr?.find((x) => x.id === id)?.score
  const ca = BRANCH_COLORS[A.branch], cb = BRANCH_COLORS[B.branch]

  return (
    <div className="t-page">
      <div>
        <div className="h1">Cross-branch <span className="t-grad">Compare</span></div>
        <div className="muted">Do two topics from different branches lean on the same AI ideas?</div>
      </div>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
        {PRESETS.map((p) => <button key={p.l} className="chip" onClick={() => preset(p)}>{p.l}</button>)}
      </div>
      <div className="t-cmp-top">
        <Panel side="A" v={A} set={setA} topics={meta?.topics} color={ca} />
        <div className="col" style={{ justifyContent: 'center', gap: 10, alignItems: 'center' }}>
          <motion.button className="btn btn-ghost t-swap" whileTap={{ rotate: 180 }} onClick={() => { setA(B); setB(A) }} aria-label="Swap A and B" title="Swap">⇄</motion.button>
          <button className="btn btn-primary" onClick={() => run()} disabled={busy}>{busy ? 'Comparing…' : 'Compare'}</button>
        </div>
        <Panel side="B" v={B} set={setB} topics={meta?.topics} color={cb} />
      </div>
      {err && <div className="badge bad" role="alert">{err}</div>}
      {busy && <div className="skeleton" style={{ height: 220, borderRadius: 16 }} />}
      <AnimatePresence>
        {res && !busy && (
          <motion.div key={JSON.stringify(res.a_in) + JSON.stringify(res.b_in) + res.topic_similarity} className="col" style={{ gap: 16 }} initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }}>
            <div className="glass card t-cmp-viz">
              <Venn aLabel={`${res.a_in.branch}: ${res.a_in.topic}`} bLabel={`${res.b_in.branch}: ${res.b_in.topic}`}
                onlyA={res.only_a.length} shared={res.shared_applications.length} onlyB={res.only_b.length}
                ca={BRANCH_COLORS[res.a_in.branch]} cb={BRANCH_COLORS[res.b_in.branch]} />
              <div className="col" style={{ flex: 1, minWidth: 240, gap: 14, justifyContent: 'center' }}>
                <SimMeter value={res.topic_similarity} />
                <div>
                  <div className="label">Shared techniques</div>
                  <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                    {res.shared_techniques.length ? res.shared_techniques.map((t, i) => (
                      <motion.span key={t} className="chip" initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.5 + 0.05 * i }}>{t}</motion.span>
                    )) : <span className="muted">No common techniques found.</span>}
                  </div>
                </div>
              </div>
            </div>
            {!res.a.length && !res.b.length && <div className="muted t-empty">Neither topic matches any application above the no-match threshold.</div>}
            <div className="t-cols3">
              <AppList title={`Only ${res.a_in.topic}`} kind="a" items={res.only_a} th={th} onPick={(a) => pick(a, 'a')} />
              <AppList title="Shared applications" kind="shared" items={res.shared_applications.map((s) => ({ ...s, score: Math.min(scoreOf(res.a, s.id) ?? 1, scoreOf(res.b, s.id) ?? 1) }))} th={th} onPick={(a) => pick(a, 'a')} delay={0.3} />
              <AppList title={`Only ${res.b_in.topic}`} kind="b" items={res.only_b} th={th} onPick={(a) => pick(a, 'b')} />
            </div>
            {th && <div className="muted" style={{ fontSize: 12 }}>Bands: High ≥ {th.high} · Medium ≥ {th.medium} · Low ≥ {th.no_match} · below = no match. Click any application to open its topic in the Mapper.</div>}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
