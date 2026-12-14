import React, { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { api, BRANCH_COLORS } from '../api.js'

export const PRESETS = [
  ['Mechanical', 'Vibration analysis'],
  ['Civil', 'how electric grids detect short circuits'],
  ['Chemical', 'Process control and Instrumentation'],
  ['Electronics', 'Radar and Antenna Systems'],
  ['Computer', 'Natural Language Processing'],
  ['Civil', 'Chain and compass surveying', true],
]
const LEVELS = ['Beginner', 'Intermediate', 'Advanced']
const FALLBACK = Object.keys(BRANCH_COLORS)

export default function SearchForm({ form, setForm, onSubmit, loading }) {
  const [meta, setMeta] = useState(null)
  useEffect(() => { api.meta().then(setMeta).catch(() => {}) }, [])
  const branches = meta?.branches?.length ? meta.branches : FALLBACK
  const raw = meta?.topics?.[form.branch] || []
  const topics = raw.map((t) => (typeof t === 'string' ? t : t?.name || t?.topic)).filter(Boolean)
  const set = (k, v) => setForm({ ...form, [k]: v })
  const submit = (e) => { e.preventDefault(); if (form.topic.trim()) onSubmit(form) }
  const color = BRANCH_COLORS[form.branch] || '#88aaff'
  return (
    <motion.form className="glass card m-form" onSubmit={submit} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}>
      <div className="m-form-row">
        <div className="col m-branch">
          <label className="label">Branch</label>
          <div className="m-select-wrap">
            <i className="m-dot" style={{ background: color, boxShadow: `0 0 10px ${color}` }} />
            <select className="select" value={form.branch} onChange={(e) => set('branch', e.target.value)}>
              {branches.map((b) => <option key={b} value={b}>{b}</option>)}
            </select>
          </div>
        </div>
        <div className="col m-topic">
          <label className="label">Syllabus topic</label>
          <input className="input" list="m-topics" value={form.topic} placeholder="e.g. Vibration analysis" onChange={(e) => set('topic', e.target.value)} />
          <datalist id="m-topics">{topics.map((t) => <option key={t} value={t} />)}</datalist>
        </div>
        <button className="btn btn-primary m-go" disabled={loading || !form.topic.trim()}>{loading ? 'Mapping…' : 'Map it ✦'}</button>
      </div>
      <input className="input" value={form.details} placeholder="Optional details (unit, sub-topics, what you're curious about)" onChange={(e) => set('details', e.target.value)} />
      <div className="m-form-row m-opts">
        <div className="col">
          <label className="label">Level</label>
          <div className="m-seg">
            {LEVELS.map((l) => (
              <button type="button" key={l} className={form.level === l ? 'on' : ''} onClick={() => set('level', l)}>
                {form.level === l && <motion.span layoutId="m-seg" className="m-seg-bg" />}<span>{l}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="col m-weeks">
          <label className="label">Project time: <b>{form.weeks}</b> week{form.weeks > 1 ? 's' : ''}</label>
          <input type="range" min="1" max="8" value={form.weeks} onChange={(e) => set('weeks', +e.target.value)} />
        </div>
        <label className="m-toggle">
          <input type="checkbox" checked={!form.explain} onChange={(e) => set('explain', !e.target.checked)} />
          <i /><span>Fast mode <small>(skip LLM)</small></span>
        </label>
      </div>
      <div className="m-presets">
        <span className="muted">Try:</span>
        {PRESETS.map(([b, t, demo]) => (
          <button type="button" key={t} className={'chip m-preset' + (demo ? ' demo' : '')}
            onClick={() => { const f = { ...form, branch: b, topic: t }; setForm(f); onSubmit(f) }}>
            <i className="m-dot" style={{ background: BRANCH_COLORS[b] }} />{t}{demo && <em>no-match demo</em>}
          </button>
        ))}
      </div>
    </motion.form>
  )
}
