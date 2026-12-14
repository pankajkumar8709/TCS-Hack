import React, { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import AddForm, { EMPTY } from '../components/c-AddForm.jsx'
import Gaps from '../components/c-Gaps.jsx'
import './c-contribute.css'

export default function Contribute({ setNewAppId, prefill, setPrefill, goto }) {
  const [seg, setSeg] = useState('add')
  const [form, setForm] = useState(EMPTY)
  const [banner, setBanner] = useState(null)
  const [flagged, setFlagged] = useState({})
  const [added, setAdded] = useState(0)
  const [formKey, setFormKey] = useState(0)

  useEffect(() => {
    if (prefill?.fromGap) { setSeg('gaps'); setPrefill(null) }
  }, [prefill, setPrefill])

  function onDraft(d, g) {
    const fl = {}
    Object.entries(d || {}).forEach(([k, v]) => { if (typeof v === 'string' && /not stated/i.test(v)) fl[k] = true })
    setForm({ ...EMPTY, ...d, branches: d?.branches?.length ? d.branches : [g.branch], example_use: '' })
    setFlagged(fl); setBanner('gap'); setFormKey((k) => k + 1); setSeg('add')
  }

  return (
    <div className="c-page">
      <div className="c-head">
        <h1 className="h1">Contribute &amp; Gaps</h1>
        <p className="muted">Grow the dataset, and close the gaps that searches expose.</p>
        <div className="c-seg c-seg-main" role="tablist">
          {[['add', 'Add an application'], ['gaps', 'Gaps']].map(([k, l]) => (
            <button key={k} role="tab" aria-selected={seg === k} className={seg === k ? 'on' : ''} onClick={() => setSeg(k)}>
              {seg === k && <motion.span layoutId="c-main" className="c-seg-bg" />}<span>{l}</span>
            </button>
          ))}
        </div>
      </div>
      <motion.div key={seg} initial={{ opacity: 0, x: seg === 'add' ? -18 : 18 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.25 }}>
        {seg === 'add'
          ? <AddForm key={formKey} {...{ form, setForm, banner, setBanner, flagged, setFlagged, setNewAppId, setPrefill, goto }} onAdded={() => setAdded((n) => n + 1)} />
          : <Gaps active added={added} onDraft={onDraft} />}
      </motion.div>
    </div>
  )
}
