import React, { useState } from 'react'
import { AnimatePresence } from 'framer-motion'
import { api } from '../api.js'
import { exportBlueprintMd } from '../lib/export.js'
import Roadmap from './m-Roadmap.jsx'

export default function ProjectCard({ project, result, query, idx }) {
  const [rm, setRm] = useState(null)
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const toggle = async () => {
    if (rm) return setOpen(!open)
    setBusy(true); setErr('')
    try {
      const d = await api.roadmap({ app_id: result.id, project_title: project.title, what_to_build: project.what_to_build, level: query.level, weeks: query.weeks })
      setRm(d); setOpen(true)
    } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }
  const tools = (Array.isArray(project.tools) ? project.tools : String(project.tools || '').split(',')).map((t) => String(t).trim()).filter(Boolean)
  return (
    <div className="m-project">
      <div className="m-proj-head"><span className="m-proj-n">P{idx + 1}</span><b>{project.title}</b>
        {project.days != null && <span className="badge">{project.days} days</span>}</div>
      <p>{project.what_to_build}</p>
      <div className="m-kv"><span className="label">Dataset</span> {project.dataset}</div>
      <div className="m-chips">{tools.map((t) => <span className="chip" key={t}>{t}</span>)}</div>
      <div className="m-proj-actions">
        <button className="btn btn-ghost" onClick={toggle} disabled={busy}>{busy ? <><span className="spinner" /> Planning…</> : open ? 'Hide roadmap' : '🗺 Roadmap'}</button>
        {rm && <button className="btn btn-primary" onClick={() => exportBlueprintMd({ query, result, project, roadmap: rm })}>Export blueprint (.md)</button>}
      </div>
      {err && <div className="badge bad">{err}</div>}
      <AnimatePresence>{open && rm && <Roadmap data={rm} />}</AnimatePresence>
    </div>
  )
}
