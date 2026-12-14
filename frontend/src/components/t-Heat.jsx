import React from 'react'
import { motion, AnimatePresence } from 'framer-motion'

export const LV = {
  High: { cls: 'hi', icon: '●', label: 'Strong' },
  Medium: { cls: 'md', icon: '◐', label: 'Possible' },
  Low: { cls: 'lo', icon: '◔', label: 'Weak' },
  none: { cls: 'no', icon: '○', label: 'No match' },
}

export function HeatGrid({ topics, sel, onSel }) {
  return (
    <div className="t-heat" role="list">
      {topics.map((t, i) => {
        const m = LV[t.level] || LV.none
        return (
          <motion.button key={i} role="listitem" className={`t-cell ${m.cls} ${sel === i ? 'sel' : ''}`}
            initial={{ opacity: 0, scale: 0.7, y: 12 }} animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ delay: 0.04 * i, type: 'spring', stiffness: 260, damping: 20 }}
            whileHover={{ y: -3, scale: 1.03 }} onMouseEnter={() => onSel(i)} onFocus={() => onSel(i)} onClick={() => onSel(i)}
            aria-label={`${t.topic}: ${m.label}, score ${t.score}`}>
            <span className="t-cell-ic" aria-hidden>{m.icon}</span>
            <span className="t-cell-t">{t.topic}</span>
            <span className="t-cell-s">{m.label} · {t.score.toFixed(2)}</span>
          </motion.button>
        )
      })}
    </div>
  )
}

export function DetailPanel({ t, branch, onMapper, onGap }) {
  return (
    <div className="glass card t-detail">
      <AnimatePresence mode="wait">
        {!t ? (
          <motion.div key="e" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="muted">
            Hover or click a topic cell to see its best AI application.
          </motion.div>
        ) : (
          <motion.div key={t.topic} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10 }} className="col" style={{ gap: 10 }}>
            <span className={`badge ${t.level === 'High' ? 'good' : t.level === 'none' ? 'bad' : 'warn'}`}>{LV[t.level]?.icon} {LV[t.level]?.label}</span>
            <div className="h2">{t.topic}</div>
            <div className="muted">Score <b style={{ color: 'var(--text)' }}>{t.score.toFixed(3)}</b> · {branch}</div>
            {t.level === 'none'
              ? <div className="muted">No application in the dataset passes the match threshold. Closest (not a real link): {t.app}.</div>
              : <div><div className="label">Top application</div><div style={{ fontWeight: 600 }}>{t.app}</div></div>}
            <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
              <button className="btn btn-primary" onClick={() => onMapper(t)}>Open in Mapper</button>
              {t.level === 'none' && <button className="btn btn-ghost" onClick={() => onGap(t)}>Add to gaps / contribute</button>}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
