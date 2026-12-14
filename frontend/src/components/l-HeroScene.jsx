import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'

const BR = ['#ff6b2c', '#ffc233', '#19d3c5', '#4da3ff', '#7ddc4f', '#ff4d6d']
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const rnd = (a, b) => a + Math.random() * (b - a)
const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5

function glowTex() {
  const c = document.createElement('canvas'); c.width = c.height = 64
  const g = c.getContext('2d'); const r = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.25, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = r; g.fillRect(0, 0, 64, 64)
  return new THREE.CanvasTexture(c)
}
function streakTex() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 16
  const g = c.getContext('2d'); const r = g.createLinearGradient(0, 0, 256, 0)
  r.addColorStop(0, 'rgba(25,211,197,0)'); r.addColorStop(.5, 'rgba(255,240,210,1)'); r.addColorStop(1, 'rgba(255,90,31,0)')
  g.fillStyle = r; g.fillRect(0, 6, 256, 4)
  const v = g.createLinearGradient(0, 0, 0, 16); v.addColorStop(0, 'rgba(0,0,0,1)'); v.addColorStop(.5, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,1)')
  g.globalCompositeOperation = 'destination-out'; g.fillStyle = v; g.fillRect(0, 0, 256, 16)
  return new THREE.CanvasTexture(c)
}

function pts(positions, colors, size, tex, opacity = 1) {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  const m = new THREE.PointsMaterial({ size, map: tex, vertexColors: true, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true })
  return new THREE.Points(g, m)
}

function build(scene, tex, streak) {
  const A = new THREE.Color('#ffb020'), W = new THREE.Color('#ffe9c0')
  // (a) syllabus pages
  const sp = [], sc = []
  for (let p = 0; p < 3; p++) {
    for (let r = 0; r < 13; r++) {
      let x = -7
      while (x < 7) {
        const len = rnd(1, 3.2)
        for (let k = 0; k < len / .22 && x < 7; k++, x += .22) {
          const a = p * .5 - .5
          const y = 8 - r * 1.3 + gauss() * .03
          sp.push(x * Math.cos(a) + p * 3 - 3 + gauss() * .03, y, -3 - p * 5 - x * Math.sin(a))
          const c = A.clone().lerp(W, Math.random() * .5); sc.push(c.r, c.g, c.b)
        }
        x += rnd(.3, .6)
      }
    }
  }
  const syl = pts(new Float32Array(sp), new Float32Array(sc), .2, tex, .9); scene.add(syl)
  // starfield + dust
  const star = new Float32Array(2000 * 3), starC = new Float32Array(2000 * 3)
  for (let i = 0; i < 2000; i++) {
    star.set([rnd(-120, 120), rnd(-80, 80), rnd(-190, 40)], i * 3)
    const c = new THREE.Color(Math.random() < .7 ? '#bfe9e6' : '#ffd9a0'); starC.set([c.r, c.g, c.b], i * 3)
  }
  scene.add(pts(star, starC, .35, tex, .7))
  const dust = new Float32Array(400 * 3), dustC = new Float32Array(400 * 3).fill(.55)
  for (let i = 0; i < 400; i++) dust.set([rnd(-30, 30), rnd(-18, 18), rnd(-170, 30)], i * 3)
  const dustP = pts(dust, dustC, 1.4, tex, .16); scene.add(dustP)
  // (c) constellation
  const cons = new THREE.Group(); scene.add(cons)
  const mats = []; const planets = []; const centers = []
  const np = [], nc = [], lp = [], lc = []
  BR.forEach((hex, i) => {
    const col = new THREE.Color(hex), a = i * Math.PI / 3 + .3
    const ctr = new THREE.Vector3(Math.cos(a) * 15, Math.sin(a) * 9, -62 - (i % 2) * 10); centers.push(ctr)
    const nodes = []
    for (let k = 0; k < 140; k++) {
      const v = new THREE.Vector3(gauss(), gauss(), gauss()).multiplyScalar(5).add(ctr); nodes.push(v)
      np.push(v.x, v.y, v.z); nc.push(col.r, col.g, col.b)
    }
    for (let k = 0; k < 46; k++) {
      const t = k % 3 ? ctr : nodes[(Math.random() * 140) | 0], b = nodes[(Math.random() * 140) | 0]
      lp.push(t.x, t.y, t.z, b.x, b.y, b.z); lc.push(col.r, col.g, col.b, col.r, col.g, col.b)
    }
    const pm = new THREE.MeshBasicMaterial({ color: col, wireframe: true, transparent: true, opacity: .95 })
    const pl = new THREE.Mesh(i % 2 ? new THREE.OctahedronGeometry(1.5) : new THREE.IcosahedronGeometry(1.4, 0), pm)
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(.8, 0), new THREE.MeshBasicMaterial({ color: '#fff3d6', transparent: true }))
    const sm = new THREE.SpriteMaterial({ map: tex, color: col, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })
    const sprite = new THREE.Sprite(sm); sprite.scale.setScalar(11)
    pl.add(core, sprite); pl.position.copy(ctr); cons.add(pl); planets.push(pl); mats.push(pm, core.material, sm)
  })
  const nodesP = pts(new Float32Array(np), new Float32Array(nc), .42, tex, 1); cons.add(nodesP)
  const lg = new THREE.BufferGeometry()
  lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3)); lg.setAttribute('color', new THREE.Float32BufferAttribute(lc, 3))
  const lines = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: .35, blending: THREE.AdditiveBlending, depthWrite: false }))
  cons.add(lines)
  // (b) streams
  const N = 120, curves = [], lineMats = []
  centers.forEach((c, i) => {
    const s = i % 2 ? 1 : -1
    const cur = new THREE.CatmullRomCurve3([new THREE.Vector3(rnd(-3, 3), rnd(-3, 3), -6), new THREE.Vector3(s * 8, rnd(-7, 7), -24), new THREE.Vector3(c.x * .5 - s * 4, c.y * .8 + 3, -44), c.clone()])
    curves.push(cur)
    const lm = new THREE.LineBasicMaterial({ color: BR[i], transparent: true, opacity: .25, blending: THREE.AdditiveBlending, depthWrite: false })
    scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(cur.getPoints(60)), lm)); lineMats.push(lm)
  })
  const sPos = new Float32Array(6 * N * 3), sCol = new Float32Array(6 * N * 3)
  const off = Array.from({ length: 6 * N }, () => ({ t: Math.random(), v: rnd(.04, .09), j: [gauss() * .5, gauss() * .5, gauss() * .5] }))
  const streams = pts(sPos, sCol, .34, tex, 1); scene.add(streams)
  // (d) core / portal
  const portal = new THREE.Group(); portal.position.set(0, 0, -150); scene.add(portal)
  const cs = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: '#ffb36a', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false })); cs.scale.setScalar(46)
  const cw = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: '#ffffff', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false })); cw.scale.setScalar(14)
  const sk = new THREE.Sprite(new THREE.SpriteMaterial({ map: streak, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false })); sk.scale.set(160, 10, 1)
  const ring = new THREE.Mesh(new THREE.TorusGeometry(8, .12, 8, 100), new THREE.MeshBasicMaterial({ color: '#ffd27a', transparent: true }))
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(12, .06, 8, 100), new THREE.MeshBasicMaterial({ color: '#19d3c5', transparent: true }))
  portal.add(cs, cw, sk, ring, ring2)
  const portalMats = [cs.material, cw.material, sk.material, ring.material, ring2.material]
  // shooting stars
  const shoots = Array.from({ length: 3 }, () => {
    const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()])
    const m = new THREE.LineBasicMaterial({ color: '#fff3d6', transparent: true, opacity: 0, blending: THREE.AdditiveBlending })
    const l = new THREE.Line(g, m); scene.add(l); return { l, m, t: -rnd(0, 6), p: new THREE.Vector3(), d: new THREE.Vector3() }
  })
  return { syl, dustP, cons, mats, nodesP, lines, planets, curves, off, streams, N, lineMats, portal, portalMats, ring, ring2, cw, shoots, sk }
}

function frame(S, scene, cam, p, time, mouse, dt) {
  const e = p * p * (3 - 2 * p) * .35 + p * .65
  const cz = 28 - 150 * e
  cam.position.set(Math.sin(p * 6) * 3 + mouse.x * 2.2 + Math.sin(time * .2) * .6, Math.cos(p * 5) * 1.5 - mouse.y * 1.4 + Math.cos(time * .17) * .4, cz)
  cam.lookAt(Math.sin(p * 6 + 1) * 2, 0, cz - 30 - sstep(.7, 1, p) * 20)
  const a = 1 - sstep(.1, .35, p) * .8
  S.syl.material.opacity = .9 * a + .1
  S.syl.rotation.y = Math.sin(time * .15) * .03
  S.dustP.position.y = Math.sin(time * .1) * .8
  const cA = .25 + .75 * sstep(.1, .4, p)
  S.mats.forEach(m => { m.opacity = cA }); S.nodesP.material.opacity = cA; S.lines.material.opacity = .35 * cA
  S.planets.forEach((pl, i) => { pl.rotation.y = time * .4 + i; pl.rotation.x = time * .25; pl.scale.setScalar(1 + Math.sin(time * 1.5 + i) * .06) })
  const sA = .35 + .65 * sstep(.04, .2, p) * (1 - sstep(.6, .85, p) * .6)
  S.streams.material.opacity = sA; S.lineMats.forEach(m => { m.opacity = .08 + .22 * sA })
  const pos = S.streams.geometry.attributes.position, col = S.streams.geometry.attributes.color
  const am = new THREE.Color('#ffb020'), tmp = new THREE.Color(), v = new THREE.Vector3()
  S.off.forEach((o, k) => {
    o.t = ((o.t + o.v * dt * .6) % 1 + 1) % 1
    const ci = (k / S.N) | 0; S.curves[ci].getPoint(o.t, v)
    pos.setXYZ(k, v.x + o.j[0], v.y + o.j[1], v.z + o.j[2])
    tmp.copy(am).lerp(new THREE.Color(BR[ci]), sstep(.2, .9, o.t)); col.setXYZ(k, tmp.r, tmp.g, tmp.b)
  })
  pos.needsUpdate = col.needsUpdate = true
  const pa = sstep(.6, .95, p)
  S.portalMats.forEach(m => { m.opacity = .08 + .92 * pa })
  S.sk.scale.set(120 + 120 * pa, 6 + 8 * pa, 1)
  S.cw.scale.setScalar(10 + 8 * pa + Math.sin(time * 2) * .6)
  S.ring.rotation.z = time * .3; S.ring2.rotation.z = -time * .2; S.ring2.rotation.x = Math.sin(time * .3) * .3
  S.shoots.forEach(s => {
    s.t += dt
    if (s.t < 0) return
    if (!s.on || s.t > 1.2) {
      if (s.t > 1.2) { s.on = false; s.t = -rnd(2, 7); s.m.opacity = 0; return }
      s.on = true
      s.p.set(rnd(-40, 40) + cam.position.x, rnd(8, 30) + cam.position.y, cam.position.z - rnd(30, 90)); s.d.set(rnd(-1, -.4), rnd(-.5, -.2), 0).multiplyScalar(40)
    }
    const h = s.p.clone().addScaledVector(s.d, s.t), tl = h.clone().addScaledVector(s.d, -.12)
    const ar = s.l.geometry.attributes.position; ar.setXYZ(0, h.x, h.y, h.z); ar.setXYZ(1, tl.x, tl.y, tl.z); ar.needsUpdate = true
    s.m.opacity = Math.sin(Math.min(1, s.t / 1.2) * Math.PI) * .9
  })
}

export default function HeroScene({ progress, reduced }) {
  const ref = useRef(null)
  const [fail, setFail] = useState(false)
  useEffect(() => {
    const el = ref.current; let renderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
    } catch (e) { setFail(true); return }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5)); renderer.setClearColor(0x04090c, 0)
    el.appendChild(renderer.domElement)
    const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(0x04090c, .006)
    const cam = new THREE.PerspectiveCamera(58, 1, .1, 400)
    const tex = glowTex(), streak = streakTex(), S = build(scene, tex, streak)
    const size = () => { const w = el.clientWidth || innerWidth, h = el.clientHeight || innerHeight; renderer.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); if (reduced) draw(0, .016) }
    const mouse = { x: 0, y: 0 }, tm = { x: 0, y: 0 }
    const onMove = e => { tm.x = e.clientX / innerWidth * 2 - 1; tm.y = e.clientY / innerHeight * 2 - 1 }
    let time = 0, last = performance.now(), raf = 0, alive = true
    const draw = (p, dt) => { frame(S, scene, cam, p, time, mouse, dt); renderer.render(scene, cam) }
    const loop = now => {
      if (!alive) return
      const dt = Math.max(0, Math.min(.05, (now - last) / 1000)); last = now; time += dt
      mouse.x += (tm.x - mouse.x) * .04; mouse.y += (tm.y - mouse.y) * .04
      draw(Math.min(1, Math.max(0, progress.get())), dt)
      raf = requestAnimationFrame(loop)
    }
    const start = () => { if (!alive || raf) return; last = performance.now(); raf = requestAnimationFrame(loop) }
    const stop = () => { cancelAnimationFrame(raf); raf = 0 }
    const onVis = () => (document.hidden ? stop() : start())
    window.addEventListener('resize', size)
    size()
    if (reduced) { time = 3; draw(.3, .016) } else {
      window.addEventListener('pointermove', onMove); document.addEventListener('visibilitychange', onVis); start()
    }
    return () => {
      alive = false; stop()
      window.removeEventListener('resize', size); window.removeEventListener('pointermove', onMove); document.removeEventListener('visibilitychange', onVis)
      scene.traverse(o => { o.geometry?.dispose(); const m = o.material; (Array.isArray(m) ? m : m ? [m] : []).forEach(x => x.dispose()) })
      tex.dispose(); streak.dispose(); renderer.dispose(); renderer.domElement.remove()
    }
  }, [progress, reduced])
  return <div className="l-scene" ref={ref} aria-hidden="true">{fail && <div className="l-fallback" />}</div>
}
