import React, { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from 'framer-motion'

export function useCountUp(target, ms = 1100, decimals = 0) {
  const reduce = useReducedMotion()
  const [v, setV] = useState(0)
  const from = useRef(0)
  useEffect(() => {
    if (reduce || target == null) { setV(target ?? 0); from.current = target ?? 0; return }
    const a = from.current, t0 = performance.now()
    let raf
    const step = (t) => {
      const p = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - p, 3)
      const val = a + (target - a) * e
      setV(val); from.current = val
      if (p < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [target, ms, reduce])
  return decimals ? v.toFixed(decimals) : Math.round(v)
}

export function CountUp({ value, decimals = 0, suffix = '' }) {
  const v = useCountUp(value, 900, decimals)
  return <span>{v}{suffix}</span>
}

// Radial gauge, value 0..100
export default function Gauge({ value, label = 'AI Visibility', size = 220 }) {
  const reduce = useReducedMotion()
  const R = 88, C = 2 * Math.PI * R, arc = C * 0.75
  const shown = useCountUp(value, 1400)
  const frac = Math.min(100, Math.max(0, value)) / 100
  const col = value >= 60 ? '#3ddc97' : value >= 35 ? '#f5c542' : '#ffb020'
  return (
    <div className="t-gauge" style={{ width: size, height: size }} role="img" aria-label={`${label} ${Math.round(value)} percent`}>
      <svg viewBox="0 0 200 200" width={size} height={size}>
        <defs>
          <linearGradient id="t-gg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#ffb020" /><stop offset="1" stopColor={col} />
          </linearGradient>
          <filter id="t-glow"><feGaussianBlur stdDeviation="3.5" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
        </defs>
        <g transform="rotate(135 100 100)">
          <circle cx="100" cy="100" r={R} fill="none" stroke="rgba(255,255,255,.09)" strokeWidth="14" strokeLinecap="round" strokeDasharray={`${arc} ${C}`} />
          <circle cx="100" cy="100" r={R} fill="none" stroke="url(#t-gg)" strokeWidth="14" strokeLinecap="round" filter="url(#t-glow)"
            strokeDasharray={`${arc} ${C}`} strokeDashoffset={arc * (1 - frac)}
            style={{ transition: reduce ? 'none' : 'stroke-dashoffset 1.4s cubic-bezier(.2,.8,.2,1)' }} />
        </g>
        {Array.from({ length: 28 }).map((_, i) => {
          const a = (135 + (270 * i) / 27) * Math.PI / 180
          return <line key={i} x1={100 + 104 * Math.cos(a)} y1={100 + 104 * Math.sin(a)} x2={100 + 109 * Math.cos(a)} y2={100 + 109 * Math.sin(a)} stroke="rgba(255,255,255,.25)" strokeWidth="1.5" />
        })}
      </svg>
      <div className="t-gauge-c">
        <div className="t-gauge-n" style={{ color: col }}>{shown}<small>%</small></div>
        <div className="t-gauge-l">{label}</div>
      </div>
    </div>
  )
}
