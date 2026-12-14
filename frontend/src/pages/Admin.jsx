import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { api } from '../api.js'
import { usePermissions } from '../lib/perm.js'
import './a-admin.css'

const ROLES = ['guest', 'student', 'contributor', 'admin']
const ASSIGN = ['student', 'contributor', 'admin']
const tone = (a) => /denied|failed|delete/.test(a) ? 'bad' : /create|signup|login$|update|role|threshold|clear/.test(a) ? 'warn' : 'good'

function Toasts({ items }) {
  return <div className="ad-toasts" aria-live="polite">{items.map((t) => <div key={t.id} className={'ad-toast ' + (t.bad ? 'bad' : 'ok')}>{t.text}</div>)}</div>
}

export default function Admin({ goto }) {
  const { user, can, loading } = usePermissions()
  const reduce = useReducedMotion()
  const [users, setUsers] = useState(null)
  const [roles, setRoles] = useState(null)
  const [log, setLog] = useState(null)
  const [filter, setFilter] = useState('')
  const [toasts, setToasts] = useState([])
  const [confirm, setConfirm] = useState(null)
  const seq = useRef(0)
  const allowed = can('users:manage')

  const toast = useCallback((text, bad) => {
    const id = ++seq.current
    setToasts((t) => [...t, { id, text, bad }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200)
  }, [])

  const loadUsers = useCallback(() => api.adminUsers().then(setUsers).catch((e) => toast(e.message, true)), [toast])
  const loadLog = useCallback(() => api.audit(100).then(setLog).catch(() => {}), [])

  useEffect(() => { if (!allowed) return; loadUsers(); api.roles().then((r) => setRoles(r.roles)).catch(() => {}); loadLog() }, [allowed, loadUsers, loadLog])
  useEffect(() => { if (!allowed) return; const t = setInterval(loadLog, 15000); return () => clearInterval(t) }, [allowed, loadLog])

  async function setRole(u, role) {
    const prev = users
    setUsers((l) => l.map((x) => x.id === u.id ? { ...x, role } : x))
    try { await api.adminSetRole(u.id, role); toast(`${u.name} is now ${role}`); loadLog() } catch (e) { setUsers(prev); toast(e.message, true) }
  }
  async function del(u) {
    setConfirm(null)
    const prev = users
    setUsers((l) => l.filter((x) => x.id !== u.id))
    try { await api.adminDeleteUser(u.id); toast(`Deleted ${u.email}`); loadLog() } catch (e) { setUsers(prev); toast(e.message, true) }
  }

  const perms = useMemo(() => roles ? [...new Set(ROLES.flatMap((r) => roles[r] || []))] : [], [roles])
  const rows = useMemo(() => (log || []).filter((r) => !filter.trim() || `${r.action} ${r.target} ${r.user_name}`.toLowerCase().includes(filter.trim().toLowerCase())), [log, filter])

  if (loading) return <div className="ad-page"><div className="card glass muted">Checking access.</div></div>
  if (!allowed) {
    return <div className="ad-page"><div className="card glass ad-deny" role="alert"><h2 className="h2">Not authorised</h2>
      <p className="muted">The admin console needs the users:manage permission.</p><button className="btn btn-ghost" onClick={() => goto?.('mapper')}>Back to Mapper</button></div></div>
  }
  const M = reduce ? {} : { initial: { opacity: 0, y: 14 }, animate: { opacity: 1, y: 0 } }
  return (
    <div className="ad-page">
      <div className="page-head"><h1 className="h1">Admin <span className="t-grad">Console</span></h1><p className="muted" style={{ margin: 0 }}>Manage users, review the permission matrix and watch the audit trail.</p></div>

      <motion.section className="card glass" {...M}>
        <h2 className="h2">Users</h2>
        {!users ? <div className="muted">Loading.</div> : (
          <div className="ad-scroll"><table className="ad-table">
            <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Created</th><th /></tr></thead>
            <tbody>
              {users.map((u) => {
                const me = u.id === user?.id
                return (
                  <tr key={u.id}>
                    <td>{u.name}{me && <span className="badge"> you</span>}</td><td className="muted">{u.email}</td>
                    <td><select className="select ad-sel" aria-label={'Role for ' + u.email} value={u.role} disabled={me} title={me ? 'You cannot change your own role' : ''} onChange={(e) => setRole(u, e.target.value)}>
                      {ASSIGN.map((r) => <option key={r} value={r}>{r}</option>)}</select></td>
                    <td className="muted">{(u.created || '').replace('T', ' ').slice(0, 16)}</td>
                    <td className="ad-act">{confirm === u.id
                      ? <><button className="btn btn-primary" onClick={() => del(u)}>Confirm</button><button className="btn btn-ghost" onClick={() => setConfirm(null)}>Cancel</button></>
                      : <button className="btn btn-ghost" disabled={me} title={me ? 'You cannot delete yourself' : 'Delete user'} onClick={() => setConfirm(u.id)}>Delete</button>}</td>
                  </tr>
                )
              })}
            </tbody></table></div>
        )}
      </motion.section>

      <motion.section className="card glass" {...M}>
        <h2 className="h2">Role permissions</h2>
        {!roles ? <div className="muted">Loading.</div> : (
          <div className="ad-scroll"><table className="ad-table ad-matrix">
            <thead><tr><th>Permission</th>{ROLES.map((r) => <th key={r} className="ad-c"><span className={'a-role ' + r}>{r}</span></th>)}</tr></thead>
            <tbody>{perms.map((p) => <tr key={p}><td><code>{p}</code></td>
              {ROLES.map((r) => { const on = (roles[r] || []).includes(p); return <td key={r} className="ad-c"><span className={'ad-dot ' + (on ? 'on ' + r : '')} role="img" aria-label={on ? 'allowed' : 'not allowed'}>{on ? '\u2713' : ''}</span></td> })}</tr>)}</tbody></table></div>
        )}
      </motion.section>

      <motion.section className="card glass" {...M}>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <h2 className="h2" style={{ margin: 0 }}>Audit log <span className="muted ad-small">latest 100, refreshes every 15 s</span></h2>
          <input className="input ad-filter" placeholder="Filter by action, target or user" aria-label="Filter audit log" value={filter} onChange={(e) => setFilter(e.target.value)} />
        </div>
        {!log ? <div className="muted">Loading.</div> : !rows.length ? <div className="muted" style={{ marginTop: 10 }}>No matching entries.</div> : (
          <div className="ad-scroll ad-log"><table className="ad-table">
            <thead><tr><th>Time</th><th>User</th><th>Action</th><th>Target</th><th>Detail</th></tr></thead>
            <tbody>{rows.map((r, i) => <tr key={r.ts + i}><td className="muted ad-nw">{r.ts.replace('T', ' ')}</td>
              <td>{r.user_name || <span className="muted">anonymous</span>} <span className="muted ad-small">{r.role}</span></td>
              <td><span className={'badge ' + tone(r.action)}>{r.action}</span></td><td className="ad-trunc" title={r.target}>{r.target}</td><td className="muted ad-trunc" title={r.detail}>{r.detail}</td></tr>)}</tbody></table></div>
        )}
      </motion.section>
      <Toasts items={toasts} />
    </div>
  )
}
