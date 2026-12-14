import { motion, useReducedMotion } from 'framer-motion'

export default function Reveal({ children, delay = 0, y = 34, as = 'div', className = '', ...rest }) {
  const reduce = useReducedMotion()
  const M = motion[as]
  return (
    <M className={className} {...rest}
      initial={reduce ? false : { opacity: 0, y, filter: 'blur(8px)' }}
      whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      viewport={{ once: true, margin: '0px 0px -12% 0px' }}
      transition={{ duration: 1, delay, ease: [.2, .7, .2, 1] }}>
      {children}
    </M>
  )
}
