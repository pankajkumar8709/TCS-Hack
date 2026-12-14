import React from 'react'
import { motion } from 'framer-motion'
export default function Roadmap({ data }) {
  return (
    <motion.div className="m-roadmap" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}>
      <div className="m-timeline">
        {(data.milestones || []).map((m, i) => (
          <motion.div key={i} className="m-ms" initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.12 * i }}>
            <span className="m-ms-node">W{m.week}</span>
            <div><b>{m.goal}</b>
              <ul>{(m.tasks || []).map((t, j) => <li key={j}>{t}</li>)}</ul></div>
          </motion.div>
        ))}
      </div>
      {data.tech_stack?.length > 0 && <div className="m-chips"><span className="label">Tech stack</span>{data.tech_stack.map((t) => <span className="chip" key={t}>{t}</span>)}</div>}
      {data.definition_of_done && <div className="m-dod"><span className="label">Definition of done</span><p>{data.definition_of_done}</p></div>}
      {data.source && <div className="muted m-src">roadmap source: {data.source}</div>}
    </motion.div>
  )
}
