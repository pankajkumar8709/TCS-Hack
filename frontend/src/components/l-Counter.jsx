import { useEffect, useRef, useState } from 'react'
import { useInView, useReducedMotion } from 'framer-motion'

export default function Counter({ to, suffix = '', label, sub }) {
  const ref = useRef(null)
  const inView = useInView(ref, { once: true, margin: '0px 0px -10% 0px' })
  const reduce = useReducedMotion()
  const [v, setV] = useState(reduce ? to : 0)
  useEffect(() => {
    if (!inView) return
    if (reduce) { setV(to); return }
    let raf, t0
    const step = t => {
      t0 ??= t
      const k = Math.min(1, (t - t0) / 1800)
      setV(Math.round(to * (1 - Math.pow(1 - k, 4))))
      if (k < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [inView, to, reduce])
  return (
    <div className="l-stat glass" ref={ref}>
      <div className="l-stat-n" aria-label={`${to}${suffix} ${label}`}>{v}{suffix}</div>
      <div className="l-stat-l">{label}</div>
      {sub && <div className="l-stat-s">{sub}</div>}
    </div>
  )
}
