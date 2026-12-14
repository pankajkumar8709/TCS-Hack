import React, { useCallback, useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { api, BRANCH_COLORS } from '../api.js'
import { usePermissions } from '../lib/perm.js'

function ago(ts) {
  if (!ts) return ''
  const s = Math.max(0, Date.now() / 1000 - (ts > 1e12 ? ts / 1000 : ts))
  if (s < 60) return 'just now'
  if (s < 3600) return Math.floor(s / 60) + ' min ago'
  if (s < 86400) return Math.floor(s / 3600) + ' h ago'
  return Math.floor(s / 86400) + ' d ago'
}

export default function Gaps({ added, onDraft, active }) {
  const { can } = usePermissions()
  const [items, setItems] = useState(null)
  const [err, setErr] = useState('')
  const [busyKey, setBusyKey] = useState(null)
  const [confirm, setConfirm] = useState(false)

  const load = useCallback(async () => {
    try { const d = await api.gaps(); setItems(Array.isArray(d) ? d : []); setErr('') } catch (e) { setErr(e.message); setItems((x) => x || []) }
  }, [])
  useEffect(() => {
    if (!active) return
    load()
    const t = setInterval(load, 15000)
    return () => clearInterval(t)
  }, [active, load])

  const open = (items || []).filter((g) => !g.resolved)
  const done = (items || []).filter((g) => g.resolved)

  async function draft(g) {
    const k = g.branch + g.topic
    setBusyKey(k); setErr('')
    try { const r = await api.gapDraft({ branch: g.branch, topic: g.topic }); onDraft(r.draft, g) } catch (e) { setErr(e.message) } finally { setBusyKey(null) }
  }
  async function clear() { setConfirm(false); try { await api.clearGaps(); load() } catch (e) { setErr(e.message) } }

  const Row = ({ g, i }) => {
    const k = g.branch + g.topic
    return (
      <motion.div key={(g.resolved?'d':'o')+k} layout className={'card c-gap' + (g.resolved ? ' c-gap-done' : '')} initial={{ opacity: 0, x: -14 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} transition={{ delay: Math.min(i, 8) * 0.04 }}>
        <span className="c-dot" style={{ background: BRANCH_COLORS[g.branch] || 'var(--accent)' }} />
        <div className="c-gap-main">
          <div className="c-gap-t">{g.topic}</div>
          <div className="muted c-small">{g.branch} · searched {g.count || 1}× · best match {g.best_score != null ? Number(g.best_score).toFixed(2) : 'n/a'} · {ago(g.ts)}</div>
        </div>
        {g.resolved ? <span className="badge good">Resolved</span>
          : <button className="btn btn-ghost" disabled={busyKey === k} onClick={() => draft(g)}>{busyKey === k ? <><span className="spinner" /> Drafting…</> : 'Draft an application for this gap'}</button>}
      </motion.div>
    )
  }

  return (
    <div className="c-gaps">
      <div className="card glass c-explain">
        <h3 className="c-h3">The Honest Gap Loop</h3>
        <p className="muted">When a search finds nothing relevant, the system says so instead of inventing an answer, and logs the search here. Add a real application that covers a gap and it flips to resolved.</p>
        <div className="c-stats">
          <div><b>{open.length}</b><span>open</span></div>
          <div><b>{done.length}</b><span>resolved</span></div>
          <div className="c-grow"><b>+{added}</b><span>added this session</span></div>
        </div>
      </div>
      {err && <div className="c-msg c-msg-lg">{err}</div>}
      {items === null && <div className="skeleton c-skel" />}
      {items && !items.length && !err && (
        <div className="c-empty card"><div className="c-empty-ic">🌌</div><b>No gaps yet</b><p className="muted">Every search so far found a match. Unmatched searches will show up here.</p></div>
      )}
      <AnimatePresence initial={false}>{open.map((g, i) => Row({ g, i }))}</AnimatePresence>
      {done.length > 0 && <div className="label c-sub">Resolved</div>}
      <AnimatePresence initial={false}>{done.map((g, i) => Row({ g, i }))}</AnimatePresence>
      {items?.length > 0 && (
        <div className="row c-actions">
          {confirm ? <><span className="muted">Clear the whole log?</span><button className="btn btn-primary" onClick={clear}>Yes, clear</button><button className="btn btn-ghost" onClick={() => setConfirm(false)}>Cancel</button></>
            : <button className="btn btn-ghost" disabled={!can('gaps:clear')} title={can('gaps:clear') ? '' : 'Admin only'} onClick={() => setConfirm(true)}>Clear log</button>}
        </div>
      )}
    </div>
  )
}
