import { useRef } from 'react'
import { motion, useScroll, useTransform, useReducedMotion } from 'framer-motion'
import Reveal from './l-Reveal.jsx'
import { ICONS } from './l-icons.jsx'

export function Tilt({ children, className = '', color, max = 9, ...rest }) {
  const ref = useRef(null)
  const reduce = useReducedMotion()
  const move = e => {
    if (reduce) return
    const r = ref.current.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5
    ref.current.style.transform = `perspective(900px) rotateY(${x * max * 2}deg) rotateX(${-y * max * 2}deg) translateZ(0)`
    ref.current.style.setProperty('--mx', `${(x + .5) * 100}%`); ref.current.style.setProperty('--my', `${(y + .5) * 100}%`)
  }
  const leave = () => { if (ref.current) ref.current.style.transform = '' }
  return <div ref={ref} className={'l-tilt glass ' + className} style={{ '--bc': color }} onPointerMove={move} onPointerLeave={leave} {...rest}>{children}</div>
}

const STEPS = [
  ['1', 'Pick a branch & topic', 'Choose Mechanical, Civil, Electrical, Electronics, Chemical or Computer, then a topic from your syllabus.', '#ff6b2c'],
  ['2', 'We match by meaning', 'Embeddings compare the idea of your topic with real AI applications, so wording does not have to match.', '#19d3c5'],
  ['3', 'Build the project', 'Get the explanation of the link and a step-by-step roadmap for a project you can build this month.', '#ffb020'],
]

export function Steps({ scrollRef }) {
  const ref = useRef(null)
  const { scrollYProgress } = useScroll({ container: scrollRef, target: ref, offset: ['start 85%', 'end 55%'] })
  const w = useTransform(scrollYProgress, [0, 1], ['0%', '100%'])
  return (
    <div className="l-steps" ref={ref}>
      <div className="l-steps-line" aria-hidden="true"><motion.i style={{ width: w }} /></div>
      {STEPS.map(([n, t, d, c], i) => (
        <Reveal key={n} delay={i * .18} as="article" className="l-step-wrap">
          <Tilt color={c} className="l-step">
            <span className="l-num" aria-hidden="true">{n}</span>
            <h3>{t}</h3><p>{d}</p>
          </Tilt>
        </Reveal>
      ))}
    </div>
  )
}

const FEATURES = [
  ['mapper', 'Semantic Mapper', 'Match any syllabus topic to industry AI by meaning, with a clear confidence signal.', '#19d3c5'],
  ['roadmap', 'Project roadmaps', 'Turn a match into a staged plan: skills, tools and a build you can finish.', '#ffb020'],
  ['xray', 'Syllabus X-Ray', 'A heatmap of how much AI each topic in your syllabus touches.', '#ff6b2c'],
  ['bridge', '3D Bridge Map', 'Fly through topics and applications as a connected 3D graph.', '#4da3ff'],
  ['compare', 'Compare topics', 'Put two topics side by side and see the applications they share.', '#ffc233'],
  ['chat', 'Ask the Mapper', 'A chatbot that answers from the data and shows what it used.', '#7ddc4f'],
  ['grow', 'Live contribute & Gap loop', 'Add new applications. Unmatched topics become a list of gaps to fill.', '#ff4d6d'],
  ['lab', 'Eval Lab', 'See how well the matching performs on a labelled test set.', '#19d3c5'],
]

export function Features() {
  return (
    <div className="l-features">
      {FEATURES.map(([k, t, d, c], i) => (
        <Reveal key={k} delay={(i % 4) * .1} as="article" className="l-feat-wrap">
          <Tilt color={c} className="l-feat" max={7} tabIndex={0} aria-label={t}>
            <span className="l-ico">{ICONS[k]}</span>
            <h3>{t}</h3><p>{d}</p>
          </Tilt>
        </Reveal>
      ))}
    </div>
  )
}

const TRUST = [
  ['cite', 'Grounded answers', 'Every answer points to the application records it came from. Nothing is invented.'],
  ['honest', '"No strong match" honesty', 'When nothing fits well, the Mapper says so instead of forcing an answer.'],
  ['local', 'Local & private', 'Runs on Ollama on your machine. No cloud calls, no API keys.'],
  ['tested', 'Tested on our own data', 'The right application is in the top 3 for about 95% of topics, tested on our own 155-query set.'],
]

export function Trust() {
  return (
    <ul className="l-trust">
      {TRUST.map(([k, t, d], i) => (
        <Reveal key={k} delay={i * .12} as="li" className="l-trust-i">
          <span className="l-ico">{ICONS[k]}</span>
          <div><h3>{t}</h3><p>{d}</p></div>
        </Reveal>
      ))}
    </ul>
  )
}
