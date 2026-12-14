import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { api } from '../api.js'
import { usePermissions } from '../lib/perm.js'
import { CountUp } from '../components/t-Gauge.jsx'
import { Curve, Strip, metricsAt, failReason } from '../components/t-EvalCharts.jsx'
import './t-tools.css'

const TILES = [['hit1', 'Hit@1', '#3ddc97', false], ['hit3', 'Hit@3', '#ffb020', false], ['correct_reject', 'Correct reject', '#ff5a1f', false], ['false_accept', 'False accept', '#ff7a45', true]]

export default function EvalLab() {
  const { can } = usePermissions()
  const [data, setData] = useState(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [T, setT] = useState(0.5)
  const [toast, setToast] = useState(null)

  const load = useCallback(async () => {
    setBusy(true); setErr('')
    try {
      const d = await (api.evalRun || api.eval)()
      setData(d); setT(d.threshold)
    } catch (e) { setErr(e.message || 'Backend not ready'); }
    setBusy(false)
  }, [])
  useEffect(() => { load() }, [load])

  const pq = data?.per_query || []
  const [min, max] = useMemo(() => {
    if (!pq.length) return [0, 1]
    const s = pq.map((q) => q.top_score)
    return [Math.floor((Math.min(...s) - 0.01) * 200) / 200, Math.ceil((Math.max(...s) + 0.01) * 200) / 200]
  }, [pq])
  const m = useMemo(() => metricsAt(pq, T), [pq, T])
  const fails = useMemo(() => pq.map((q) => ({ q, why: failReason(q, T) })).filter((x) => x.why), [pq, T])
  const nPos = pq.filter((q) => q.expected && q.expected.length).length

  const say = (ok, msg) => { setToast({ ok, msg }); setTimeout(() => setToast(null), 3200) }
  const save = async () => {
    try { const r = await api.saveThreshold(+T.toFixed(3)); setData((d) => ({ ...d, threshold: +T.toFixed(3), thresholds: r.thresholds || d.thresholds })); say(true, `Threshold ${T.toFixed(3)} saved`) }
    catch (e) { say(false, e.message || 'Save failed') }
  }

  return (
    <div className="t-page">
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 10 }}>
        <div>
          <div className="h1">Eval &amp; Threshold <span className="t-grad">Lab</span></div>
          <div className="muted">Drag the threshold and watch retrieval quality and no-match behaviour trade off, live.</div>
        </div>
        <button className="btn btn-ghost" onClick={load} disabled={busy}>{busy ? 'Running…' : 'Re-run eval'}</button>
      </div>

      {err && !data && (
        <div className="glass card col" style={{ gap: 8 }} role="alert">
          <div className="h2">Backend not ready</div>
          <div className="muted">{err}. Start the API server on port 8000 and retry.</div>
          <div><button className="btn btn-primary" onClick={load}>Retry</button></div>
        </div>
      )}

      {!data && !err && (
        <div className="t-tiles">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton" style={{ height: 100, borderRadius: 16 }} />)}<div className="skeleton" style={{ height: 240, gridColumn: '1/-1', borderRadius: 16 }} /></div>
      )}

      {data && (
        <>
          <div className="t-tiles">
            {TILES.map(([k, l, c, bad], i) => (
              <motion.div key={k} className="glass card t-tile" style={{ '--tc': c }} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08 }}>
                <div className="label">{l}</div>
                <div className="t-tile-n"><CountUp value={m[k] * 100} decimals={1} suffix="%" /></div>
                <div className="t-tile-bar"><div style={{ width: m[k] * 100 + '%', background: c }} /></div>
                <div className="muted" style={{ fontSize: 12 }}>{bad ? 'lower is better' : 'higher is better'}</div>
              </motion.div>
            ))}
          </div>

          <div className="glass card col" style={{ gap: 12 }}>
            <div className="row" style={{ gap: 14, alignItems: 'center', flexWrap: 'wrap' }}>
              <label className="label" htmlFor="t-th" style={{ margin: 0 }}>No-match threshold</label>
              <b className="t-thv">{T.toFixed(3)}</b>
              <span className="badge">saved {data.threshold?.toFixed?.(3)}</span>
              <span className="badge">balanced acc. {(m.bal * 100).toFixed(1)}%</span>
              <div style={{ flex: 1 }} />
              <button className="btn btn-ghost" onClick={() => setT(data.threshold)}>Reset</button>
              <button className="btn btn-primary" disabled={!can('threshold:set')} title={can('threshold:set') ? '' : 'Admin only'} onClick={save}>Save threshold</button>
            </div>
            <input id="t-th" type="range" className="t-range" min={min} max={max} step={0.005} value={T} onChange={(e) => setT(+e.target.value)} />
            <Curve pq={pq} min={min} max={max} T={T} saved={data.threshold} onChange={setT} />
          </div>

          <div className="glass card col" style={{ gap: 8 }}>
            <div className="h2">Score distribution</div>
            <div className="muted">Valid topics (green) should sit right of the line, no-match topics (orange) left. Highlighted dots are errors at this threshold.</div>
            <Strip pq={pq} min={min} max={max} T={T} onChange={setT} />
          </div>

          <div className="glass card">
            <div className="h2" style={{ marginBottom: 8 }}>Failed queries at {T.toFixed(3)} <span className="badge">{fails.length} of {pq.length}</span></div>
            {fails.length === 0 ? <div className="muted">No failures at this threshold 🎉 ({nPos} positive, {pq.length - nPos} negative queries).</div> : (
              <div className="col" style={{ gap: 6, maxHeight: 320, overflow: 'auto' }}>
                <AnimatePresence initial={false}>
                  {fails.map(({ q, why }) => (
                    <motion.div layout key={q.branch + q.topic} className="t-fail" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                      <span className="badge">{q.branch}</span><span style={{ flex: 1 }}><b>{q.topic}</b><small className="muted"> · {why}</small></span><code>{q.top_score}</code>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            )}
          </div>
        </>
      )}

      <AnimatePresence>
        {toast && <motion.div className={'t-toast glass ' + (toast.ok ? 'ok' : 'err')} role="status" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 30 }}>{toast.ok ? '✓ ' : '✕ '}{toast.msg}</motion.div>}
      </AnimatePresence>
    </div>
  )
}
