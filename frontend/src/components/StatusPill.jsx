import React, { useEffect, useState } from 'react'
import { api } from '../api.js'

export default function StatusPill() {
  const [m, setM] = useState(null)
  useEffect(() => {
    let alive = true
    const poll = () => api.meta().then((x) => alive && setM(x)).catch(() => alive && setM(null))
    poll()
    const id = setInterval(poll, 10000)
    return () => { alive = false; clearInterval(id) }
  }, [])
  const up = !!(m && m.ollama_up)
  const sep = ' \u00b7 '
  const detail = up
    ? ['Ollama', m.llm, `${m.apps} applications`, `embeddings: ${m.embedding_backend}`].join(sep)
    : m ? ['Ollama offline (run: ollama serve)', `${m.apps} applications`, `embeddings: ${m.embedding_backend}`].join(sep) : 'Ollama offline (run: ollama serve)'
  return (
    <span className={'status-pill ' + (up ? '' : 'down')} role="status" title={detail} aria-label={detail}>
      <span className="dot" /><span className="status-t">{up ? 'AI online' : 'AI offline'}</span>
    </span>
  )
}