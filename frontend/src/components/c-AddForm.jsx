import React, { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { api, BRANCH_COLORS } from '../api.js'
import Confetti from './c-Confetti.jsx'

export const BRANCHES = Object.keys(BRANCH_COLORS)
export const EMPTY = { name: '', branches: [], description: '', what_it_does: '', data_used: '', technique: '', example_use: '', difficulty: 'Intermediate' }
const LEVELS = ['Beginner', 'Intermediate', 'Advanced']
const isNS = (v) => typeof v === 'string' && /not stated/i.test(v)

function validate(f) {
  const e = {}
  if (f.name.trim().length < 3) e.name = 'Give the application a name (3+ characters).'
  if (!f.branches.length) e.branches = 'Pick at least one branch.'
  if (f.description.trim().length < 15) e.description = 'Describe it in at least a sentence.'
  if (f.what_it_does.trim().length < 8) e.what_it_does = 'Say what it does in one line.'
  return e
}

export default function AddForm({ locked, form, setForm, banner, setBanner, flagged, setFlagged, onAdded, setNewAppId, setPrefill, goto }) {
  const [paste, setPaste] = useState('')
  const [drafting, setDrafting] = useState(false)
  const [draftErr, setDraftErr] = useState('')
  const [errs, setErrs] = useState({})
  const [busy, setBusy] = useState(false)
  const [subErr, setSubErr] = useState('')
  const [dup, setDup] = useState(null)
  const [done, setDone] = useState(null)

  const set = (k, v) => { setForm((f) => ({ ...f, [k]: v })); setErrs((e) => ({ ...e, [k]: undefined })); if (flagged[k]) setFlagged((x) => ({ ...x, [k]: false })) }
  const toggleBranch = (b) => set('branches', form.branches.includes(b) ? form.branches.filter((x) => x !== b) : [...form.branches, b])

  async function draft() {
    setDraftErr(''); setDrafting(true)
    try {
      const { draft: d } = await api.draftApp(paste)
      setForm({ ...EMPTY, ...d, branches: d.branches || [], example_use: '' })
      const fl = {}
      Object.entries(d).forEach(([k, v]) => { if (isNS(v)) fl[k] = true })
      setFlagged(fl); setBanner('ai'); setErrs({}); setDup(null)
    } catch (e) { setDraftErr(e.message) } finally { setDrafting(false) }
  }

  async function submit(force = false) {
    const e = validate(form); setErrs(e); setSubErr('')
    if (Object.keys(e).length) return
    setBusy(true)
    try {
      const body = { ...form, force }
      ;['data_used', 'technique'].forEach((k) => { if (isNS(body[k])) body[k] = '' })
      const r = await api.addApp(body)
      if (r.added === false && r.duplicate_of) { setDup(r); return }
      setDup(null); setDone(r); onAdded?.(r)
      if (r.id) setNewAppId(r.id)
    } catch (err) { setSubErr(err.message) } finally { setBusy(false) }
  }

  function reset() { setDone(null); setForm(EMPTY); setBanner(null); setFlagged({}); setPaste('') }

  if (done) {
    return (
      <motion.div className="c-success card glass" initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }}>
        <Confetti run />
        <motion.div className="c-check" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 14, delay: 0.1 }}>✓</motion.div>
        <h2 className="h2">Added to the universe</h2>
        <p>New record <span className="badge good">{done.id}</span> · dataset now holds <b>{done.total}</b> applications.</p>
        {done.resolved_gaps > 0 && <p className="c-resolved">★ This closed {done.resolved_gaps} open gap{done.resolved_gaps > 1 ? 's' : ''} in the Honest Gap Loop.</p>}
        <div className="row c-actions">
          <button className="btn btn-primary" onClick={() => { setPrefill({ branch: form.branches[0], topic: form.name }); goto('mapper') }}>Try a search now →</button>
          <button className="btn btn-ghost" onClick={reset}>Add another</button>
        </div>
      </motion.div>
    )
  }

  const F = ({ k, label, rows, ph }) => (
    <div key={k} className={'c-field' + (flagged[k] ? ' c-flag' : '') + (errs[k] ? ' c-err' : '')}>
      <label className="label">{label}{flagged[k] && <span className="c-ns">not stated – please fill in</span>}</label>
      {rows ? <textarea className="input" rows={rows} value={form[k]} placeholder={ph} onChange={(e) => set(k, e.target.value)} />
        : <input className="input" value={form[k]} placeholder={ph} onChange={(e) => set(k, e.target.value)} />}
      {errs[k] && <div className="c-msg">{errs[k]}</div>}
    </div>
  )

  return (
    <div className="c-form">
      <div className="card glass c-paste">
        <div className="c-paste-head"><span className="c-spark">✦</span><div><h3 className="c-h3">Paste text → AI draft</h3><div className="muted">Paste a paragraph from a paper, article or notes. The AI fills the form using only what you pasted.</div></div></div>
        <textarea className="input" rows={4} value={paste} onChange={(e) => setPaste(e.target.value)} placeholder="e.g. Researchers use vibration sensors and an autoencoder to detect early bearing faults in wind turbines…" />
        <div className="row c-actions">
          <button className="btn btn-primary" disabled={drafting || paste.trim().length < 30} onClick={draft}>{drafting ? <><span className="spinner" /> Drafting…</> : 'Draft with AI'}</button>
          {paste.trim().length < 30 && <span className="muted c-small">30+ characters needed</span>}
          {draftErr && <span className="c-msg">{draftErr}</span>}
        </div>
      </div>

      <AnimatePresence>
        {banner && (
          <motion.div key="b" className={'c-banner ' + (banner === 'gap' ? 'c-banner-gap' : '')} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
            <b>{banner === 'gap' ? 'UNVERIFIED DRAFT – review before adding' : 'AI DRAFT – review before saving'}</b>
            <span>{banner === 'gap' ? 'Generated from a search that found no match. Check every field against a real source.' : 'Amber fields were not stated in your text. Edit them yourself.'}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {locked ? (
        <div className="card glass a-lock" role="status">
          <div className="a-lock-t"><strong>Contributor access required</strong>
            <p className="muted">Contributor access required — ask an admin to upgrade your role. You can still use the AI draft box above to prepare a record.</p></div>
        </div>
      ) : <>
      <div className="card glass c-fields">
        {F({ k: 'name', label: 'Application name',  ph: 'e.g. Predictive maintenance for wind turbine bearings' })}
        <div className={'c-field' + (errs.branches ? ' c-err' : '')}>
          <label className="label">Branches</label>
          <div className="c-chips">
            {BRANCHES.map((b) => {
              const on = form.branches.includes(b)
              return <button type="button" key={b} className={'chip c-chip' + (on ? ' on' : '')} style={{ '--cc': BRANCH_COLORS[b] }} onClick={() => toggleBranch(b)} aria-pressed={on}>{b}</button>
            })}
          </div>
          {errs.branches && <div className="c-msg">{errs.branches}</div>}
        </div>
        {F({ k: 'description', label: 'Description',  rows: 3, ph: '1–2 sentences on what this is.' })}
        {F({ k: 'what_it_does', label: 'What it does',  ph: 'One sentence outcome.' })}
        <div className="c-two">
          {F({ k: 'data_used', label: 'Data used',  ph: 'e.g. vibration time series' })}
          {F({ k: 'technique', label: 'Technique',  ph: 'e.g. autoencoder anomaly detection' })}
        </div>
        {F({ k: 'example_use', label: 'Example use (optional)',  ph: 'A concrete scenario' })}
        <div className="c-field">
          <label className="label">Difficulty</label>
          <div className="c-seg">
            {LEVELS.map((l) => (
              <button type="button" key={l} className={form.difficulty === l ? 'on' : ''} onClick={() => set('difficulty', l)}>
                {form.difficulty === l && <motion.span layoutId="c-diff" className="c-seg-bg" />}<span>{l}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <AnimatePresence>
        {dup && (
          <motion.div className="card c-dup" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <b>⚠ Possible duplicate</b>
            <p>“{dup.duplicate_of.name}” <span className="badge warn">{dup.duplicate_of.id}</span> is <b>{Math.round(dup.duplicate_of.similarity * 100)}%</b> similar. {dup.message}</p>
            <div className="row c-actions"><button className="btn btn-ghost" onClick={() => setDup(null)}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={() => submit(true)}>Add anyway</button></div>
          </motion.div>
        )}
      </AnimatePresence>
      {subErr && <div className="c-msg c-msg-lg">{subErr}</div>}
      {Object.keys(errs).some((k) => errs[k]) && <div className="c-msg c-msg-lg">Please fix the highlighted fields.</div>}
      <div className="row c-actions">
        <button className="btn btn-primary" disabled={busy} onClick={() => submit(false)}>{busy ? <><span className="spinner" /> Saving…</> : 'Add to dataset'}</button>
        <button className="btn btn-ghost" onClick={reset}>Clear form</button>
      </div>
      </>}
    </div>
  )
}
