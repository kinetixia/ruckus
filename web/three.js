// Draws a town with three.js: people, cars, pumps, fire, smoke, fuel on the ground, blue lights.
//   const view = new TownView(THREE, scene, town, { groundAt, ...models })
//   every frame after town.step(dt): view.update(camera, dt)
// `person(q)` and `car(c)` make your own models. Each returns { group, update(thing, spot, dt, distance), dispose() }.
// They are used for whoever is close (`rich`: { people: [metres, most], cars: [metres, most] }), simple figures drawn all at once
// stand in for the rest, and for everybody when there are no models. With kimpact in the game, use the models from ./kimpact.js.
import { Crowd } from './crowd.js'

export class TownView {
  /**
   * @param {any} THREE
   * @param {any} scene
   * @param {any} town
   * @param {{person?:Function,car?:Function,groundAt?:Function,pumps?:boolean,lights?:boolean,own?:Function,renderer?:object,rich?:object}} [options]
   */
  constructor(THREE, scene, town, { person, car, groundAt = (x, z) => town.grid.height(x, z), pumps = true, lights = true, own = () => false, renderer, rich } = {}) {
    Object.assign(this, { T: THREE, scene, town, groundAt, own }); const T = THREE
    this.makePerson = person; this.makeCar = car; this.rich = { people: [24, 10], cars: [28, 4], ...rich }; this.drawn = new Map(); this.time = 0
    this.root = new T.Group(); this.root.name = 'ruckus'; this.root.userData.ruckus = false; scene.add(this.root); this.crowd = new Crowd(T, this.root)
    const make = renderer?.isWebGPURenderer ? plainPuffs : puffs; this.flames = make(T, 420, true); this.smoke = make(T, 260, false); this.root.add(this.smoke.mesh, this.flames.mesh)
    this.pools = new Map(); this.pool = new T.MeshPhysicalMaterial({ color: '#15110d', roughness: 0.08, metalness: 0.2, iridescence: 1, iridescenceIOR: 1.6, transparent: true, opacity: 0.82, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }); this.disc = new T.CircleGeometry(1, 40).rotateX(-Math.PI / 2)
    this.glow = new T.PointLight('#ff8a3c', 0, 40, 1.6); this.root.add(this.glow); this.flash = 0
    this.water = new T.Mesh(new T.CylinderGeometry(0.05, 0.3, 1, 8, 1, true).translate(0, 0.5, 0), new T.MeshBasicMaterial({ color: '#dcecf2', transparent: true, opacity: 0.45, depthWrite: false })); this.water.visible = false; this.root.add(this.water)
    this.beacons = lights ? [new T.PointLight('#2f62ff', 0, 30, 1.7), new T.PointLight('#2f62ff', 0, 30, 1.7)] : []; this.root.add(...this.beacons)
    this.posts = new Map(); if (pumps) for (const p of town.pumps) { const g = pumpModel(T); g.position.set(p.x, groundAt(p.x, p.z), p.z); const q = town.byId.get(p.place); if (q?.face) g.rotation.y = Math.atan2(q.face[0], q.face[1]); this.root.add(g); this.posts.set(p.id, g) }
    this.off = town.on('blast', e => this.blast(e))
  }
  blast(e) { const y = this.groundAt(e.x, e.z); this.flash = 1; this.flashAt = { x: e.x, y: y + 2.5, z: e.z, k: e.power }; for (let i = 0; i < 70 * Math.min(2, e.power); i++) { const a = Math.random() * 6.28, up = Math.random(), v = (4 + 9 * Math.random()) * (0.6 + e.power * 0.25); this.flames.add(e.x, y + 0.5, e.z, Math.cos(a) * v * (1 - up * 0.6), 2 + up * v, Math.sin(a) * v * (1 - up * 0.6), 0.5 + Math.random() * 0.7, 0.9 + e.power * 0.6) } for (let i = 0; i < 45; i++) { const a = Math.random() * 6.28, v = 1 + 5 * Math.random(); this.smoke.add(e.x, y + 1, e.z, Math.cos(a) * v, 2 + 4 * Math.random(), Math.sin(a) * v, 3 + 4 * Math.random(), 2.4) } }
  sync(list, make, [near, most], plain, dt, eye, seen) {
    const close = []
    for (const o of list) {
      if (this.own(o)) continue
      const s = this.town.shown(o), d = Math.hypot(s.x - eye.x, s.z - eye.z), v = this.drawn.get(o.id); if (v) { seen.add(o.id); v.group.visible = false }
      if (d > 170) continue
      if (d < 70) s.y = this.groundAt(s.x, s.z)
      if (make && d < near + (v?.on ? 5 : 0)) close.push({ o, s, d, v }); else { if (v) v.on = false; plain(o, s) }
    }
    if (close.length > most) close.sort((a, b) => a.d - b.d - (a.v?.on ? 1.5 : 0) + (b.v?.on ? 1.5 : 0))
    let made = 0
    for (const [i, c] of close.entries()) {
      // New models are built one per frame, so that a crowd around the corner does not stop the game.
      if (i >= most || (!c.v && made++ > 0 && this.time > 0.5)) { if (c.v) c.v.on = false; plain(c.o, c.s); continue }
      let v = c.v; if (!v) { v = make(c.o); this.drawn.set(c.o.id, v); this.root.add(v.group); seen.add(c.o.id) }
      v.on = v.group.visible = true; v.update(c.o, c.s, dt, c.d)
    }
  }
  update(camera, dt) {
    const { town: t, T } = this, eye = camera.getWorldPosition((this.eye ??= new T.Vector3())), seen = new Set(); this.time += dt
    const w = this.crowd; w.begin(dt)
    this.sync(t.people, this.makePerson, this.rich.people, (o, s) => w.person(o, s), dt, eye, seen); this.sync(t.cars, this.makeCar, this.rich.cars, (o, s) => w.car(o, s), dt, eye, seen); w.end()
    for (const [id, v] of this.drawn) if (!seen.has(id)) { this.root.remove(v.group); v.dispose?.(); this.drawn.delete(id) }
    // Fire and smoke.
    let big = null
    for (const f of t.fires) { const y = this.groundAt(f.x, f.z), n = dt * f.size * 26, r = f.size * 0.75; if (!big || f.size > big.size) big = f; for (let i = n + Math.random(); i >= 1; i--) { const a = Math.random() * 6.28, d = Math.sqrt(Math.random()) * r; this.flames.add(f.x + Math.cos(a) * d, y + 0.1, f.z + Math.sin(a) * d, -Math.cos(a) * 0.5, 1.6 + 1.8 * Math.random() + f.size * 0.4, -Math.sin(a) * 0.5, 0.35 + 0.5 * Math.random(), 0.5 + f.size * 0.36) } for (let i = n * 0.22 + Math.random(); i >= 1; i--) this.smoke.add(f.x + (Math.random() - 0.5) * r, y + 1.4 + f.size * 0.7, f.z + (Math.random() - 0.5) * r, 0.5, 1.7 + Math.random(), 0.25, 3 + 3 * Math.random(), 0.9 + f.size * 0.55) }
    this.flames.step(dt, camera); this.smoke.step(dt, camera)
    this.flash = Math.max(0, this.flash - dt * 2.2); const at = this.flash > 0 ? this.flashAt : big && { x: big.x, y: this.groundAt(big.x, big.z) + 1.2, z: big.z }
    if (at) this.glow.position.set(at.x, at.y, at.z); this.glow.intensity = this.flash * 900 + (big ? big.size * 26 * (0.8 + 0.3 * Math.sin(this.time * 23) * Math.sin(this.time * 13.7)) : 0)
    // Fuel on the ground.
    for (const s of t.spills) { let m = this.pools.get(s.id); if (!m) { m = new T.Mesh(this.disc, this.pool); m.receiveShadow = true; this.pools.set(s.id, m); this.root.add(m) } m.position.set(s.x, this.groundAt(s.x, s.z) + 0.02, s.z); m.scale.setScalar(Math.max(0.05, s.size)) }
    for (const [id, m] of this.pools) if (!t.spills.some(s => s.id === id)) { this.root.remove(m); this.pools.delete(id) }
    for (const p of t.pumps) { const g = this.posts.get(p.id); if (g && p.gone && g.visible) g.visible = false }
    const hose = t.units.find(u => u.hose), truck = hose && t.car(hose.car); this.water.visible = !!truck
    if (truck) { const a = new T.Vector3(truck.x, this.groundAt(truck.x, truck.z) + 2.1, truck.z), b = new T.Vector3(hose.hose.x, this.groundAt(hose.hose.x, hose.hose.z) + 0.3, hose.hose.z), d = b.clone().sub(a); this.water.position.copy(a); this.water.scale.set(1, d.length(), 1); this.water.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()) }
    // Two real lights are enough for all blue lights in sight.
    const near = t.units.map(u => t.car(u.car)).filter(c => c && t.units.find(u => u.car === c.id).does !== 'patrol' && t.units.find(u => u.car === c.id).does !== 'leave').sort((a, b) => Math.hypot(a.x - eye.x, a.z - eye.z) - Math.hypot(b.x - eye.x, b.z - eye.z))
    this.beacons.forEach((l, i) => { const c = near[i], on = c && (this.time * 2.2 + i * 0.37) % 1 < 0.5; l.intensity = on ? 90 : 0; if (c) l.position.set(c.x, this.groundAt(c.x, c.z) + 2.3, c.z) })
  }
  dispose() { this.off(); this.scene.remove(this.root); for (const v of this.drawn.values()) v.dispose?.(); this.drawn.clear(); this.crowd.dispose() }
}

// Soft round sprites, drawn in one go.
function puffs(T, most, hot) {
  const g = new T.InstancedBufferGeometry(), quad = new T.PlaneGeometry(1, 1), at = new Float32Array(most * 4), info = new Float32Array(most * 2); g.index = quad.index; g.setAttribute('position', quad.attributes.position); g.setAttribute('uv', quad.attributes.uv)
  const A = new T.InstancedBufferAttribute(at, 4).setUsage(T.DynamicDrawUsage), I = new T.InstancedBufferAttribute(info, 2).setUsage(T.DynamicDrawUsage); g.setAttribute('spot', A); g.setAttribute('info', I); g.instanceCount = 0
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: hot ? T.AdditiveBlending : T.NormalBlending, vertexShader: 'attribute vec4 spot;attribute vec2 info;varying vec2 u;varying vec2 k;void main(){u=uv-.5;k=info;float s=sin(info.y*40.),c=cos(info.y*40.);vec4 p=viewMatrix*vec4(spot.xyz,1.);p.xy+=mat2(c,-s,s,c)*position.xy*spot.w;gl_Position=projectionMatrix*p;}',
    fragmentShader: `varying vec2 u;varying vec2 k;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}void main(){float d=length(u)*2.,q=n(u*5.+k.y*30.)*.6+n(u*11.+k.y*50.)*.4,a=smoothstep(1.,.15,d+q*.55);${hot ? 'vec3 c=mix(vec3(1.,.16,.02),vec3(1.,.78,.32),smoothstep(.75,.0,k.x+d*.5));gl_FragColor=vec4(c*1.15,a*smoothstep(1.,.45,k.x)*.42);' : 'gl_FragColor=vec4(vec3(.09,.085,.08)+.1*k.x,a*.55*smoothstep(1.,.3,k.x)*smoothstep(0.,.12,k.x));'}}` })
  const mesh = new T.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = hot ? 6 : 5
  let list = []
  return { mesh, add(x, y, z, vx, vy, vz, life, size) { if (list.length < most) list.push({ x, y, z, vx, vy, vz, life, size, t: 0, r: Math.random() }) }, step(dt, camera) {
    list = list.filter(p => (p.t += dt) < p.life); const e = camera.matrixWorld.elements
    for (const p of list) { const drag = Math.exp(-dt * (hot ? 1.6 : 0.5)); p.vx *= drag; p.vz *= drag; p.vy *= hot ? drag : 0.995; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.far = (p.x - e[12]) * -e[8] + (p.y - e[13]) * -e[9] + (p.z - e[14]) * -e[10] }
    if (!hot) list.sort((a, b) => b.far - a.far)
    list.forEach((p, i) => { const k = p.t / p.life; at.set([p.x, p.y, p.z, p.size * (hot ? 1.1 - 0.5 * k : 0.7 + 1.9 * k)], i * 4); info.set([k, p.r], i * 2) }); A.needsUpdate = I.needsUpdate = true; g.instanceCount = list.length
  } }
}

// The same without a shader of its own, for WebGPURenderer. Sprites cannot fade one by one there, so they shrink away.
function plainPuffs(T, most, hot) {
  const n = 64, px = new Uint8Array(n * n * 4); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const d = Math.hypot(i - n / 2 + 0.5, j - n / 2 + 0.5) / (n / 2), a = Math.max(0, 1 - d) ** 1.5; px.set([255, 255, 255, a * 255], (j * n + i) * 4) }
  const map = new T.DataTexture(px, n, n); map.magFilter = map.minFilter = T.LinearFilter; map.needsUpdate = true
  const mesh = new T.InstancedMesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, opacity: hot ? 0.8 : 0.5, blending: hot ? T.AdditiveBlending : T.NormalBlending }), most), M = new T.Matrix4(), P = new T.Vector3(), Z = new T.Vector3(), C = new T.Color(); mesh.setColorAt(0, C); mesh.count = 0; mesh.frustumCulled = false; mesh.renderOrder = hot ? 6 : 5
  let list = []
  return { mesh, add(x, y, z, vx, vy, vz, life, size) { if (list.length < most) list.push({ x, y, z, vx, vy, vz, life, size, t: 0 }) }, step(dt, camera) {
    list = list.filter(p => (p.t += dt) < p.life)
    list.forEach((p, i) => { const k = p.t / p.life, drag = Math.exp(-dt * (hot ? 1.6 : 0.5)); p.vx *= drag; p.vz *= drag; p.vy *= hot ? drag : 0.995; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const s = p.size * (hot ? 1.1 * (1 - k) : (0.7 + 1.9 * k) * Math.min(1, (1 - k) * 3)); M.compose(P.set(p.x, p.y, p.z), camera.quaternion, Z.setScalar(Math.max(s, 1e-3))); mesh.setMatrixAt(i, M); mesh.setColorAt(i, hot ? C.setRGB(1, 0.7 - 0.5 * k, 0.25 * (1 - k)) : C.setRGB(0.1, 0.095, 0.09)) })
    mesh.count = list.length; mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true
  } }
}

export function pumpModel(T) {
  const g = new T.Group(), M = (color, o) => new T.MeshStandardMaterial({ color, roughness: 0.5, ...o }), add = (geo, mat, x, y, z) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m }, B = (x, y, z) => new T.BoxGeometry(x, y, z), body = M('#eceae4', { roughness: 0.35 }), band = M('#d6246e', { roughness: 0.3 }), dark = M('#191a1d', { roughness: 0.25 })
  add(B(2.6, 0.16, 1.1), M('#a9a69e', { roughness: 0.95 }), 0, 0.08, 0); add(B(0.95, 1.55, 0.5), body, 0, 0.94, 0); add(B(0.99, 0.34, 0.54), band, 0, 1.88, 0); add(B(0.97, 0.12, 0.52), band, 0, 0.3, 0)
  for (const s of [-1, 1]) {
    add(B(0.62, 0.32, 0.02), dark, 0, 1.42, s * 0.255); add(B(0.5, 0.1, 0.01), new T.MeshBasicMaterial({ color: '#ffc36b' }), 0, 1.47, s * 0.268)
    for (const [i, c] of ['#1f8f4d', '#26272b', '#e0a51d'].entries()) { const x = -0.28 + i * 0.28; add(B(0.12, 0.26, 0.12), M(c), x, 0.98, s * 0.3); const path = new T.CatmullRomCurve3([[x, 0.9, 0.34], [x + 0.05, 0.42, 0.5], [x + 0.14, 0.5, 0.42], [x + 0.16, 1.2, 0.27]].map(p => new T.Vector3(p[0], p[1], p[2] * s))); add(new T.TubeGeometry(path, 18, 0.018, 7), dark, 0, 0, 0) }
  }
  for (const x of [-1.15, 1.15]) add(new T.CylinderGeometry(0.06, 0.06, 0.9, 14), M('#e0a51d', { metalness: 0.2 }), x, 0.55, 0)
  return g
}
