import React, { useCallback, useEffect, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { api, BRANCH_COLORS } from '../api.js'
import { usePermissions } from '../lib/perm.js'
import { BRANCHES } from './c-AddForm.jsx'

const LEVELS = ['Beginner', 'Intermediate', 'Advanced']
const FIELDS = [['name', 'Application name'], ['description', 'Description', 3], ['what_it_does', 'What it does'], ['data_used', 'Data used'], ['technique', 'Technique'], ['example_use', 'Example use']]

function EditModal({ rec, onClose, onSaved }) {
  const [f, setF] = useState({ ...rec, branches: [...(rec.branches || [])] })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const reduce = useReducedMotion()
  const set = (k, v) => setF((s) => ({ ...s, [k]: v }))
  const tog = (b) => set('branches', f.branches.includes(b) ? f.branches.filter((x) => x !== b) : [...f.branches, b])
  useEffect(() => { const k = (e) => e.key === 'Escape' && onClose(); document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k) }, [onClose])
  async function save() {
    if (f.name.trim().length < 3 || !f.branches.length || f.description.trim().length < 15 || f.what_it_does.trim().length < 8) { setErr('Name, branch, description (15+ chars) and what it does (8+ chars) are required.'); return }
    setBusy(true); setErr('')
    try {
      await api.updateApp(rec.id, { name: f.name, branches: f.branches, description: f.description, what_it_does: f.what_it_does, data_used: f.data_used, technique: f.technique, example_use: f.example_use, difficulty: f.difficulty })
      onSaved()
    } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }
  return (
    <motion.div className="a-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.div className="glass a-modal c-edit" role="dialog" aria-modal="true" aria-label={'Edit ' + rec.name}
        initial={reduce ? false : { opacity: 0, y: 24, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduce ? 0 : 0.24 }}>
        <button className="a-x" onClick={onClose} aria-label="Close">x</button>
        <h2 className="h2">Edit {rec.id}</h2>
        <div className="c-edit-body">
          {FIELDS.map(([k, l, rows]) => (
            <div className="c-field" key={k}><label className="label" htmlFor={'ed-' + k}>{l}</label>
              {rows ? <textarea id={'ed-' + k} className="input" rows={rows} value={f[k] || ''} onChange={(e) => set(k, e.target.value)} />
                : <input id={'ed-' + k} className="input" value={f[k] || ''} onChange={(e) => set(k, e.target.value)} />}</div>
          ))}
          <div className="c-field"><label className="label">Branches</label>
            <div className="c-chips">{BRANCHES.map((b) => <button type="button" key={b} className={'chip c-chip' + (f.branches.includes(b) ? ' on' : '')} style={{ '--cc': BRANCH_COLORS[b] }} aria-pressed={f.branches.includes(b)} onClick={() => tog(b)}>{b}</button>)}</div></div>
          <div className="c-field"><label className="label">Difficulty</label>
            <div className="c-seg">{LEVELS.map((l) => <button type="button" key={l} className={f.difficulty === l ? 'on' : ''} onClick={() => set('difficulty', l)}><span>{l}</span></button>)}</div></div>
        </div>
        {err && <div className="c-msg c-msg-lg" role="alert">{err}</div>}
        <div className="row c-actions"><button className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={busy} onClick={save}>{busy ? 'Saving.' : 'Save changes'}</button></div>
      </motion.div>
    </motion.div>
  )
}

export default function MyContributions() {
  const { user, can } = usePermissions()
  const [items, setItems] = useState(null)
  const [edit, setEdit] = useState(null)
  const [confirm, setConfirm] = useState(null)
  const [msg, setMsg] = useState(null)

  const load = useCallback(async () => {
    try { setItems(await api.listApps()) } catch (e) { setMsg({ bad: true, t: e.message }) }
  }, [])
  useEffect(() => { load(); window.addEventListener('apps:changed', load); return () => window.removeEventListener('apps:changed', load) }, [load])

  const all = can('applications:update_any')
  const mine = (items || []).filter((a) => a.user_added && (all || a.added_by_id === user?.id))

  async function del(a) {
    setConfirm(null)
    try { await api.deleteApp(a.id); setMsg({ t: `Deleted ${a.id}` }); window.dispatchEvent(new CustomEvent('apps:changed')) } catch (e) { setMsg({ bad: true, t: e.message }) }
  }

  return (
    <div className="c-form">
      <div className="card glass">
        <h3 className="c-h3">{all ? 'All user-added applications' : 'My contributions'}</h3>
        <div className="muted c-small">Built-in records are read-only. {all ? 'As an admin you can edit or delete any user-added record.' : 'You can edit or delete the records you added.'}</div>
      </div>
      {msg && <div className={'c-msg c-msg-lg'} style={msg.bad ? undefined : { color: 'var(--good)', borderColor: 'rgba(47,224,160,.4)', background: 'rgba(47,224,160,.08)' }} role="status">{msg.t}</div>}
      {items && !mine.length && <div className="card glass muted">Nothing here yet. Add an application and it will appear in this list.</div>}
      <AnimatePresence initial={false}>
        {mine.map((a) => (
          <motion.div key={a.id} layout className="card glass row" style={{ justifyContent: 'space-between' }} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: -20 }}>
            <div style={{ flex: 1, minWidth: 220 }}>
              <b>{a.name}</b> <span className="badge">{a.id}</span> <span className="badge">{a.difficulty}</span>
              <div className="muted c-small">{(a.branches || []).join(', ')}{all && a.added_by ? ` - added by ${a.added_by}` : ''}</div>
            </div>
            {confirm === a.id
              ? <div className="row"><span className="muted c-small">Delete {a.id}?</span><button className="btn btn-primary" onClick={() => del(a)}>Yes, delete</button><button className="btn btn-ghost" onClick={() => setConfirm(null)}>Cancel</button></div>
              : <div className="row"><button className="btn btn-ghost" onClick={() => setEdit(a)}>Edit</button><button className="btn btn-ghost" onClick={() => setConfirm(a.id)}>Delete</button></div>}
          </motion.div>
        ))}
      </AnimatePresence>
      <AnimatePresence>
        {edit && <EditModal rec={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); setMsg({ t: 'Changes saved' }); window.dispatchEvent(new CustomEvent('apps:changed')) }} />}
      </AnimatePresence>
    </div>
  )
}
