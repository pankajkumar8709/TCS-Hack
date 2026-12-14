import React, { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { api } from '../api.js'
import SearchForm from '../components/m-SearchForm.jsx'
import ResultCard from '../components/m-ResultCard.jsx'
import NoMatch from '../components/m-NoMatch.jsx'
import { BRANCH_COLORS } from '../api.js'
import './m-mapper.css'

const WORDS = ['Syllabus', 'to', 'Solutions']

export default function Mapper({ setFocus, prefill, setPrefill, goto }) {
  const [form, setForm] = useState({ branch: 'Mechanical', topic: '', details: '', level: 'Intermediate', weeks: 4, explain: true })
  const [data, setData] = useState(null)
  const [query, setQuery] = useState(null)
  const [loading, setLoading] = useState(false)
  const [stage, setStage] = useState(0)
  const [error, setError] = useState('')
  const reqId = useRef(0)
  const searched = useRef(false)
  const nApps = useRef(null)

  const run = async (f) => {
    const id = ++reqId.current
    searched.current = true
    setLoading(true); setError(''); setStage(0); setData(null)
    const timers = [setTimeout(() => setStage(1), 700), setTimeout(() => setStage(2), 1800)]
    try {
      if (nApps.current == null) api.meta().then((m) => { nApps.current = m.apps }).catch(() => {})
      const body = { branch: f.branch, topic: f.topic.trim(), details: f.details, level: f.level, weeks: f.weeks, explain: f.explain }
      const d = await api.search(body)
      if (id !== reqId.current) return
      setQuery(body); setData(d)
      setFocus?.({ branch: f.branch, topic: f.topic, appIds: (d.results || []).map((r) => r.id), noMatch: !!d.no_match, nonce: Date.now() })
    } catch (e) {
      if (id === reqId.current) setError(e.message || 'Backend unreachable')
    } finally {
      timers.forEach(clearTimeout)
      if (id === reqId.current) setLoading(false)
    }
  }

  // prefill from other pages: fill, run once, clear
  useEffect(() => {
    if (!prefill) return
    const f = { ...form, branch: prefill.branch || form.branch, topic: prefill.topic || '' }
    setForm(f); setPrefill?.(null)
    if (f.topic) run(f)
    // eslint-disable-next-line
  }, [prefill])

  // re-run when level/weeks change after a search
  const first = useRef(true)
  useEffect(() => {
    if (first.current) { first.current = false; return }
    if (searched.current && form.topic.trim()) run(form)
    // eslint-disable-next-line
  }, [form.level, form.weeks])

  const stages = [`Embedding your topic…`, `Searching ${nApps.current ?? ''} applications…`.replace('  ', ' '), 'Writing explanations…']
  const results = data?.results || []

  return (
    <div className="m-page">
      <section className="m-hero">
        <h1 className="m-title" aria-label="Syllabus to Solutions">
          {WORDS.map((w, i) => (
            <motion.span key={w} className={i === 1 ? 'm-to' : 'm-word'} initial={{ opacity: 0, y: 30, filter: 'blur(10px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} transition={{ delay: 0.12 * i, duration: 0.7 }}>{w}</motion.span>
          ))}
        </h1>
        <motion.p className="m-tag" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6 }}>
          Pick a topic from your syllabus. See the real AI systems behind it, and the project you could build this month.
        </motion.p>
      </section>

      <SearchForm form={form} setForm={setForm} onSubmit={(f) => run(f)} loading={loading} />

      <div className="m-out" aria-live="polite">
        {loading && (
          <div>
            <div className="m-stage glass"><span className="spinner" />
              <AnimatePresence mode="wait"><motion.span key={stage} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>{stages[stage]}</motion.span></AnimatePresence>
            </div>
            {[0, 1, 2].map((i) => (
              <div key={i} className="glass card m-skel" style={{ opacity: 1 - i * 0.25 }}>
                <div className="skeleton" style={{ height: 24, width: '45%' }} />
                <div className="skeleton" style={{ height: 14, width: '90%', marginTop: 14 }} />
                <div className="skeleton" style={{ height: 14, width: '75%', marginTop: 8 }} />
                <div className="skeleton" style={{ height: 70, marginTop: 14 }} />
              </div>
            ))}
          </div>
        )}

        {!loading && error && (
          <motion.div className="glass card m-error" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <h3>Can't reach the backend</h3>
            <p className="muted">{error}. Check that the server is running on http://localhost:8000.</p>
            <button className="btn btn-primary" onClick={() => run(form)}>Retry</button>
          </motion.div>
        )}

        {!loading && !error && data?.no_match && <NoMatch data={data} goto={goto} />}

        {!loading && !error && data && !data.no_match && (
          <>
            <motion.div className="m-meta" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <span>{results.length} applications for <b>{query?.topic}</b> <span className="muted">({query?.branch}, {query?.level}, {query?.weeks}w)</span></span>
              <span className="badge">{data.elapsed_s != null ? `${Number(data.elapsed_s).toFixed(2)}s` : ''} · {data.backend}</span>
            </motion.div>
            {results.map((r, i) => <ResultCard key={r.id + data.query?.topic + i} r={r} rank={i} query={query} />)}
            {data.also_related?.length > 0 && (
              <div className="glass card m-also"><span className="label">Also related</span>
                {data.also_related.map((a) => <span key={a.id} className="chip">{a.name} <small className="muted">{Number(a.score).toFixed(2)}</small></span>)}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
