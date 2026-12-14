import React, { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { api, setToken } from '../api.js'
import { usePermissions } from '../lib/perm.js'
import './a-auth.css'

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/
const initials = (n = '') => n.trim().split(/\s+/).slice(0, 2).map((s) => s[0]?.toUpperCase()).join('') || '?'

function friendly(e) {
  const m = e?.message || ''
  if (/401/.test(m) || /sign in/i.test(m)) return m.includes('Invalid') ? m : 'Please sign in to continue.'
  if (/403/.test(m)) return 'You do not have permission to do that.'
  if (/Failed to fetch|NetworkError/i.test(m)) return 'Cannot reach the server. Try again.'
  return m || 'Something went wrong.'
}

function Modal({ onClose, onDone, initial = 'login' }) {
  const [mode, setMode] = useState(initial)
  const [f, setF] = useState({ name: '', email: '', password: '' })
  const [touched, setTouched] = useState(false)
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const box = useRef(null)
  const reduce = useReducedMotion()

  const errors = {}
  if (mode === 'signup' && !f.name.trim()) errors.name = 'Enter your name'
  if (!EMAIL.test(f.email.trim())) errors.email = 'Enter a valid email'
  if (mode === 'signup' ? f.password.length < 8 : !f.password) errors.password = mode === 'signup' ? 'At least 8 characters' : 'Enter your password'

  useEffect(() => { box.current?.querySelector('input')?.focus() }, [mode])

  function onKey(e) {
    if (e.key === 'Escape') { e.preventDefault(); onClose(); return }
    if (e.key !== 'Tab') return
    const els = [...box.current.querySelectorAll('button:not([disabled]),input,[tabindex]:not([tabindex="-1"])')]
    if (!els.length) return
    const first = els[0], last = els[els.length - 1]
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
  }

  async function submit(e) {
    e.preventDefault()
    setTouched(true); setErr('')
    if (Object.keys(errors).length || busy) return
    setBusy(true)
    try {
      const body = mode === 'signup' ? { name: f.name.trim(), email: f.email.trim(), password: f.password } : { email: f.email.trim(), password: f.password }
      const r = await (mode === 'signup' ? api.signup(body) : api.login(body))
      setToken(r.token)
      onDone(r.user)
    } catch (ex) { setErr(friendly(ex)) } finally { setBusy(false) }
  }

  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }))
  const fe = (k) => touched && errors[k] ? <span className="a-ferr" role="alert">{errors[k]}</span> : null

  return (
    <motion.div className="a-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()} onKeyDown={onKey}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduce ? 0 : 0.18 }}>
      <motion.div ref={box} className="glass a-modal" role="dialog" aria-modal="true" aria-labelledby="a-title"
        initial={reduce ? false : { opacity: 0, y: 24, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={reduce ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.97 }} transition={{ duration: reduce ? 0 : 0.26, ease: 'easeOut' }}>
        <button className="a-x" onClick={onClose} aria-label="Close">×</button>
        <h2 id="a-title" className="h2 a-title">{mode === 'login' ? 'Welcome back' : 'Create your account'}</h2>
        <p className="muted" style={{ margin: 0 }}>Sign in to contribute applications and close gaps.</p>
        <div className="a-tabs" role="tablist">
          {[['login', 'Sign in'], ['signup', 'Create account']].map(([k, l]) => (
            <button key={k} type="button" role="tab" aria-selected={mode === k} onClick={() => { setMode(k); setErr(''); setTouched(false) }}>{l}</button>
          ))}
        </div>
        <form className="a-form" onSubmit={submit} noValidate>
          {mode === 'signup' && <div className="a-field"><label className="label" htmlFor="a-name">Name</label>
            <input id="a-name" className="input" autoComplete="name" value={f.name} onChange={set('name')} />{fe('name')}</div>}
          <div className="a-field"><label className="label" htmlFor="a-email">Email</label>
            <input id="a-email" className="input" type="email" autoComplete="email" value={f.email} onChange={set('email')} />{fe('email')}</div>
          <div className="a-field"><label className="label" htmlFor="a-pass">Password</label>
            <div className="a-pw"><input id="a-pass" className="input" type={show ? 'text' : 'password'} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} value={f.password} onChange={set('password')} />
              <button type="button" className="a-eye" onClick={() => setShow((s) => !s)} aria-pressed={show}>{show ? 'Hide' : 'Show'}</button></div>{fe('password')}</div>
          {err && <div className="a-err" role="alert">{err}</div>}
          <button className="btn btn-primary a-submit" type="submit" disabled={busy}>{busy && <span className="a-spin" />}{busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}</button>
        </form>
      </motion.div>
    </motion.div>
  )
}

export default function AuthBar() {
  const { user } = usePermissions()
  const [open, setOpen] = useState(false)
  const [initial, setInitial] = useState('login')
  const [n, setN] = useState(0)
  const [menu, setMenu] = useState(false)
  const wrap = useRef(null)

  useEffect(() => {
    const o = (e) => { setInitial(e.detail?.mode === 'signup' ? 'signup' : 'login'); setN((n) => n + 1); setOpen(true) }
    window.addEventListener('auth:open', o)
    return () => window.removeEventListener('auth:open', o)
  }, [])

  useEffect(() => {
    if (!menu) return
    const c = (e) => { if (!wrap.current?.contains(e.target)) setMenu(false) }
    const k = (e) => e.key === 'Escape' && setMenu(false)
    document.addEventListener('mousedown', c); document.addEventListener('keydown', k)
    return () => { document.removeEventListener('mousedown', c); document.removeEventListener('keydown', k) }
  }, [menu])

  async function out() { try { await api.logout() } catch { /* stateless */ } setMenu(false); setToken(null) }

  return (
    <div className="a-wrap" ref={wrap}>
      {user ? (
        <>
          <button className="a-chip" title={user.name + ' (' + user.role + ')'} aria-label={'Account menu for ' + user.name} aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu((m) => !m)}>
            <span className="a-av" aria-hidden="true">{initials(user.name)}</span>
            <span className="a-name">{user.name}</span>
            <span className={'a-role ' + user.role} title={'Permissions: ' + (user.permissions || []).join(', ')}>{user.role}</span>
          </button>
          {menu && <div className="glass a-menu" role="menu"><p className="a-mname"><strong>{user.name}</strong></p><p className="muted a-email">{user.email}</p>
            <p className="a-perms" title={(user.permissions || []).join('\n')}>{(user.permissions || []).length} permissions: {(user.permissions || []).filter((p) => !/^(search|syllabus|graph|compare|chat|eval|roadmap|meta):/.test(p)).join(', ') || 'read-only access'}</p>
            <button className="btn btn-ghost" role="menuitem" onClick={out}>Sign out</button></div>}
        </>
      ) : <button className="btn btn-ghost a-signin" onClick={() => setOpen(true)}>Sign in</button>}
      <AnimatePresence>
        {open && <Modal key={n} initial={initial} onClose={() => setOpen(false)} onDone={() => setOpen(false)} />}
      </AnimatePresence>
    </div>
  )
}


// Modal-only host for screens without the header (landing page).
export function AuthHost() {
  const [open, setOpen] = useState(false)
  const [initial, setInitial] = useState('login')
  const [n, setN] = useState(0)
  useEffect(() => {
    const o = (e) => { setInitial(e.detail?.mode === 'signup' ? 'signup' : 'login'); setN((n) => n + 1); setOpen(true) }
    window.addEventListener('auth:open', o)
    return () => window.removeEventListener('auth:open', o)
  }, [])
  return <AnimatePresence>{open && <Modal key={n} initial={initial} onClose={() => setOpen(false)} onDone={() => setOpen(false)} />}</AnimatePresence>
}
