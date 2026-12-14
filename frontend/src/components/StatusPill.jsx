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
  const text = up
    ? `Ollama · ${m.llm} · ${m.apps} applications · embeddings: ${m.embedding_backend}`
    : m ? `run: ollama serve · ${m.apps} applications · embeddings: ${m.embedding_backend}` : 'run: ollama serve'
  return (
    <span className={'status-pill ' + (up ? '' : 'down')} role="status" title={text}>
      <span className="dot" />{text}
    </span>
  )
}
