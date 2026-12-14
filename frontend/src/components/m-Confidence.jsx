import React from 'react'
import { motion } from 'framer-motion'
const BAND = {
  High: ['Strong match', '✔', '#2fe0a0'],
  Medium: ['Possible match', '◐', '#ffb020'],
  Low: ['Weak match', '△', '#c8553d'],
}
export default function Confidence({ score = 0, confidence = 'Low', delay = 0 }) {
  const [label, icon, color] = BAND[confidence] || BAND.Low
  const R = 30, C = 2 * Math.PI * R
  const pct = Math.max(0, Math.min(1, score))
  return (
    <div className="m-conf" title={`Similarity ${pct.toFixed(2)} (${label})`}>
      <svg width="76" height="76" viewBox="0 0 76 76">
        <circle cx="38" cy="38" r={R} fill="none" stroke="rgba(255,255,255,.1)" strokeWidth="6" />
        <motion.circle cx="38" cy="38" r={R} fill="none" stroke={color} strokeWidth="6" strokeLinecap="round"
          transform="rotate(-90 38 38)" strokeDasharray={C}
          initial={{ strokeDashoffset: C }} animate={{ strokeDashoffset: C * (1 - pct) }}
          transition={{ duration: 1.1, delay: 0.2 + delay, ease: 'easeOut' }}
          style={{ filter: `drop-shadow(0 0 5px ${color})` }} />
        <text x="38" y="43" textAnchor="middle" fill="#fff" fontSize="15" fontWeight="700">{Math.round(pct * 100)}</text>
      </svg>
      <span className="m-band" style={{ color, borderColor: color }}>{icon} {label}</span>
    </div>
  )
}
