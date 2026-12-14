import React, { useState, useEffect, useRef } from 'react'

export default function Input({ onSend, busy, focusKey }) {
  const [v, setV] = useState('')
  const ref = useRef(null)
  useEffect(() => { ref.current?.focus() }, [focusKey])
  const send = () => {
    const t = v.trim()
    if (!t || busy) return
    onSend(t.slice(0, 1000)); setV('')
  }
  return (
    <div className="ch-in">
      <textarea ref={ref} rows={1} value={v} maxLength={1000} disabled={busy} aria-label="Message"
        placeholder="Ask about a syllabus topic…" onChange={e => setV(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }} />
      <button className="ch-send" onClick={send} disabled={busy || !v.trim()} aria-label="Send message">Send</button>
    </div>
  )
}
