// Everybody in the distance, drawn in a handful of calls however many there are. Also the stand-ins for a game without models of its own.
const paintOf = (T, o) => new T.MeshStandardMaterial({ roughness: 0.85, ...o })

// Several shapes become one, without the add-ons of three.js.
function merge(T, list) {
  const parts = list.map(g => (g.index ? g.toNonIndexed() : g)), out = new T.BufferGeometry()
  for (const name of ['position', 'normal']) { const a = new Float32Array(parts.reduce((s, g) => s + g.attributes[name].array.length, 0)); let i = 0; for (const g of parts) { a.set(g.attributes[name].array, i); i += g.attributes[name].array.length } out.setAttribute(name, new T.BufferAttribute(a, 3)) }
  return out
}
// A shape seen from the side ([z, y], the front is at -z) made `wide` metres wide, with soft edges.
function side(T, points, wide, soft = 0.06) {
  const s = new T.Shape(points.map(([z, y]) => new T.Vector2(-z, y)))
  return new T.ExtrudeGeometry(s, { depth: wide - soft * 2, bevelEnabled: true, bevelThickness: soft, bevelSize: soft * 0.6, bevelSegments: 2, curveSegments: 4 }).translate(0, 0, -wide / 2 + soft).rotateY(Math.PI / 2)
}
const shapes = {
  Hatchback: { wide: 1.78, axle: [-1.28, 1.28], body: [[-2.02, 0.32], [-2.06, 0.62], [-1.9, 0.8], [-1, 0.94], [1.9, 0.98], [2.02, 0.7], [2, 0.32]], glass: [[-1.05, 0.9], [-0.3, 1.38], [1.25, 1.4], [1.88, 0.95]], roof: [[-0.36, 1.37], [-0.2, 1.46], [1.2, 1.47], [1.4, 1.36]] },
  Sedan: { wide: 1.82, axle: [-1.38, 1.4], body: [[-2.26, 0.32], [-2.3, 0.6], [-2.1, 0.78], [-1.1, 0.92], [1.5, 0.96], [2.2, 0.92], [2.3, 0.65], [2.26, 0.32]], glass: [[-1.12, 0.88], [-0.36, 1.34], [0.95, 1.35], [1.68, 0.92]], roof: [[-0.42, 1.33], [-0.25, 1.42], [0.85, 1.42], [1.1, 1.31]] },
  Van: { wide: 2, axle: [-1.6, 1.7], body: [[-2.55, 0.36], [-2.6, 0.75], [-2.4, 1.05], [-1.75, 1.18], [-1.2, 2.02], [-0.9, 2.14], [2.45, 2.14], [2.58, 1.9], [2.6, 0.36]], glass: [[-1.86, 1.14], [-1.28, 1.98], [-0.35, 1.98], [-0.35, 1.2]], roof: null }
}
function carShape(T, s) {
  const wheel = (x, z) => new T.CylinderGeometry(0.33, 0.33, 0.22, 18).rotateZ(Math.PI / 2).translate(x, 0.33, z), van = !s.roof
  const paint = [side(T, s.body, s.wide)], dark = [side(T, s.glass, s.wide * (van ? 1.01 : 0.86), 0.05)]
  if (s.roof) paint.push(side(T, s.roof, s.wide * 0.8, 0.05))
  for (const x of [-1, 1]) for (const z of s.axle) dark.push(wheel(x * (s.wide / 2 - 0.1), z))
  return { paint: merge(T, paint), dark: merge(T, dark) }
}

export class Crowd {
  constructor(T, root, { people = 90, cars = 60 } = {}) {
    this.T = T; this.root = root; this.sets = []; this.phase = new Map(); this.time = 0
    const add = (geometry, most, material) => { const m = new T.InstancedMesh(geometry, material, most); m.setColorAt(0, new T.Color()); m.count = 0; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; root.add(m); const s = { m, most, n: 0 }; this.sets.push(s); return s }
    const limb = (r, l) => new T.CapsuleGeometry(r, l - r * 2, 3, 8).translate(0, -l / 2 + r * 0.5, 0), cloth = paintOf(T), skin = paintOf(T, { roughness: 0.6 }), dark = paintOf(T, { roughness: 0.3, metalness: 0.1 }), lacquer = paintOf(T, { roughness: 0.35, metalness: 0.25 })
    this.torso = add(merge(T, [new T.CapsuleGeometry(0.165, 0.32, 4, 12).scale(1.12, 1, 0.72).translate(0, 1.17, 0), new T.CylinderGeometry(0.055, 0.075, 0.12, 8).translate(0, 1.5, 0)]), people, cloth)
    this.hips = add(new T.CapsuleGeometry(0.15, 0.08, 3, 10).scale(1.05, 0.9, 0.78).translate(0, 0.9, 0), people, cloth)
    this.leg = add(merge(T, [limb(0.082, 0.86), new T.BoxGeometry(0.1, 0.08, 0.25).translate(0, -0.83, -0.05)]), people * 2, cloth)
    this.arm = add(limb(0.052, 0.62), people * 2, cloth)
    this.head = add(new T.SphereGeometry(0.112, 14, 10).scale(0.9, 1.12, 1).translate(0, 1.64, -0.01), people, skin)
    this.hair = add(new T.SphereGeometry(0.12, 14, 8, 0, 6.3, 0, 1.75).scale(0.93, 1.1, 1.02).translate(0, 1.655, 0.012), people, cloth)
    this.cars = new Map(Object.entries(shapes).map(([k, s]) => { const g = carShape(T, s); return [k, { paint: add(g.paint, cars, lacquer), dark: add(g.dark, cars, dark) }] })); this.cars.set('Tiny', this.cars.get('Hatchback'))
    this.lamp = add(new T.BoxGeometry(0.5, 0.11, 0.24), 24, new T.MeshBasicMaterial())
    this.A = new T.Matrix4(); this.B = new T.Matrix4(); this.C = new T.Color(); this.E = new T.Euler(0, 0, 0, 'YXZ'); this.Q = new T.Quaternion(); this.P = new T.Vector3(); this.S = new T.Vector3()
  }
  #put(s, color, matrix) { if (s.n >= s.most) return; s.m.setMatrixAt(s.n, matrix); s.m.setColorAt(s.n++, this.C.set(color)) }
  #joint(x, y, z, turn, lean = 0) { return this.B.compose(this.P.set(x, y, z), this.Q.setFromEuler(this.E.set(turn, 0, lean)), this.S.setScalar(1)).premultiply(this.A) }
  begin(dt) { this.time += dt; this.dt = dt; for (const s of this.sets) s.n = 0; if (this.phase.size > 400) this.phase.clear() }
  person(q, s) {
    const p = (this.phase.get(q.id) ?? 0) + (q.speed ?? 0) * this.dt * (q.speed > 3 ? 2.5 : 3.4); this.phase.set(q.id, p)
    const k = (q.tall ?? 1.75) / 1.76, down = q.does === 'down', w = Math.sin(p) * Math.min(0.85, (q.speed ?? 0) * 0.36), up = q.does === 'freeze', low = q.does === 'cower', call = q.does === 'call'
    this.A.compose(this.P.set(s.x, s.y + (down ? 0.16 : low ? -0.2 : 0), s.z), this.Q.setFromEuler(this.E.set(down ? -Math.PI / 2 : low ? -0.35 : 0, s.a, 0)), this.S.setScalar(k))
    this.#put(this.torso, q.top, this.A); this.#put(this.hips, q.bottom, this.A); this.#put(this.head, q.skin ?? '#c99a7c', this.A); this.#put(this.hair, q.hat ?? HAIR[(q.id.length * 7 + q.id.charCodeAt(q.id.length - 1)) % HAIR.length], this.A)
    this.#put(this.leg, q.bottom, this.#joint(-0.09, 0.9, 0, w)); this.#put(this.leg, q.bottom, this.#joint(0.09, 0.9, 0, -w))
    this.#put(this.arm, q.top, this.#joint(-0.225, 1.41, 0, up ? 2.8 : low ? 2.3 : -w, -0.07)); this.#put(this.arm, q.top, this.#joint(0.225, 1.41, 0, up ? 2.8 : low ? 2.3 : call ? 2.35 : w, 0.07))
  }
  car(c, s) {
    const g = this.cars.get(c.model) ?? this.cars.get('Hatchback'); this.A.compose(this.P.set(s.x, s.y, s.z), this.Q.setFromEuler(this.E.set(0, s.a, 0)), this.S.setScalar(1)); if (c.model === 'Tiny') this.A.scale(this.S.set(0.9, 1, 0.84))
    this.#put(g.paint, c.wreck ? '#1a1715' : c.color, this.A); this.#put(g.dark, '#121315', this.A)
    if (c.role !== 'civil') for (const x of [-1, 1]) this.#put(this.lamp, (this.time * 2.2 + (x + 1) / 4) % 1 < 0.5 ? '#6f95ff' : '#0d1a44', this.#joint(x * 0.27, c.model === 'Van' ? 2.24 : 1.5, 0.1, 0))
  }
  end() { for (const { m, n } of this.sets) { m.visible = n > 0; m.count = n; if (n) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true } } }
  dispose() { for (const { m } of this.sets) { this.root.remove(m); m.geometry.dispose(); m.material.dispose(); m.dispose() } }
}
const HAIR = ['#2b1d14', '#4a3120', '#77716a', '#15110f', '#8a6a42']
