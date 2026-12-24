// People and cars from kimpact for TownView, with the poses the town needs: hands up, on the phone, cowering.
//   import { Look, PersonView } from './kimpact/three.js'
//   import * as kimpact from './kimpact/index.js'
//   const models = kimpactModels(THREE, { look: new Look(THREE), PersonView, ...kimpact })
//   new TownView(THREE, scene, town, models)
const mul = (a, b) => ({ w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z, x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y, y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x, z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w }), about = (x, z = 0) => mul({ x: 0, y: 0, z: Math.sin(z / 2), w: Math.cos(z / 2) }, { x: Math.sin(x / 2), y: 0, z: 0, w: Math.cos(x / 2) })
// Angles: arms forward and up are positive, bending forward is negative.
const poses = {
  freeze: { LeftUpperArm: [2.5, -0.35], RightUpperArm: [2.5, 0.35], LeftLowerArm: [0.75], RightLowerArm: [0.75], UpperTorso: [0.06] },
  call: { RightUpperArm: [0.75, 0.25], RightLowerArm: [2.35, -0.25], Head: [-0.08, -0.16] },
  cower: { LowerTorso: [-0.35], UpperTorso: [-0.6], Head: [-0.35], LeftUpperArm: [2.1, -0.1], RightUpperArm: [2.1, 0.1], LeftLowerArm: [1.7], RightLowerArm: [1.7] },
  aim: { LeftUpperArm: [1.35, 0.32], RightUpperArm: [1.45, -0.12], LeftLowerArm: [0.25], RightLowerArm: [0.12] }, work: { LeftUpperArm: [0.95, 0.1], RightUpperArm: [0.95, -0.1], LeftLowerArm: [0.7], RightLowerArm: [0.7], UpperTorso: [-0.22] }
}
const TOP = '#010203', LOW = '#030201', SKIN = '#040102', slerp = (a, b, t) => { const s = a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w < 0 ? -1 : 1, q = { x: a.x + (b.x * s - a.x) * t, y: a.y + (b.y * s - a.y) * t, z: a.z + (b.z * s - a.z) * t, w: a.w + (b.w * s - a.w) * t }, l = Math.hypot(q.x, q.y, q.z, q.w); return { x: q.x / l, y: q.y / l, z: q.z / l, w: q.w / l } }

export function kimpactModels(THREE, { look, PersonView, stride, place, cars, deriveSpec, newCar, detail = 0.5, where = p => ({ position: p.body.translation(), rotation: p.body.rotation() }) }) {
  const T = THREE, hats = new Map(), bodies = [{ long: false, seed: 1, build: 1 }, { long: true, seed: 2, build: 0.93 }, { long: false, seed: 5, build: 1.12 }, { long: true, seed: 9, build: 1 }], hair = ['#2b1d14', '#5b3b22', '#77716a', '#15110f']
  const cap = color => { if (!hats.has(color)) hats.set(color, new T.MeshStandardMaterial({ color, roughness: 0.85 })); return hats.get(color) }, dome = new T.SphereGeometry(0.108, 20, 10, 0, 6.3, 0, 1.5), peak = new T.CylinderGeometry(0.1, 0.1, 0.012, 20, 1, false, Math.PI / 2, Math.PI).translate(0, 0, 0)
  const black = new T.MeshStandardMaterial({ color: '#101114', roughness: 0.4 }), handy = new T.BoxGeometry(0.035, 0.13, 0.075)
  /** A person who wears the colours the town knows about. `pose` and `wear` can be changed at any time. */
  function person(q) {
    const n = [...q.id].reduce((s, c) => (s * 31 + c.charCodeAt(0)) >>> 0, 7), shape = q.shape ?? (q.role === 'officer' ? 0 : (q.long ? 1 : 0) + (n % 2 ? 2 : 0)), view = new PersonView(look, { ...bodies[shape], hair: hair[(n >> 2) % 4 === 3 ? 3 : shape], skin: SKIN, top: TOP, bottom: LOW, detail }), k = (q.tall ?? 1.75) / 1.76, own = { [TOP]: null, [LOW]: null, [SKIN]: null }
    const sentinel = new Map([TOP, LOW, SKIN].map(c => [new T.Color(c).getHexString(), c]))
    for (const l of view.sets) for (const m of l) { const s = sentinel.get(m.material.color.getHexString()); if (s) m.material = own[s] ??= m.material.clone(); else if (![...sentinel.keys()].includes(m.material.color.getHexString()) && m.material.name === '') m.material = m.material }
    const head = view.bones[2], hat = new T.Group(), crown = new T.Mesh(dome, black), brim = new T.Mesh(peak, black); brim.position.set(0, 0.012, -0.085); crown.castShadow = true; hat.add(crown, brim); hat.position.set(0, 0.195, 0.004); hat.visible = false; head.add(hat)
    const phone = new T.Mesh(handy, black); phone.position.set(0.105, 0.115, -0.01); phone.visible = false; head.add(phone)
    let phase = n % 7, time = n % 9, mixed = {}, was = null
    const group = view.group; group.scale.setScalar(k)
    return { group, view, wear(o) { const key = o.top + o.bottom + o.hat; if (key === was) return; was = key; own[TOP]?.color.set(o.top); own[LOW]?.color.set(o.bottom); own[SKIN]?.color.set(o.skin ?? '#c99a7c'); hat.visible = !!o.hat; if (o.hat) crown.material = brim.material = cap(o.hat) },
      update(o, s, dt, far = 0, pose = poses[o.does] ? o.does : null) {
        this.wear(o); view.from(far); time += dt; phase += (o.speed ?? 0) * dt / k; phone.visible = pose === 'call'
        if (far > 60 && Math.floor(time * 60) % 3) return
        const p = stride({ speed: o.speed ?? 0, phase, time, height: 1.76 }), want = poses[pose] ?? {}
        for (const b of new Set([...Object.keys(want), ...Object.keys(mixed)])) { const m = (mixed[b] ??= { t: 0, q: null }); if (want[b]) { const g = about(want[b][0], want[b][1] ?? 0); m.q = m.q ? slerp(m.q, g, Math.min(1, dt * 9)) : g; m.t = Math.min(1, m.t + dt * 4.5) } else { m.t -= dt * 4.5; if (m.t <= 0) { delete mixed[b]; continue } } p.turns[b] = slerp(p.turns[b] ?? { x: 0, y: 0, z: 0, w: 1 }, m.q, m.t) }
        const down = o.does === 'down'
        group.position.set(s.x, s.y, s.z); group.rotation.set(0, s.a, 0)
        if (down) { group.rotation.set(-Math.PI / 2, s.a, 0, 'YXZ'); group.position.y += 0.14 }
        view.set(place(p, { x: 0, y: 0, z: 0 }, 0, 1.76))
      }, dispose() { for (const m of Object.values(own)) m?.dispose() } }
  }
  const lamp = { on: new T.MeshBasicMaterial({ color: '#5d86ff' }), off: new T.MeshStandardMaterial({ color: '#12224f', roughness: 0.2 }) }, stripe = { police: new T.MeshStandardMaterial({ color: '#17409c', roughness: 0.4 }), fire: new T.MeshStandardMaterial({ color: '#f1efe8', roughness: 0.4 }) }, burnt = new T.MeshStandardMaterial({ color: '#141210', roughness: 0.95 })
  /** `physical(c)` may return a kimpact car that already moves in the physics world. Then it is drawn from there. */
  function car(c, physical) {
    const card = cars[c.model] ?? cars.Hatchback, spec = deriveSpec(card), state = newCar(spec), view = look.car(spec, { color: c.color, detail }), group = view.group, lights = [], blue = c.role !== 'civil', roof = card.height - spec.comHeight, shade = { color: c.color }
    if (blue) { const base = new T.Mesh(new T.BoxGeometry(1.02, 0.05, 0.26), black); base.position.set(0, roof + 0.03, 0.1); group.add(base); for (const s of [-1, 1]) { const l = new T.Mesh(new T.CapsuleGeometry(0.062, 0.26, 6, 12).rotateZ(Math.PI / 2), lamp.off); l.position.set(s * 0.27, roof + 0.1, 0.1); group.add(l); lights.push(l) } for (const s of [-1, 1]) { const b = new T.Mesh(new T.BoxGeometry(0.012, 0.13, card.length * 0.56), stripe[c.role] ?? stripe.police); b.position.set(s * (card.width / 2 + 0.004), card.height * 0.42 - spec.comHeight, 0.12); group.add(b) } }
    let time = 0, roll = 0
    return { group, view, spec, update(c, s, dt, far) {
      time += dt; view.from(far)
      if (shade.color !== c.color && !c.wreck) { shade.color = c.color; const p = look.paint(c.color); for (const b of view.body) if (b.material === 'paint') b.mesh.material = p }
      if (c.wreck && !shade.burnt) { shade.burnt = true; for (const b of view.body) if (['paint', 'small', 'chrome', 'plate', 'eu', 'light', 'beam', 'red', 'glow', 'cloth', 'glass', 'cover'].includes(b.material)) { b.mesh.material = burnt; if (['glass', 'cover'].includes(b.material)) b.mesh.visible = false } }
      const p = physical?.(c)
      if (p) { const at = where(p); view.update(p.state, at.position, at.rotation, { ...p.input, lights: c.driver }) }
      else { roll += (c.v * dt) / spec.tire.radius; for (const w of state.wheels) { w.turn = roll; w.reach = w.mount.y + spec.comHeight - spec.tire.radius } view.update(state, { x: s.x, y: s.y + spec.comHeight, z: s.z }, { x: 0, y: Math.sin(s.a / 2), z: 0, w: Math.cos(s.a / 2) }, { brake: blue && c.v < 0.5 ? 1 : 0, lights: blue }) }
      if (c.siren > 0) view.lamps.front && (view.lamps.front.emissiveIntensity = c.siren > c.now && time * 2 % 1 < 0.5 ? 5 : 0.4)
      lights.forEach((l, i) => { l.material = (time * 2.2 + i * 0.5) % 1 < 0.5 ? lamp.on : lamp.off })
    } }
  }
  // The first body of each build and the first car of each model take long to make. Do these one by one while the game loads.
  const prepare = [...bodies.map((_, shape) => () => { const v = person({ id: 'x', shape, top: '#000000', bottom: '#000000' }); v.dispose() }), ...['Hatchback', 'Sedan', 'Van'].filter(m => cars[m]).map(m => () => look.model?.(deriveSpec(cars[m]), detail))]
  return { person, car, prepare }
}
