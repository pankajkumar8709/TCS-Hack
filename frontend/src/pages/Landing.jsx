import { useEffect, useRef, useState } from 'react'
import { motion, useScroll, useTransform, useReducedMotion } from 'framer-motion'
import HeroScene from '../components/l-HeroScene.jsx'
import Nav, { openAuth, goTo } from '../components/l-Nav.jsx'
import Reveal from '../components/l-Reveal.jsx'
import Counter from '../components/l-Counter.jsx'
import DemoReel from '../components/l-DemoReel.jsx'
import { Steps, Features, Trust } from '../components/l-Sections.jsx'
import './l-landing.css'

const EASE = [.2, .7, .2, 1]
const WORDS = ['From', 'Syllabus', 'to', 'Solutions']

function Cta({ className = '' }) {
  return (
    <div className={'l-cta ' + className}>
      <button className="btn btn-primary l-big" onClick={() => openAuth('signup')}>Get started</button>
      <button className="btn btn-ghost l-big" onClick={() => openAuth('login')}>Sign in</button>
    </div>
  )
}

export default function Landing() {
  const ref = useRef(null)
  const reduce = useReducedMotion()
  const { scrollYProgress } = useScroll({ container: ref })
  const heroY = useTransform(scrollYProgress, [0, .15], [0, reduce ? 0 : -80])
  const heroO = useTransform(scrollYProgress, [0, .14], [1, reduce ? 1 : 0])
  const [meta, setMeta] = useState({ apps: 69, topics: 73, branches: 6 })

  useEffect(() => {
    const ac = new AbortController()
    fetch('/api/meta', { signal: ac.signal }).then(r => (r.ok ? r.json() : Promise.reject())).then(m => {
      const n = v => (Array.isArray(v) ? v.length : v && typeof v === 'object' ? Object.keys(v).length : Number(v))
      // topics arrive grouped by branch ({ Mechanical: [...], ... }), so count every topic, not the groups
      const topics = m.topics && !Array.isArray(m.topics) && typeof m.topics === 'object' ? Object.values(m.topics).reduce((s, v) => s + (Array.isArray(v) ? v.length : 0), 0) : n(m.topics)
      setMeta(o => ({ apps: n(m.apps) > 0 ? n(m.apps) : o.apps, topics: topics > 0 ? topics : o.topics, branches: n(m.branches) > 0 ? n(m.branches) : o.branches }))
    }).catch(() => {})
    return () => ac.abort()
  }, [])

  return (
    <div className="l-landing" ref={ref} id="top">
      <HeroScene progress={scrollYProgress} reduced={!!reduce} />
      <div className="l-bar l-bar-t" aria-hidden="true" /><div className="l-bar l-bar-b" aria-hidden="true" />
      <div className="l-flare" aria-hidden="true" />
      <Nav />
      <main className="l-main">
        <section className="l-hero" aria-labelledby="l-h1">
          <motion.div className="l-hero-in" style={{ y: heroY, opacity: heroO }}>
            <motion.p className="l-eyebrow l-lead" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1.2, delay: .8 }}>TCS Technology Day · AI opportunity mapper for every engineering branch</motion.p>
            <h1 id="l-h1" className="l-h1" aria-label="From Syllabus to Solutions">
              {WORDS.map((w, i) => (
                <motion.span key={w} aria-hidden="true" className={'l-w' + (i === 3 ? ' l-grad' : '')}
                  initial={reduce ? false : { opacity: 0, y: 40, filter: 'blur(14px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                  transition={{ duration: 1.1, delay: .9 + i * .28, ease: EASE }}>{w}&nbsp;</motion.span>
              ))}
            </h1>
            <motion.p className="l-tag" initial={reduce ? false : { opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1, delay: 2.2, ease: EASE }}>
              See the real AI behind every topic you study — and the project you can build this month.
            </motion.p>
            <motion.div initial={reduce ? false : { opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1, delay: 2.5, ease: EASE }}>
              <Cta />
              <div className="l-badges"><span className="badge good">Runs 100% locally</span><span className="badge">No API keys</span><span className="badge warn">Grounded answers</span></div>
            </motion.div>
          </motion.div>
          <button className="l-scroll" onClick={() => goTo('problem')} aria-label="Scroll to next section"><span>Scroll</span><i /></button>
        </section>

        <section id="problem" className="l-sec" aria-labelledby="l-p">
          <Reveal><p className="l-eyebrow">The problem</p></Reveal>
          <Reveal delay={.1}><h2 id="l-p" className="l-h2">Everyone says <em>“AI will matter.”</em> Nobody shows you where it lives in your syllabus.</h2></Reveal>
          <Reveal delay={.2}><p className="l-p">Syllabus to Solutions maps any topic, in any engineering branch, to real industry AI applications by meaning. Then it explains the link and turns it into a project.</p></Reveal>
          <Reveal delay={.3}><DemoReel /></Reveal>
          <p className="l-note">Illustrative examples of the topic → AI application mapping.</p>
        </section>

        <section id="how" className="l-sec" aria-labelledby="l-how">
          <Reveal><p className="l-eyebrow">How it works</p></Reveal>
          <Reveal delay={.1}><h2 id="l-how" className="l-h2">Three steps from a lecture to a build.</h2></Reveal>
          <Steps scrollRef={ref} />
        </section>

        <section className="l-sec" aria-label="Numbers">
          <div className="l-stats">
            <Counter to={meta.apps} label="AI applications" />
            <Counter to={meta.topics} label="Syllabus topics" />
            <Counter to={meta.branches} label="Engineering branches" />
            <Counter to={155} label="Eval queries" sub="our own test set" />
          </div>
        </section>

        <section id="features" className="l-sec" aria-labelledby="l-f">
          <Reveal><p className="l-eyebrow">Features</p></Reveal>
          <Reveal delay={.1}><h2 id="l-f" className="l-h2">Everything you need to go from topic to project.</h2></Reveal>
          <Features />
          <Reveal><p className="l-unlock">Sign in to unlock all features.</p></Reveal>
        </section>

        <section id="trust" className="l-sec" aria-labelledby="l-t">
          <Reveal><p className="l-eyebrow">Trust</p></Reveal>
          <Reveal delay={.1}><h2 id="l-t" className="l-h2">Honest by design.</h2></Reveal>
          <Trust />
        </section>

        <section className="l-sec l-final" aria-labelledby="l-end">
          <Reveal><h2 id="l-end" className="l-h1 l-end">Your syllabus already has an <span className="l-grad">AI story.</span></h2></Reveal>
          <Reveal delay={.2}><Cta className="l-center" /></Reveal>
          <footer className="l-foot">TCS Technology Day · Team of 6</footer>
        </section>
      </main>
    </div>
  )
}
