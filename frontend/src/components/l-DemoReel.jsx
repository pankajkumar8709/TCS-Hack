import { useEffect, useState } from 'react'
import { useReducedMotion } from 'framer-motion'

const PAIRS = [
  ['Heat Transfer', 'Mechanical', '#ff6b2c', 'Surrogate models for thermal and flow simulation'],
  ['Structural Analysis', 'Civil', '#ffc233', 'Damage detection from images and sensor data'],
  ['Transmission Line Protection', 'Electrical', '#19d3c5', 'Fault detection with machine learning'],
  ['Digital Signal Processing', 'Electronics', '#4da3ff', 'Learned denoising and signal classification'],
  ['Chemical Reaction Engineering', 'Chemical', '#7ddc4f', 'Data-driven process optimisation'],
  ['Operating Systems', 'Computer', '#ff4d6d', 'Learned scheduling and anomaly detection'],
]

export default function DemoReel() {
  const reduce = useReducedMotion()
  const [i, setI] = useState(0)
  const [n, setN] = useState(0)
  const [ph, setPh] = useState('type') // type | link | done
  const pair = PAIRS[i]
  useEffect(() => {
    if (reduce) return
    let t
    if (ph === 'type') {
      if (n < pair[0].length) t = setTimeout(() => setN(n + 1), 55)
      else t = setTimeout(() => setPh('link'), 350)
    } else if (ph === 'link') t = setTimeout(() => setPh('done'), 900)
    else t = setTimeout(() => { setI((i + 1) % PAIRS.length); setN(0); setPh('type') }, 2600)
    return () => clearTimeout(t)
  }, [ph, n, i, reduce, pair])

  if (reduce) return (
    <ul className="l-reel-static" aria-label="Examples of topic to AI application">
      {PAIRS.map(([t, b, c, a]) => <li key={t} className="glass" style={{ '--bc': c }}><span className="l-eyebrow">{b}</span><b>{t}</b><span className="l-arrow">→</span><span>{a}</span></li>)}
    </ul>
  )
  const done = ph === 'done', link = ph !== 'type'
  return (
    <div className="l-reel" style={{ '--bc': pair[2] }} role="img" aria-label={`Example: ${pair[0]} maps to ${pair[3]}`}>
      <div className="l-reel-box glass">
        <span className="l-eyebrow">Syllabus topic · {pair[1]}</span>
        <div className="l-reel-text">{pair[0].slice(0, n)}<i className="l-caret" /></div>
      </div>
      <svg className="l-reel-link" viewBox="0 0 120 40" aria-hidden="true" preserveAspectRatio="none">
        <path d="M0 20 C40 20 40 20 120 20" className="base" />
        {link && <path key={i} d="M0 20 C40 20 40 20 120 20" className="beam" />}
        <circle cx={link ? 120 : 0} cy="20" r="4" className="dot" style={{ transition: 'cx .9s cubic-bezier(.5,0,.2,1)' }} />
      </svg>
      <div className={'l-reel-box glass l-reel-out' + (done ? ' on' : '')}>
        <span className="l-eyebrow">AI application</span>
        <div className="l-reel-text">{done ? pair[3] : '\u00a0'}</div>
      </div>
    </div>
  )
}
