import React, { useRef } from 'react'
import { useReducedMotion } from 'framer-motion'

export function metricsAt(pq, T) {
  const pos = pq.filter((q) => q.expected && q.expected.length), neg = pq.filter((q) => !q.expected || !q.expected.length)
  const has = (q, n) => q.top_ids.slice(0, n).some((id) => q.expected.includes(id))
  const hit1 = pos.filter((q) => q.top_score >= T && has(q, 1)).length
  const hit3 = pos.filter((q) => q.top_score >= T && has(q, 3)).length
  const cr = neg.filter((q) => q.top_score < T).length
  const r = (a, b) => (b ? a / b : 0)
  const h3 = r(hit3, pos.length), c = r(cr, neg.length)
  return { hit1: r(hit1, pos.length), hit3: h3, correct_reject: c, false_accept: r(neg.length - cr, neg.length), bal: (h3 + c) / 2 }
}

export function failReason(q, T) {
  const pos = q.expected && q.expected.length
  if (!pos) return q.top_score >= T ? 'False accept: no-match query scored above the threshold' : null
  if (q.top_score < T) return 'Wrong reject: valid topic scored below the threshold'
  if (!q.top_ids.slice(0, 3).some((id) => q.expected.includes(id))) return 'Wrong application: expected record not in top 3'
  return null
}

const W = 640, H = 230, P = { l: 38, r: 14, t: 14, b: 28 }

function useDrag(min, max, onChange) {
  const ref = useRef(null)
  const set = (e) => {
    const r = ref.current.getBoundingClientRect()
    const x = ((e.clientX - r.left) / r.width) * W
    const v = min + ((x - P.l) / (W - P.l - P.r)) * (max - min)
    onChange(Math.round(Math.min(max, Math.max(min, v)) / 0.005) * 0.005)
  }
  const down = (e) => { e.currentTarget.setPointerCapture(e.pointerId); set(e) }
  const move = (e) => { if (e.buttons) set(e) }
  return { ref, onPointerDown: down, onPointerMove: move }
}

function axis(min, max) {
  const x = (v) => P.l + ((v - min) / (max - min || 1)) * (W - P.l - P.r)
  return x
}

export function Curve({ pq, min, max, T, saved, onChange }) {
  const reduce = useReducedMotion()
  const x = axis(min, max), y = (v) => P.t + (1 - v) * (H - P.t - P.b)
  const pts = []
  for (let v = min; v <= max + 1e-9; v += (max - min) / 80) pts.push([v, metricsAt(pq, v)])
  const path = (k) => pts.map(([v, m], i) => `${i ? 'L' : 'M'}${x(v).toFixed(1)},${y(m[k]).toFixed(1)}`).join('')
  const drag = useDrag(min, max, onChange)
  const lines = [['hit3', '#3ddc97', 'hit@3'], ['correct_reject', '#ffb020', 'correct reject'], ['bal', '#ff4d6d', 'balanced acc.']]
  return (
    <svg ref={drag.ref} viewBox={`0 0 ${W} ${H}`} className="t-chart" onPointerDown={drag.onPointerDown} onPointerMove={drag.onPointerMove} role="img" aria-label="Metrics versus threshold. Drag to change threshold.">
      {[0, 0.25, 0.5, 0.75, 1].map((g) => <g key={g}><line x1={P.l} x2={W - P.r} y1={y(g)} y2={y(g)} stroke="rgba(255,255,255,.08)" /><text x={P.l - 6} y={y(g) + 4} textAnchor="end" className="t-ax">{Math.round(g * 100)}</text></g>)}
      {[0, 0.25, 0.5, 0.75, 1].map((g) => <text key={g} x={x(min + g * (max - min))} y={H - 8} textAnchor="middle" className="t-ax">{(min + g * (max - min)).toFixed(2)}</text>)}
      {lines.map(([k, c], i) => (
        <path key={k} d={path(k)} fill="none" stroke={c} strokeWidth={k === 'bal' ? 3 : 2} pathLength="1" strokeDasharray="1" strokeDashoffset="0"
          style={reduce ? undefined : { animation: `t-draw 1.2s ${i * 0.2}s ease both` }} />
      ))}
      {saved != null && saved >= min && saved <= max && <g><line x1={x(saved)} x2={x(saved)} y1={P.t} y2={H - P.b} stroke="#f5c542" strokeDasharray="4 4" /><text x={x(saved)} y={P.t + 10} className="t-ax" fill="#f5c542" dx="4">saved {saved.toFixed(3)}</text></g>}
      <line x1={x(T)} x2={x(T)} y1={P.t} y2={H - P.b} stroke="#fff" strokeWidth="2" />
      <circle cx={x(T)} cy={H - P.b} r="6" fill="#fff" />
      <g transform={`translate(${P.l + 6},${P.t + 6})`} className="t-ax">{lines.map(([k, c, l], i) => <g key={k} transform={`translate(${i * 110},${H - P.b - 20 > 0 ? 0 : 0})`}><rect width="10" height="10" fill={c} rx="2" /><text x="14" y="9" fill="#cfe">{l}</text></g>)}</g>
    </svg>
  )
}

export function Strip({ pq, min, max, T, onChange }) {
  const x = axis(min, max), SH = 160
  const drag = useDrag(min, max, onChange)
  const dot = (q, i) => {
    const pos = q.expected && q.expected.length
    const jit = ((i * 37) % 17) / 17
    const cy = pos ? 22 + jit * 40 : 88 + jit * 40
    const fail = pos ? q.top_score < T : q.top_score >= T
    return <circle key={i} cx={x(q.top_score)} cy={cy} r="5" fill={pos ? '#3ddc97' : '#ff7a45'} fillOpacity={fail ? 1 : 0.55} stroke={fail ? '#fff' : 'none'} strokeWidth="1.5"><title>{`${q.branch}: ${q.topic} (${q.top_score})`}</title></circle>
  }
  return (
    <svg ref={drag.ref} viewBox={`0 0 ${W} ${SH}`} className="t-chart" onPointerDown={drag.onPointerDown} onPointerMove={drag.onPointerMove} role="img" aria-label="Score distribution of positive and negative queries">
      <rect x={P.l} y="10" width={Math.max(0, x(T) - P.l)} height="120" fill="rgba(255,95,162,.07)" />
      <rect x={x(T)} y="10" width={Math.max(0, W - P.r - x(T))} height="120" fill="rgba(61,220,151,.07)" />
      <text x={P.l + 4} y="24" className="t-ax">Rejected</text><text x={W - P.r - 4} y="24" textAnchor="end" className="t-ax">Accepted</text>
      <text x={P.l} y="150" className="t-ax" fill="#3ddc97">● valid topics</text><text x={P.l + 100} y="150" className="t-ax" fill="#ff7a45">● no-match topics</text>
      {pq.map(dot)}
      <line x1={x(T)} x2={x(T)} y1="8" y2="132" stroke="#fff" strokeWidth="2" />
    </svg>
  )
}


