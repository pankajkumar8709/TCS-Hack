import React, { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'

const FIELDS = [['description', 'Description'], ['what_it_does', 'What it does'], ['data_used', 'Data used'], ['technique', 'Technique']]
const anim = { initial: { height: 0, opacity: 0 }, animate: { height: 'auto', opacity: 1 }, exit: { height: 0, opacity: 0 } }
export default function TrustPanel({ result }) {
  const [cite, setCite] = useState(null)
  const [show, setShow] = useState(false)
  const checks = result.checks || {}
  const grounded = result.mode === 'llm' && checks.citation_valid
  const cites = Array.from(new Set(`${result.explanation || ''}`.match(/\[[A-Z]\d+\]/g) || []))
  return (
    <div className="m-trust">
      <div className="m-trust-row">
        <span className={'badge ' + (grounded ? 'good' : 'warn')}>{grounded ? 'Grounded ✓' : 'Template (guarded)'}</span>
        {cites.map((c) => (
          <button key={c} className={'chip m-cite' + (cite === c ? ' on' : '')} onClick={() => setCite(cite === c ? null : c)}>{c}</button>
        ))}
        {checks.ungrounded_terms?.length > 0 && <span className="badge bad" title="Terms not found in source">ungrounded: {checks.ungrounded_terms.join(', ')}</span>}
        <button type="button" className="m-link" onClick={() => setShow(!show)}>{show ? 'Hide' : 'Show'} prompt &amp; checks</button>
      </div>
      <AnimatePresence>
        {cite && (
          <motion.div key="c" className="m-source" {...anim}>
            <div className="label">Source {cite}: {result.name}</div>
            {FIELDS.map(([k, l]) => result[k] && <div key={k}><b>{l}:</b> {Array.isArray(result[k]) ? result[k].join(', ') : result[k]}</div>)}
          </motion.div>
        )}
        {show && (
          <motion.div key="p" className="m-source" {...anim}>
            <div>citation_valid: <b>{String(!!checks.citation_valid)}</b> · mode: <b>{result.mode}</b> · ungrounded terms: <b>{(checks.ungrounded_terms || []).length}</b>{checks.error ? <> · error: {checks.error}</> : null}</div>
            <pre>{checks.prompt || '(no prompt: template mode)'}</pre>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
