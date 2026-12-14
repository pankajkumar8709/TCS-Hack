import React, { useEffect, useMemo, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { api, BRANCH_COLORS } from '../api.js'
import { downloadCsv } from '../lib/export.js'
import Gauge, { CountUp } from '../components/t-Gauge.jsx'
import { HeatGrid, DetailPanel, LV } from '../components/t-Heat.jsx'
import { SAMPLES } from '../components/t-samples.js'
import './t-tools.css'

const BR = ['Mechanical', 'Civil', 'Electrical', 'Electronics', 'Chemical', 'Computer']

export default function XRay({ setPrefill, goto, setFocus }) {
  const [branch, setBranch] = useState('Mechanical')
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [res, setRes] = useState(null)
  const [sel, setSel] = useState(null)

  const scan = async () => {
    if (!text.trim()) { setErr('Paste some syllabus topics first, one per line.'); return }
    setBusy(true); setErr(''); setSel(null)
    try {
      const r = await api.syllabus({ branch, text })
      setRes(r)
      setFocus?.({ branch, topic: 'Syllabus scan', appIds: r.topics.filter((t) => t.level !== 'none').map((t) => t.app_id), noMatch: false, nonce: Date.now() })
    } catch (e) { setErr(e.message || 'Scan failed. Is the backend running?'); setRes(null) }
    setBusy(false)
  }

  const stats = useMemo(() => {
    if (!res) return null
    const T = res.topics, n = T.length || 1
    const strong = T.filter((t) => t.level === 'High').length
    const possible = T.filter((t) => t.level === 'Medium').length
    const weak = T.filter((t) => t.level === 'Low').length
    const none = T.filter((t) => t.level === 'none')
    const top = [...T].filter((t) => t.level !== 'none').sort((a, b) => b.score - a.score).slice(0, 5)
    return { strong, possible, weak, none, top, n, pct: ((strong + 0.5 * possible) / n) * 100 }
  }, [res])

  useEffect(() => () => setFocus?.(null), [])

  const openMapper = (t) => { setPrefill?.({ branch, topic: t.topic }); goto?.('mapper') }
  const toGap = (t) => { setPrefill?.({ branch, topic: t.topic }); goto?.('contribute') }
  const csv = () => downloadCsv(`syllabus-xray-${branch}.csv`, res.topics.map((t) => ({
    branch, topic: t.topic, level: t.level, score: t.score, top_application: t.app, app_id: t.app_id })))

  return (
    <div className="t-page">
      <div>
        <div className="h1">Syllabus <span className="t-grad">X-Ray</span></div>
        <div className="muted">Paste a syllabus and see how visible AI is across it, topic by topic.</div>
      </div>

      <div className="glass card t-input">
        <div className="row t-bar">
          <div className="col" style={{ minWidth: 180 }}>
            <label className="label" htmlFor="t-br">Branch</label>
            <select id="t-br" className="select" value={branch} onChange={(e) => setBranch(e.target.value)}>
              {BR.map((b) => <option key={b}>{b}</option>)}
            </select>
          </div>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
            {Object.keys(SAMPLES).map((b) => (
              <button key={b} className="btn btn-ghost" onClick={() => { setBranch(b); setText(SAMPLES[b]) }}
                style={{ borderColor: BRANCH_COLORS[b] + '88' }}>Load sample: {b}</button>
            ))}
          </div>
        </div>
        <div className={'t-scanwrap ' + (busy ? 'busy' : '')}>
          <textarea className="input t-ta" rows={10} value={text} onChange={(e) => setText(e.target.value)}
            placeholder={'One topic per line, e.g.\nThermodynamics\nEngineering Drawing\nVibration analysis'} aria-label="Syllabus topics" />
          {busy && <div className="t-scanline" aria-hidden />}
        </div>
        <div className="row" style={{ gap: 10, alignItems: 'center' }}>
          <button className="btn btn-primary" onClick={scan} disabled={busy}>{busy ? 'Scanning…' : 'Scan syllabus'}</button>
          {busy && <span className="spinner" />}
          <span className="muted">{text.split('\n').filter((l) => l.trim().length > 2).length} topics</span>
          {err && <span className="badge bad" role="alert">{err}</span>}
        </div>
      </div>

      {busy && !res && <div className="skeleton" style={{ height: 160, borderRadius: 16 }} />}

      <AnimatePresence>
        {res && stats && (
          <motion.div key={res.total + res.covered + branch + text.length} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="col" style={{ gap: 18 }}>
            <div className="glass card t-summary">
              <Gauge value={stats.pct} />
              <div className="col" style={{ gap: 10, flex: 1, minWidth: 240 }}>
                <div className="h2">AI Visibility Score</div>
                <div className="muted">(strong + ½ possible) ÷ total topics. {res.covered} of {res.total} topics link to at least one AI application.</div>
                <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                  <span className="badge good">● Strong <b><CountUp value={stats.strong} /></b></span>
                  <span className="badge warn">◐ Possible <b><CountUp value={stats.possible} /></b></span>
                  <span className="badge">◔ Weak <b><CountUp value={stats.weak} /></b></span>
                  <span className="badge bad">○ No match <b><CountUp value={stats.none.length} /></b></span>
                </div>
                <div><button className="btn btn-ghost" onClick={csv}>Download CSV</button></div>
              </div>
            </div>

            <div className="t-split">
              <div className="glass card">
                <div className="h2" style={{ marginBottom: 12 }}>Heatmap</div>
                <HeatGrid topics={res.topics} sel={sel} onSel={setSel} />
                <div className="row t-legend">
                  {Object.entries(LV).map(([k, m]) => <span key={k} className={`t-lg ${m.cls}`}>{m.icon} {m.label}</span>)}
                </div>
              </div>
              <DetailPanel t={sel != null ? res.topics[sel] : null} branch={branch} onMapper={openMapper} onGap={toGap} />
            </div>

            <div className="t-split2">
              <div className="glass card">
                <div className="h2" style={{ marginBottom: 10 }}>Most AI-connected topics</div>
                {stats.top.length === 0 ? <div className="muted">None found.</div> : stats.top.map((t, i) => (
                  <motion.button key={t.topic} className="t-li" initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.08 * i }} onClick={() => openMapper(t)}>
                    <span className="t-rank">{i + 1}</span><span style={{ flex: 1, textAlign: 'left' }}>{t.topic}<small className="muted"> → {t.app}</small></span>
                    <b>{t.score.toFixed(2)}</b>
                  </motion.button>
                ))}
              </div>
              <div className="glass card">
                <div className="h2" style={{ marginBottom: 10 }}>No match <span className="muted" style={{ fontSize: 13 }}>(gaps)</span></div>
                {stats.none.length === 0 ? <div className="muted">Every topic has a link. 🎉</div> : stats.none.map((t) => (
                  <div key={t.topic} className="t-li t-li-static">
                    <span className="t-rank no">○</span><span style={{ flex: 1 }}>{t.topic}</span>
                    <button className="btn btn-ghost" onClick={() => toGap(t)}>Contribute</button>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {!res && !busy && !err && <div className="muted t-empty">No scan yet. Load a sample syllabus and press <b>Scan syllabus</b>.</div>}
    </div>
  )
}
