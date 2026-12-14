import React, { useState, useEffect, useRef, useCallback } from 'react'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import { api } from '../api'
import Message, { Typing } from './ch-Message.jsx'
import Input from './ch-Input.jsx'
import './ch-chat.css'

const KEY = 'sts_chat_v1'
const BRANCHES = ['Mechanical', 'Civil', 'Electrical', 'Electronics', 'Chemical', 'Computer']
const STARTERS = ['Which AI applications relate to heat transfer?', 'Project ideas for power system protection', 'How is AI used in civil engineering?']
const GREETING = { role: 'assistant', content: "Hi, I'm the Mapper assistant. Ask me how a syllabus topic links to real AI applications, or for project ideas.", suggestions: STARTERS }

function load() {
  try { const v = JSON.parse(sessionStorage.getItem(KEY)); if (v?.msgs?.length) return v } catch { /* ignore */ }
  return { msgs: [GREETING], branch: '' }
}

export default function ChatWidget({ goto, setPrefill }) {
  const [open, setOpen] = useState(false)
  const init = useRef(load()).current
  const [msgs, setMsgs] = useState(init.msgs)
  const [branch, setBranch] = useState(init.branch)
  const [busy, setBusy] = useState(false)
  const [apps, setApps] = useState({})
  const body = useRef(null)
  const reduce = useReducedMotion()

  useEffect(() => { try { sessionStorage.setItem(KEY, JSON.stringify({ msgs: msgs.slice(-40), branch })) } catch { /* ignore */ } }, [msgs, branch])
  useEffect(() => { body.current?.scrollTo({ top: body.current.scrollHeight }) }, [msgs, busy, open])
  useEffect(() => {
    if (!open) return
    const h = e => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h)
  }, [open])
  useEffect(() => { // lazily learn app -> branches for source-chip prefill
    if (!open || Object.keys(apps).length) return
    api.listApps().then(m => { const list = Array.isArray(m) ? m : (m?.applications || []); const o = {}; list.forEach(a => { o[a.id] = a.branches }); setApps(o) }).catch(() => {})
  }, [open, apps])

  const ask = useCallback(async (text, base) => {
    const before = [...(base || msgs), { role: 'user', content: text }]
    setMsgs(before); setBusy(true)
    const history = before.slice(0, -1).filter(m => !m.error).slice(-6).map(m => ({ role: m.role, content: m.content }))
    try {
      const r = await api.chat({ message: text, history, ...(branch ? { branch } : {}) })
      setMsgs([...before, { role: 'assistant', content: r.reply, sources: r.sources, no_match: r.no_match, suggestions: r.suggestions, mode: r.mode }])
    } catch (e) {
      setMsgs([...before, { role: 'assistant', error: true, content: 'Something went wrong: ' + (e.message || 'request failed'), retry: text }])
    } finally { setBusy(false) }
  }, [msgs, branch])

  const retry = () => {
    const last = msgs[msgs.length - 1]
    if (!last?.error) return
    ask(last.retry, msgs.slice(0, -2))
  }
  const onSource = s => {
    const b = apps[s.id]?.[0] || branch || BRANCHES[0]
    setPrefill?.({ branch: b, topic: s.name }); goto?.('mapper'); setOpen(false)
  }
  const clear = () => { setMsgs([GREETING]); sessionStorage.removeItem(KEY) }

  const t = reduce ? { duration: 0 } : { duration: 0.22 }
  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.section className="ch-panel glass" role="dialog" aria-label="Ask the Mapper chat"
            initial={{ opacity: 0, y: 24, scale: .96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 24, scale: .96 }} transition={t}>
            <header className="ch-head">
              <span className="ch-title">Ask the Mapper</span>
              <select className="ch-sel" value={branch} onChange={e => setBranch(e.target.value)} aria-label="Branch context">
                <option value="">Any branch</option>
                {BRANCHES.map(b => <option key={b}>{b}</option>)}
              </select>
              <button className="ch-x" onClick={clear} aria-label="Clear chat" title="Clear chat">Clear</button>
              <button className="ch-x" onClick={() => setOpen(false)} aria-label="Minimise chat" title="Minimise">–</button>
              <button className="ch-x" onClick={() => setOpen(false)} aria-label="Close chat" title="Close (Esc)">✕</button>
            </header>
            <div className="ch-body" ref={body} aria-live="polite">
              {msgs.map((m, i) => <Message key={i} m={m} last={i === msgs.length - 1} busy={busy}
                onSource={onSource} onSuggest={s => ask(s)} onRetry={retry} />)}
              {busy && <Typing />}
            </div>
            <Input onSend={t2 => ask(t2)} busy={busy} focusKey={open} />
          </motion.section>
        )}
      </AnimatePresence>
      <button className="ch-fab" onClick={() => setOpen(o => !o)} aria-label={open ? 'Close chat' : 'Open chat assistant'} aria-expanded={open}>
        <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4 3h16a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H9l-5 4v-4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" /></svg>
      </button>
    </>
  )
}

