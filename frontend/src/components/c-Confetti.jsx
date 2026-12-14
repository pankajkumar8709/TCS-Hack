import React, { useEffect, useRef } from 'react'

const COLORS = ['#ff6b2c', '#ffc233', '#19d3c5', '#4da3ff', '#7ddc4f', '#ff4d6d']

// Canvas confetti burst; no deps. Skipped under prefers-reduced-motion.
export default function Confetti({ run }) {
  const ref = useRef(null)
  useEffect(() => {
    if (!run) return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const cv = ref.current
    const ctx = cv.getContext('2d')
    const w = (cv.width = cv.offsetWidth), h = (cv.height = cv.offsetHeight)
    const ps = Array.from({ length: 120 }, () => {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.8, v = 6 + Math.random() * 9
      return { x: w / 2, y: h * 0.45, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 3 + Math.random() * 4,
        rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4, c: COLORS[(Math.random() * COLORS.length) | 0] }
    })
    let raf, t0 = performance.now()
    const tick = (t) => {
      const age = t - t0
      ctx.clearRect(0, 0, w, h)
      ps.forEach((p) => {
        p.vy += 0.28; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.rot += p.vr
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot)
        ctx.globalAlpha = Math.max(0, 1 - age / 2600)
        ctx.fillStyle = p.c; ctx.fillRect(-p.r, -p.r / 2, p.r * 2, p.r)
        ctx.restore()
      })
      if (age < 2600) raf = requestAnimationFrame(tick); else ctx.clearRect(0, 0, w, h)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [run])
  return <canvas ref={ref} className="c-confetti" aria-hidden="true" />
}
