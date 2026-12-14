import React from 'react'
import { motion } from 'framer-motion'
export default function NoMatch({ data, goto }) {
  return (
    <motion.div className="glass card m-nomatch" initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }}>
      <div className="m-nm-icon">🛰</div>
      <h2>No strong match in the current dataset for this topic.</h2>
      <p className="muted">We'd rather say so than invent a link. This query was logged as a gap so the dataset can grow.</p>
      {data.near_misses?.length > 0 && (
        <div className="m-near"><span className="label">Closest but NOT a good match</span>
          {data.near_misses.map((n, i) => (
            <motion.div key={n.id} className="m-near-row" initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 * i + 0.2 }}>
              <span>{n.name}</span><span className="badge bad">{Number(n.score).toFixed(2)} · below threshold</span>
            </motion.div>
          ))}
        </div>
      )}
      <button className="btn btn-primary" onClick={() => goto('contribute')}>Help us grow the dataset →</button>
    </motion.div>
  )
}
