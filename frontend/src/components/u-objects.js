import * as THREE from 'three'
import { BRANCH_COLORS } from '../api.js'

let _glow
export function glowTexture() {
  if (_glow) return _glow
  const c = document.createElement('canvas'); c.width = c.height = 128
  const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,.55)')
  gr.addColorStop(0.6, 'rgba(255,255,255,.12)'); gr.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128)
  _glow = new THREE.CanvasTexture(c)
  return _glow
}

export function glowSprite(color, scale, opacity = 0.8) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false }))
  s.scale.set(scale, scale, 1)
  return s
}

export function labelSprite(text, color = '#ffffff', size = 26) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 96
  const g = c.getContext('2d')
  g.font = `600 ${size * 1.6}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'
  g.shadowColor = color; g.shadowBlur = 18; g.fillStyle = '#fff'
  g.fillText(text, 256, 48)
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, depthTest: false }))
  s.scale.set(64, 12, 1); s.renderOrder = 10
  return s
}

export const branchColor = (b) => BRANCH_COLORS[b] || '#ffd9a0'

export function appColor(node) {
  const bs = (node.branches || []).map(branchColor)
  if (!bs.length) return new THREE.Color('#ffffff')
  const col = new THREE.Color(0, 0, 0)
  bs.forEach((b) => col.add(new THREE.Color(b)))
  col.multiplyScalar(1 / bs.length)
  return col.lerp(new THREE.Color('#ffffff'), 0.35)
}

export const isBridge = (n) => n.type === 'app' && (n.branches || []).length >= 3

export function buildNode(node) {
  const grp = new THREE.Group()
  if (node.type === 'branch') {
    const col = branchColor(node.label)
    grp.add(new THREE.Mesh(new THREE.SphereGeometry(9, 32, 24), new THREE.MeshBasicMaterial({ color: col, transparent: true })))
    const halo = new THREE.Mesh(new THREE.SphereGeometry(12, 24, 16), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false }))
    grp.add(halo, glowSprite(col, 70, 0.85))
    const l = labelSprite(node.label, col); l.position.set(0, 18, 0); grp.add(l)
  } else if (node.type === 'topic') {
    const col = branchColor(node.branch)
    grp.add(new THREE.Mesh(new THREE.SphereGeometry(1.5, 10, 8), new THREE.MeshBasicMaterial({ color: col, transparent: true })))
    grp.add(glowSprite(col, 11, 0.7))
  } else {
    const col = appColor(node), big = isBridge(node)
    const geo = big ? new THREE.IcosahedronGeometry(5.2, 0) : new THREE.OctahedronGeometry(3.6, 0)
    grp.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: col, transparent: true })))
    grp.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.5 })))
    grp.add(glowSprite(col, big ? 40 : 24, 0.9))
    if (big) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(9, 0.35, 8, 48), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.85 }))
      ring.rotation.x = Math.PI / 2.6; ring.userData.spin = true
      grp.add(ring)
    }
  }
  return grp
}

// per-object opacity multiplier
export function setDim(obj, f) {
  obj.traverse((o) => {
    const m = o.material
    if (!m) return
    if (m.userData.base == null) m.userData.base = m.opacity
    m.opacity = m.userData.base * f
    m.transparent = true
    m.visible = f > 0.01
  })
}

export function makeStarfield(n = 2600) {
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), tint = [new THREE.Color('#ffe2b0'), new THREE.Color('#7fe9df'), new THREE.Color('#ffffff'), new THREE.Color('#ffb27a')]
  for (let i = 0; i < n; i++) {
    const r = 900 + Math.random() * 2200, th = Math.random() * 6.283, ph = Math.acos(2 * Math.random() - 1)
    pos.set([r * Math.sin(ph) * Math.cos(th), r * Math.sin(ph) * Math.sin(th), r * Math.cos(ph)], i * 3)
    const c = tint[(Math.random() * tint.length) | 0]; const k = 0.4 + Math.random() * 0.6
    col.set([c.r * k, c.g * k, c.b * k], i * 3)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3))
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ size: 5, map: glowTexture(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, sizeAttenuation: true }))
  return pts
}

export function makeNebulae() {
  const grp = new THREE.Group()
  const cols = ['#19d3c5', '#ff8a1f', '#0e8f8a', '#ffb020', '#19d3c5', '#c2410c']
  cols.forEach((c, i) => {
    const s = glowSprite(c, 900 + Math.random() * 600, 0.1)
    s.material.fog = false
    const a = (i / cols.length) * 6.283
    s.position.set(Math.cos(a) * 900, (Math.random() - 0.5) * 500, Math.sin(a) * 900 - 200)
    grp.add(s)
  })
  return grp
}

// Expanding ring + particle burst. returns {obj, update(dt)->alive}
export function makeBurst(color = '#ffffff', big = 1) {
  const grp = new THREE.Group(), N = 70
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 64), new THREE.MeshBasicMaterial({ color, transparent: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }))
  const ring2 = ring.clone(); ring2.material = ring.material.clone(); ring2.rotation.x = Math.PI / 2
  const pos = new Float32Array(N * 3), vel = []
  for (let i = 0; i < N; i++) { const v = new THREE.Vector3().randomDirection().multiplyScalar((20 + Math.random() * 40) * big); vel.push(v) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ color, size: 4, map: glowTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }))
  const flash = glowSprite(color, 10, 1)
  grp.add(ring, ring2, pts, flash)
  let t = 0
  return {
    obj: grp,
    update(dt) {
      t += dt
      const p = Math.min(1, t / 1.8), e = 1 - Math.pow(1 - p, 3)
      ring.scale.setScalar(2 + e * 60 * big); ring2.scale.setScalar(2 + e * 45 * big)
      ring.material.opacity = ring2.material.opacity = (1 - p) * 0.9
      const a = g.attributes.position
      for (let i = 0; i < N; i++) a.setXYZ(i, vel[i].x * e * 1.6, vel[i].y * e * 1.6, vel[i].z * e * 1.6)
      a.needsUpdate = true
      pts.material.opacity = 1 - p
      flash.scale.setScalar(10 + e * 50); flash.material.opacity = (1 - p)
      return p < 1
    },
    dispose() { grp.traverse((o) => { o.geometry?.dispose(); o.material?.dispose() }) },
  }
}

// looping red pulse ring (no-match)
export function makePulse(color = '#ff4d5e') {
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 48), new THREE.MeshBasicMaterial({ color, transparent: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }))
  const s = glowSprite(color, 26, 0.9)
  const grp = new THREE.Group(); grp.add(ring, s)
  let t = 0
  return {
    obj: grp,
    update(dt) {
      t += dt; const p = (t % 1.6) / 1.6
      ring.scale.setScalar(3 + p * 22); ring.material.opacity = (1 - p) * 0.9
      s.scale.setScalar(22 + Math.sin(t * 5) * 5)
      ring.quaternion.copy(grp.parent?.quaternion || ring.quaternion)
      return true
    },
    dispose() { grp.traverse((o) => { o.geometry?.dispose(); o.material?.dispose() }) },
  }
}
