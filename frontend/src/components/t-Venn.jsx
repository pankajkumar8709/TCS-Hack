import React from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { useCountUp } from './t-Gauge.jsx'

export function SimMeter({ value }) {
  const pct = Math.max(0, Math.min(1, value)) * 100
  const n = useCountUp(pct, 1000)
  return (
    <div className="t-meter" role="meter" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label="Topic similarity">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <span className="label">Topic similarity</span><b>{n}%</b>
      </div>
      <div className="t-meter-track"><motion.div className="t-meter-fill" initial={{ width: 0 }} animate={{ width: pct + '%' }} transition={{ duration: 1, ease: [0.2, 0.8, 0.2, 1] }} /></div>
    </div>
  )
}

export function Venn({ aLabel, bLabel, onlyA, shared, onlyB, ca = '#ffb020', cb = '#ff4d6d' }) {
  const reduce = useReducedMotion()
  const total = Math.max(1, onlyA + shared + onlyB)
  const ratio = shared / total
  const gap = 150 - ratio * 110            // more overlap -> circles closer
  const cx1 = 210 - gap / 2, cx2 = 210 + gap / 2
  const D = reduce ? 0 : 1
  return (
    <svg viewBox="0 0 420 240" className="t-venn" role="img" aria-label={`${onlyA} only in A, ${shared} shared, ${onlyB} only in B`}>
      <defs>
        <clipPath id="t-vc"><motion.circle cx={cx1} cy="120" r="90" /></clipPath>
        <filter id="t-vg"><feGaussianBlur stdDeviation="6" /></filter>
      </defs>
      <motion.circle cx={cx1} cy="120" r="90" fill={ca} fillOpacity=".18" stroke={ca} strokeWidth="2"
        initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.7 * D, type: 'spring', stiffness: 120 }} style={{ transformOrigin: `${cx1}px 120px` }} />
      <motion.circle cx={cx2} cy="120" r="90" fill={cb} fillOpacity=".18" stroke={cb} strokeWidth="2"
        initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.7 * D, delay: 0.15 * D, type: 'spring', stiffness: 120 }} style={{ transformOrigin: `${cx2}px 120px` }} />
      <g clipPath="url(#t-vc)">
        <motion.circle cx={cx2} cy="120" r="90" fill="#fff" initial={{ opacity: 0 }} animate={{ opacity: shared ? 0.3 : 0 }} transition={{ delay: 0.8 * D, duration: 0.6 * D }} />
      </g>
      <text x={cx1 - 45} y="116" textAnchor="middle" className="t-vn">{onlyA}</text>
      <text x={cx1 - 45} y="136" textAnchor="middle" className="t-vs">only A</text>
      <text x="210" y="116" textAnchor="middle" className="t-vn big">{shared}</text>
      <text x="210" y="136" textAnchor="middle" className="t-vs">shared</text>
      <text x={cx2 + 45} y="116" textAnchor="middle" className="t-vn">{onlyB}</text>
      <text x={cx2 + 45} y="136" textAnchor="middle" className="t-vs">only B</text>
      <text x={cx1 - 30} y="18" textAnchor="middle" className="t-vl" fill={ca}>{(aLabel || 'A').slice(0, 26)}</text>
      <text x={cx2 + 30} y="232" textAnchor="middle" className="t-vl" fill={cb}>{(bLabel || 'B').slice(0, 26)}</text>
    </svg>
  )
}
