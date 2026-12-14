import React, { useEffect, useMemo, useRef, useState } from 'react'
import ForceGraph3D from 'react-force-graph-3d'
import * as THREE from 'three'
import { api } from '../api.js'
import { buildNode, setDim, makeStarfield, makeNebulae, makeBurst, makePulse, branchColor, appColor } from './u-objects.js'

class Boundary extends React.Component {
  state = { bad: false }
  static getDerivedStateFromError() { return { bad: true } }
  componentDidCatch(e) { console.warn('Universe disabled:', e) }
  render() { return this.state.bad ? <div className="universe static" /> : this.props.children }
}

function hasWebGL() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')) } catch { return false }
}

const reduceMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
const norm = (s) => (s || '').toLowerCase().trim()
const aid = (id) => (String(id).startsWith('A:') ? String(id) : 'A:' + id)

function Scene({ focus, newAppId, interactive, onNodeClick }) {
  const fgRef = useRef(null)
  const wrap = useRef(null)
  const tipRef = useRef(null)
  const [data, setData] = useState({ nodes: [], links: [] })
  const [size, setSize] = useState({ w: window.innerWidth, h: window.innerHeight })
  const [hover, setHover] = useState(null)
  const st = useRef({ dim: new Map(), pulse: new Set(), filter: null, focus: null, fx: [], flyUntil: 0, lastInput: 0, hl: new Set(), hlLinks: new Set(), focusActive: false })
  const nodesById = useRef(new Map())
  const prevPos = useRef(new Map())
  const cb = useRef(onNodeClick); cb.current = onNodeClick

  // fetch graph (also when records are edited/deleted elsewhere)
  const [bump, setBump] = useState(0)
  useEffect(() => { const f = () => setBump((n) => n + 1); window.addEventListener('apps:changed', f); return () => window.removeEventListener('apps:changed', f) }, [])
  useEffect(() => {
    let dead = false
    api.graph().then((g) => {
      if (dead || !g?.nodes) return
      const nodes = g.nodes.map((n) => { const o = { ...n }, p = prevPos.current.get(n.id); if (p) Object.assign(o, p); return o })
      const links = (g.edges || []).map((e) => ({ source: e.from, target: e.to, kind: e.kind, w: e.w }))
      nodesById.current = new Map(nodes.map((n) => [n.id, n]))
      setData({ nodes, links })
    }).catch(() => {})
    return () => { dead = true }
  }, [newAppId, bump])

  // keep positions for incremental refresh
  const snapshot = () => data.nodes.forEach((n) => { if (n.x != null) prevPos.current.set(n.id, { x: n.x, y: n.y, z: n.z }) })
  useEffect(() => () => snapshot())

  const linkEnds = (l) => [typeof l.source === 'object' ? l.source.id : l.source, typeof l.target === 'object' ? l.target.id : l.target]

  const computeDim = () => {
    const s = st.current, dim = new Map()
    const f = s.filter
    data.nodes.forEach((n) => {
      let v = 1
      if (f && f.length) {
        const bs = n.type === 'branch' ? [n.label] : n.type === 'topic' ? [n.branch] : n.branches || []
        if (!bs.some((b) => f.includes(b))) v = 0.1
      }
      if (s.focusActive && !s.hl.has(n.id)) v = Math.min(v, 0.08)
      dim.set(n.id, v)
    })
    s.dim = dim
  }

  const applyState = () => {
    const fg = fgRef.current; if (!fg) return
    computeDim()
    const s = st.current
    data.nodes.forEach((n) => { if (n.__threeObj) setDim(n.__threeObj, s.dim.get(n.id) ?? 1) })
    try { fg.refresh() } catch (e) { /* older versions: accessors re-read on next frame */ }
  }

  const flyTo = (pts, dist = 120) => {
    const fg = fgRef.current; if (!fg || !pts.length) return
    const c = new THREE.Vector3()
    pts.forEach((p) => c.add(new THREE.Vector3(p.x || 0, p.y || 0, p.z || 0)))
    c.multiplyScalar(1 / pts.length)
    const cam = fg.camera().position
    const dir = cam.clone().sub(c); if (dir.lengthSq() < 1) dir.set(0, 0.3, 1)
    dir.normalize()
    let spread = 0; pts.forEach((p) => { spread = Math.max(spread, c.distanceTo(new THREE.Vector3(p.x || 0, p.y || 0, p.z || 0))) })
    const d = dist + spread * 1.6
    st.current.flyUntil = performance.now() + 2200
    fg.cameraPosition({ x: c.x + dir.x * d, y: c.y + dir.y * d, z: c.z + dir.z * d }, c, reduceMotion() ? 0 : 1500)
  }

  const addFx = (fx, at) => {
    const fg = fgRef.current; if (!fg) return
    if (at) fx.obj.position.set(at.x || 0, at.y || 0, at.z || 0)
    fg.scene().add(fx.obj); st.current.fx.push(fx)
  }

  // scene setup: stars, fog, nebula, anim loop, resize
  useEffect(() => {
    const fg = fgRef.current; if (!fg) return
    const scene = fg.scene()
    scene.fog = new THREE.FogExp2(0x04090c, 0.0011)
    const stars = makeStarfield(), neb = makeNebulae()
    scene.add(stars, neb)
    try { fg.renderer().setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5)) } catch {}
    try { const ctl = fg.controls(); if (ctl) { ctl.addEventListener?.('start', () => { st.current.lastInput = performance.now() }) } } catch {}
    const onDown = () => { st.current.lastInput = performance.now() }
    window.addEventListener('pointerdown', onDown); window.addEventListener('wheel', onDown, { passive: true })
    let raf, last = performance.now(), ang = 0
    const loop = (t) => {
      raf = requestAnimationFrame(loop)
      const dt = Math.min(0.05, (t - last) / 1000); last = t
      const s = st.current, rm = reduceMotion()
      if (!rm) { stars.rotation.y += dt * 0.004; neb.rotation.y -= dt * 0.003 }
      // idle orbit
      if (!rm && !s.focusActive && t > s.flyUntil && t - s.lastInput > 3500) {
        const p = fg.camera().position, r = Math.hypot(p.x, p.z), a = Math.atan2(p.z, p.x) + dt * 0.04
        if (r > 1) { p.x = Math.cos(a) * r; p.z = Math.sin(a) * r; fg.camera().lookAt(fg.controls().target || new THREE.Vector3()) }
      }
      ang += dt
      s.fx = s.fx.filter((f) => { const alive = f.update(dt); if (!alive) { scene.remove(f.obj); f.dispose?.() } return alive })
      // pulses / spin
      nodesById.current.forEach((n, id) => {
        const o = n.__threeObj; if (!o) return
        o.children.forEach((c) => { if (c.userData.spin) c.rotation.z += dt * 1.2 })
        const k = s.pulse.has(id) && !rm ? 1.35 + Math.sin(ang * 5) * 0.25 : 1
        o.scale.setScalar(k)
      })
    }
    raf = requestAnimationFrame(loop)
    const onRes = () => setSize({ w: window.innerWidth, h: window.innerHeight })
    window.addEventListener('resize', onRes)
    const fgc = fg
    return () => {
      cancelAnimationFrame(raf); window.removeEventListener('resize', onRes)
      window.removeEventListener('pointerdown', onDown); window.removeEventListener('wheel', onDown)
      scene.remove(stars, neb); stars.geometry.dispose(); stars.material.dispose()
      try { fgc.pauseAnimation(); fgc.renderer().dispose() } catch {}
    }
  }, [])

  // forces
  useEffect(() => {
    const fg = fgRef.current; if (!fg || !data.nodes.length) return
    fg.d3Force('charge')?.strength((n) => (n.type === 'branch' ? -260 : -28))
    fg.d3Force('link')?.distance((l) => (l.kind === 'has' ? 55 : 95)).strength((l) => (l.kind === 'has' ? 0.5 : 0.08))
    fg.d3ReheatSimulation()
    const t = setTimeout(applyState, 150)
    return () => clearTimeout(t)
  }, [data])

  // focus
  useEffect(() => {
    const s = st.current, fg = fgRef.current
    s.fx.filter((f) => f.persist).forEach((f) => { f.persist = false; f.update = () => false })
    if (!focus || !fg) { s.focusActive = false; s.hl = new Set(); s.hlLinks = new Set(); s.pulse = new Set(); applyState(); return }
    const apps = (focus.appIds || []).map(aid).filter((i) => nodesById.current.has(i))
    const topic = data.nodes.find((n) => n.type === 'topic' && n.branch === focus.branch && (norm(n.label) === norm(focus.topic)))
      || data.nodes.find((n) => n.type === 'topic' && (!focus.branch || n.branch === focus.branch) && norm(focus.topic) && (norm(n.label).includes(norm(focus.topic)) || norm(focus.topic).includes(norm(n.label))))
    const hl = new Set(), hlLinks = new Set()
    if (focus.noMatch) { if (topic) hl.add(topic.id) }
    else {
      apps.forEach((a) => hl.add(a)); if (topic) hl.add(topic.id)
      const bn = topic ? 'B:' + topic.branch : focus.branch ? 'B:' + focus.branch : null
      if (bn && nodesById.current.has(bn)) hl.add(bn)
      data.links.forEach((l) => { const [a, b] = linkEnds(l); if (topic && a === topic.id && apps.includes(b)) hlLinks.add(a + '>' + b); if (bn && b === topic?.id && a === bn) hlLinks.add(a + '>' + b) })
    }
    s.hl = hl; s.hlLinks = hlLinks; s.focusActive = hl.size > 0
    s.pulse = focus.noMatch ? new Set() : new Set(apps)
    const pts = [...hl].map((i) => nodesById.current.get(i)).filter((n) => n && n.type !== 'branch' && n.x != null)
    if (pts.length) flyTo(pts, focus.noMatch ? 70 : 90)
    if (focus.noMatch && topic) { const p = makePulse(); p.persist = true; addFx(p, topic) }
    applyState()
  }, [focus?.nonce, focus, data])

  // new app burst
  useEffect(() => {
    if (!newAppId) return
    const t = setTimeout(() => {
      const n = nodesById.current.get(aid(newAppId))
      if (!n || n.x == null) return
      const col = '#' + appColor(n).getHexString()
      addFx(makeBurst(col, 1.2), n); setTimeout(() => addFx(makeBurst('#ffffff', 0.7), n), 350)
      flyTo([n], 110)
    }, 1500)
    return () => clearTimeout(t)
  }, [newAppId, data])

  // window events
  useEffect(() => {
    const onFilter = (e) => { st.current.filter = e.detail?.branches || null; applyState() }
    const onFly = (e) => { const n = nodesById.current.get(e.detail?.id); if (n && n.x != null) flyTo([n], 80) }
    window.addEventListener('universe:filter', onFilter); window.addEventListener('universe:fly', onFly)
    return () => { window.removeEventListener('universe:filter', onFilter); window.removeEventListener('universe:fly', onFly) }
  })

  // tooltip follow
  useEffect(() => {
    const mv = (e) => { const t = tipRef.current; if (t) { t.style.left = e.clientX + 14 + 'px'; t.style.top = e.clientY + 14 + 'px' } }
    window.addEventListener('mousemove', mv); return () => window.removeEventListener('mousemove', mv)
  }, [])

  const linkAlpha = (l) => {
    const [a, b] = linkEnds(l), d = st.current.dim
    return Math.min(d.get(a) ?? 1, d.get(b) ?? 1)
  }
  const isHL = (l) => { const [a, b] = linkEnds(l); return st.current.hlLinks.has(a + '>' + b) }
  const graphData = useMemo(() => data, [data])

  return (
    <div ref={wrap} className={'universe' + (interactive ? '' : ' static')} style={{ cursor: hover ? 'pointer' : 'grab' }}>
      <ForceGraph3D
        ref={fgRef}
        width={size.w} height={size.h}
        graphData={graphData}
        backgroundColor="rgba(0,0,0,0)"
        showNavInfo={false}
        enableNavigationControls={interactive}
        enablePointerInteraction={interactive}
        nodeThreeObject={buildNode}
        nodeThreeObjectExtend={false}
        nodeLabel={() => ''}
        nodeRelSize={4}
        linkOpacity={0.5}
        linkColor={(l) => {
          if (isHL(l)) return 'rgba(255,255,255,0.95)'
          const [a] = linkEnds(l), n = nodesById.current.get(a), al = 0.1 + 0.5 * linkAlpha(l) * (l.kind === 'match' ? 1 : 0.7)
          const c = new THREE.Color(n?.type === 'topic' ? branchColor(n.branch) : n?.type === 'branch' ? branchColor(n.label) : '#ffd9a0')
          return `rgba(${(c.r * 255) | 0},${(c.g * 255) | 0},${(c.b * 255) | 0},${al.toFixed(2)})`
        }}
        linkWidth={(l) => (isHL(l) ? 2.2 : l.kind === 'match' ? 0.7 : 0.35)}
        linkDirectionalParticles={(l) => (isHL(l) ? 6 : l.kind === 'match' && linkAlpha(l) > 0.5 ? 2 : 0)}
        linkDirectionalParticleWidth={(l) => (isHL(l) ? 3.6 : 1.4)}
        linkDirectionalParticleSpeed={(l) => (isHL(l) ? 0.012 : 0.005)}
        linkDirectionalParticleColor={(l) => (isHL(l) ? '#ffffff' : '#ffe2b0')}
        warmupTicks={40}
        cooldownTicks={260}
        d3VelocityDecay={0.3}
        onNodeHover={(n) => {
          setHover(n || null)
          const t = tipRef.current; if (t) t.style.display = n ? 'block' : 'none'
        }}
        onNodeClick={(n) => {
          if (!interactive) return
          cb.current?.(n)
          window.dispatchEvent(new CustomEvent('universe:select', { detail: n }))
          st.current.lastInput = performance.now()
          flyTo([n], 90)
        }}
        onEngineStop={() => {
          snapshot()
          if (!st.current.fitted && fgRef.current && data.nodes.length) {
            st.current.fitted = true
            try { fgRef.current.zoomToFit(reduceMotion() ? 0 : 1200, 60) } catch { /* ignore */ }
          }
        }}
      />
      <div ref={tipRef} className="tooltip" style={{ display: 'none' }}>
        {hover && (<><b style={{ color: hover.type === 'app' ? '#fff' : branchColor(hover.branch || hover.label) }}>{hover.label}</b>
          <div className="muted" style={{ fontSize: '.72rem' }}>{hover.type === 'app' ? `Application · ${(hover.branches || []).join(', ')}` : hover.type === 'topic' ? `Topic · ${hover.branch}` : 'Branch'}</div></>)}
      </div>
    </div>
  )
}

export default function Universe(props) {
  const ok = useMemo(hasWebGL, [])
  if (!ok) return <div className="universe static" />
  return <Boundary><Scene {...props} /></Boundary>
}
