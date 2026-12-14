import React from 'react'

// Render reply text with [A01]-style citations as small badges.
function withCites(text) {
  return String(text).split(/(\[A\d+\])/g).map((p, i) =>
    /^\[A\d+\]$/.test(p) ? <span key={i} className="ch-cite">{p}</span> : <React.Fragment key={i}>{p}</React.Fragment>)
}

export function Typing() {
  return <div className="ch-row bot" aria-label="Assistant is typing"><div className="ch-bub"><span className="ch-dots"><i /><i /><i /></span></div></div>
}

export default function Message({ m, last, onSource, onSuggest, onRetry, busy }) {
  if (m.role === 'user') return <div className="ch-row user"><div className="ch-bub">{m.content}</div></div>
  const cls = m.error ? 'err' : m.no_match ? 'nomatch' : 'bot'
  return (
    <div className={'ch-row ' + cls}>
      <div className="ch-bub">{m.error ? m.content : withCites(m.content)}</div>
      {m.error && <button className="ch-chip" onClick={onRetry} disabled={busy}>Retry</button>}
      {!!m.sources?.length && (
        <div className="ch-chips" aria-label="Sources">
          {m.sources.map(s => (
            <button key={s.id} className="ch-chip src" title={`${s.name} (${s.confidence || ''})`} onClick={() => onSource(s)}>
              [{s.id}] {s.name.length > 28 ? s.name.slice(0, 27) + '…' : s.name}
            </button>))}
        </div>)}
      {m.mode && !m.error && <span className="ch-meta">{m.mode === 'llm' ? 'AI answer, grounded in dataset records' : 'Template answer from dataset records'}</span>}
      {last && !!m.suggestions?.length && (
        <div className="ch-chips">
          {m.suggestions.map(s => <button key={s} className="ch-chip" disabled={busy} onClick={() => onSuggest(s)}>{s}</button>)}
        </div>)}
    </div>
  )
}
