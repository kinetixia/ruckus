// Puts a whole town into a three.js game that already runs: people, police, cars, prompts. The game keeps its player, camera and loop.
//   const ruckus = addRuckus(THREE, { scene, camera, player, town: await (await fetch('/town.json')).json() })
//   await ruckus.ready          (behind the loading screen, only matters with kimpact models)
//   every frame: ruckus.update(dt)
// `city` is a cobblecat map, `physics` a kimpact world. Each works without the other, and the town works without both.
import { Town } from './town.js'
import { TownView } from './three.js'
import { Hud } from './hud.js'
import { readScene } from './scene.js'
import { adoptCars } from './cobblecat.js'
import { kimpactModels } from './kimpact.js'
import { walker } from './walker.js'

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), size = { Van: [2, 2.1, 5.2], Tiny: [1.6, 1.5, 3.6] }

/**
 * player: the Object3D that walks, or a person of kimpact (`play.person(...)`), who is then hidden in cars, carried along and moved by itself. front: '-z' or '+z', the side its face is on (many downloaded characters look along +z).
 * town: the baked file, or left out to read the streets from the scene (`read` holds the options of readScene).
 * kimpact: { ...everything from kimpact/index.js, Look, PersonView } for its cars and people.
 * clothes: { top, bottom, hat } colours of the player. parked: how many cars to park when the map has none.
 * on: { enter(car, object), leave(spot), move(spot) }. `move` is called when the town puts the player somewhere else. A game whose player has a physics body moves that body there.
 */
export function addRuckus(THREE, options) { return new Ruckus(THREE, options) }

export class Ruckus {
  /**
   * @param {object} THREE
   * @param {{scene:object,camera:object,player:object,town?:object,kimpact?:object,lang?:string,[key:string]:any}} options
   */
  constructor(THREE, { scene, camera, player, front = '-z', town, read, city, physics, kimpact, look, detail = 0.45, clothes = {}, parked = 14, lang = 'en', money, hud = true, keys = true, on = {}, groundAt, person, car, rich, renderer, solid = 4, ...rest }) {
    if (!scene || !camera || !player) throw new Error('addRuckus needs scene, camera and player')
    if (player.walker) { if (!physics) throw new Error('A player from kimpact needs physics too'); player = walker(THREE, player, physics); player.read(); front = '-z' }
    Object.assign(this, { T: THREE, scene, camera, player, front, city, physics, on, solid, near: new Map(), moving: new Map(), fallen: new Map(), own: new Map(), input: { throttle: 0, brake: 0, steer: 0, handbrake: 0 }, off: [], news: [] })
    town ??= readScene(THREE, scene, { start: player.position, ...read, skip: [player.body?.view?.group ?? player, ...(read?.skip ?? [])] })
    this.town = town instanceof Town ? town : new Town({ seed: 1, ...town, ...rest })
    const t = this.town; this.ground = groundAt ?? (city ? (x, z) => city.groundAt(x, z)?.y ?? t.grid.height(x, z) : (x, z) => t.grid.height(x, z))
    this.yaw = new THREE.Vector3(); this.me = t.addPlayer({ ...clothes, ...(money !== undefined && { money }), x: player.position.x, z: player.position.z, a: this.#angle(player) })
    this.parked = city && (!t.cars.length || city.on) ? adoptCars(city, t) : null; if (!city && parked) t.parkCars(parked)
    if (kimpact) { this.kimpact = kimpact; look ??= new kimpact.Look(THREE, { detail }); const m = kimpactModels(THREE, { look, detail, where: p => this.#where(p), ...kimpact }); if (!person || !car) this.jobs = m.prepare; person ??= m.person; car ??= c => m.car(c, o => this.near.get(o.id)) }
    this.view = new TownView(THREE, scene, t, { groundAt: this.ground, renderer, rich, own: o => this.own.has(o.id) || !!this.parked?.own(o), person: person && (q => this.#thrown(q, person(q))), car })
    this.ready = this.#prepare()
    if (physics) { if (!physics.addCar || !kimpact) throw new Error('With physics, pass kimpact: { ...kimpact, Look, PersonView } too'); const ear = (n, e) => this.#hear(n, e); if (physics.ears) { physics.ears.add(ear); this.off.push(() => physics.ears.delete(ear)) } else { const was = physics.on; physics.on = (n, e) => { was?.(n, e); ear(n, e) }; this.off.push(() => { physics.on = was }) } }
    const hear = (n, f) => this.off.push(t.on(n, f)), mine = f => e => e.who === this.me.id && f(e)
    hear('entered', mine(e => { this.car = t.car(e.car); this.#seen(false); Object.assign(this.input, { throttle: 0, brake: 0, steer: 0, handbrake: 0 }); if (physics && !this.own.has(e.car)) { const p = this.#solid(this.car); p.state.occupants.driver ??= kimpact.newOccupant({ belted: true, airbag: p.card.airbag !== false, door: -1 }) } on.enter?.(this.car, this.own.get(e.car) ?? null) }))
    hear('left', mine(e => { const p = this.near.get(e.car), v = p?.body.linvel(); if (p) { p.input = { throttle: 0, brake: 0, steer: 0, handbrake: 1 }; delete p.state.occupants.driver } this.car = null; this.#seen(true); this.#move(e); if (v) player.fly?.(v); on.leave?.(e) }))
    // Right away, also when the game itself hurt the player between two frames.
    for (const n of ['patched', 'arrested']) hear(n, mine(e => { if (n === 'patched' && player.body) player.body.legs = 0; if (e.moved) this.#move(e) }))
    hear('wreck', e => { if (e.car === this.me.car) { t.leave(this.me); t.hurt(this.me, 60, 'fire') } })
    if (physics) { hear('struck', e => this.#throw(e)); hear('blast', e => physics.blast({ x: e.x, y: this.ground(e.x, e.z) + 0.6, z: e.z }, e.power * 1.5)) }
    this.hud = hud && typeof document !== 'undefined' ? new Hud(this, { lang, keys, ...(hud === true ? {} : hud) }) : null
  }

  // Good models take a moment to build. Until `ready` everybody is drawn with the simple figures, so the game may start at once or wait for it behind its loading screen.
  async #prepare() {
    if (!this.jobs) return this
    const { view } = this, { makePerson, makeCar } = view; view.makePerson = view.makeCar = null
    for (const job of this.jobs) { await new Promise(r => setTimeout(r, 0)); if (this.gone) return this; job() }
    Object.assign(view, { makePerson, makeCar }); return this
  }

  /** What the player can do right now, best first, at most `most`. Draw your own prompts from it if you pass hud: false. */
  offers(most = 3) { const seen = new Set(), { town: t, me } = this; return this.player.body?.down || t.doing(me) || (me.car && me.speed > 7) ? [] : t.offers(me).filter(o => (o.ready || (o.d < 2.6 && o.why !== 'busy')) && !seen.has(o.act) && seen.add(o.act)).slice(0, most) }
  /** Does the first offer, or the one you give. While something is going on it stops that instead. */
  act(offer = this.offers(1)[0]) { const { town: t, me } = this; if (t.doing(me)) { t.stop(me); return true } return !!offer?.ready && t.begin(me, offer) }
  /** Steering of the car the player sits in: throttle, brake, handbrake 0 to 1, steer -1 (left) to 1. Cars of your own you steer yourself. */
  drive(input) { Object.assign(this.input, input) }
  /** Makes a car of your own game real for the town: it can be stolen, seen, reported and burnt. You keep drawing and moving it. */
  addCar(object, { model = 'Hatchback', color = '#7d8286', front = '-z', ...rest } = {}) { const c = this.town.addCar({ ...rest, model, color, x: object.position.x, z: object.position.z, a: this.#angle(object, front) }); this.own.set(c.id, object); object.userData.ruckusFront = front; return c }
  removeCar(c) { this.own.delete(c.id); this.#soft(c.id); this.town.removeCar(c) }
  /** Keeps a walking player out of the cars and people of the town. Changes and returns the point. */
  pushOut(p, r = 0.3) {
    for (const c of this.town.cars) {
      const x = p.x - c.x, z = p.z - c.z; if (c.id === this.me.car || Math.abs(x) > 5 || Math.abs(z) > 5) continue
      const s = Math.sin(c.a), k = Math.cos(c.a), [w, , l] = this.#size(c), u = x * k - z * s, v = x * s + z * k, U = w / 2 + r, V = l / 2 + r
      if (Math.abs(u) >= U || Math.abs(v) >= V) continue
      const side = U - Math.abs(u) < V - Math.abs(v), nu = side ? Math.sign(u || 1) * U : u, nv = side ? v : Math.sign(v || 1) * V; p.x = c.x + nu * k + nv * s; p.z = c.z - nu * s + nv * k
    }
    return p
  }

  /** Call once per frame after your own movement and physics, before you render. */
  update(dt) {
    dt = Math.min(dt, 0.25); const { town: t, me, player } = this
    player.read?.(); if (player.body?.down && t.doing(me)) t.stop(me)
    if (this.car) this.#ride(dt); else { me.x = player.position.x; me.z = player.position.z; me.a = this.#angle(player) }
    for (const [id, o] of this.own) { const c = t.car(id); if (!c) { this.own.delete(id); continue } this.#set(c, o.position.x, o.position.z, this.#angle(o, o.userData.ruckusFront)); if (id === me.car) this.#follow(o.position) }
    if (this.physics) this.#together(dt)
    for (const f of this.news.splice(0)) f()
    if (player.body) player.body.health = me.health
    t.step(dt)
    if (!this.car && (me.x !== player.position.x || me.z !== player.position.z)) this.#move(me) // the town put the player elsewhere
    this.parked?.update(me); this.view.update(this.camera, dt); this.hud?.update(dt)
  }

  #angle(o, front = this.front) { const v = this.yaw.set(0, 0, front === '+z' ? 1 : -1).applyQuaternion(o.quaternion); return Math.atan2(-v.x, -v.z) }
  #set(c, x, z, a) { c.x = c.px = x; c.z = c.pz = z; c.a = c.pa = a }
  #size(c) { const k = this.kimpact?.cars[c.model]; return k ? [k.width, k.height, k.length] : size[c.model] ?? [1.8, 1.5, 4.3] }
  #follow({ x, y, z }) { this.player.position.set(x, y ?? this.ground(x, z), z); this.player.write?.() }
  #seen(on) { this.player.visible = on; this.player.sit?.(on ? null : this.near.get(this.car?.id) ?? this.car) }
  #move({ x, z }) { const y = this.ground(x, z); this.me.px = x; this.me.pz = z; this.player.position.set(x, y, z); this.player.write?.(); this.on.move?.({ x, y, z }) }
  // The player's car: from the physics, or a simple one that stays on the ground and out of walls.
  #ride(dt) {
    const c = this.car, p = this.near.get(c.id), i = this.input, go = c.fuel > 0 ? i.throttle : 0; if (this.own.has(c.id)) return
    if (p) { const s = p.input; s.steer += clamp(i.steer - s.steer, -dt * 4, dt * 4); s.throttle += clamp(go - s.throttle, -dt * 9, dt * 5); s.brake += clamp(i.brake - s.brake, -dt * 12, dt * 7); s.handbrake = i.handbrake; this.#follow(this.#where(p).position); return }
    const g = this.town.grid, v = (this.speed = c.id === this.rides ? this.speed : 0) + ((go * 6 - i.brake * (this.speed > 0.2 ? 11 : 4)) - this.speed * 0.12 - Math.sign(this.speed) * ((go ? 0.4 : 1.6) + 9 * i.handbrake)) * dt; this.rides = c.id
    this.speed = Math.abs(v) < 0.03 && !go && !i.brake ? 0 : clamp(v, -6, 32); const a = c.a - i.steer * clamp(this.speed / 5, -1, 1) * (1.5 / (1 + Math.abs(this.speed) * 0.05)) * dt, x = c.x - Math.sin(a) * this.speed * dt, z = c.z - Math.cos(a) * this.speed * dt, [w, , l] = this.#size(c)
    const hits = (x, z, a) => [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1]].some(([s, e]) => !g.free(x + Math.cos(a) * s * w * 0.45 + Math.sin(a) * e * l * 0.45, z - Math.sin(a) * s * w * 0.45 + Math.cos(a) * e * l * 0.45)) || this.town.cars.some(q => q !== c && Math.abs(q.x - x) < 5 && Math.abs(q.z - z) < 5 && [0.4, -0.4].some(e => [0.4, -0.4].some(f => Math.hypot(q.x + Math.sin(q.a) * l * e * 0.7 - x - Math.sin(a) * l * f * 0.7, q.z + Math.cos(q.a) * l * e * 0.7 - z - Math.cos(a) * l * f * 0.7) < 1.7)))
    if (!hits(x, z, a) || hits(c.x, c.z, c.a)) this.#set(c, x, z, a); else { if (Math.abs(this.speed) > 5) this.town.impact(x, z, Math.abs(this.speed) * 9, this.me); this.speed *= -0.25 }
    this.#follow({ x: c.x, z: c.z })
  }

  // With physics: a few parked cars around the player's car are solid ones that crumple. The rest of the traffic pushes like a solid block and costs next to nothing.
  #where(p) { return this.physics.where?.(p) ?? { position: p.body.translation(), rotation: p.body.rotation() } }
  #solid(c) { let p = this.near.get(c.id); if (p) return p; this.#still(c.id); p = this.physics.addCar(this.kimpact.cars[c.model] ?? this.kimpact.cars.Hatchback, { position: { x: c.x, y: this.ground(c.x, c.z) + 0.03, z: c.z }, angle: c.a, driver: false }); this.near.set(c.id, p); return p }
  #soft(id) { const p = this.near.get(id); if (p) { this.physics.remove(p); this.near.delete(id) } this.#still(id) }
  #still(id) { const k = this.moving.get(id); if (k) { this.physics.world.removeRigidBody(k); this.moving.delete(id) } }
  #together(dt) {
    const { town: t, me, physics, near, moving } = this, { R, world } = physics
    for (const c of t.cars) {
      if (this.own.has(c.id)) continue
      const far = Math.hypot(c.x - me.x, c.z - me.z), p = near.get(c.id), mine = c.id === me.car
      if (p && !mine && far > 45) { this.#soft(c.id); continue }
      if (p) {
        const b = physics.frame(p); if (b.p.y < this.ground(c.x, c.z) - 4) { const n = t.grid.nearest(c.x, c.z, 'car', 60); if (n >= 0) { p.body.setTranslation({ x: t.grid.x(n), y: this.ground(t.grid.x(n), t.grid.z(n)) + 0.8, z: t.grid.z(n) }, true); p.body.setLinvel({ x: 0, y: 0, z: 0 }, true) } continue }
        const on = t.grid.index(b.p.x, b.p.z) >= 0; this.#set(c, on ? b.p.x : c.x, on ? b.p.z : c.z, Math.atan2(b.z.x, b.z.z)); continue
      }
      if (this.car && far < 13 && c.role === 'civil' && !c.wreck && !c.driver && near.size <= this.solid) { this.#solid(c); continue }
      if (far > 32) { this.#still(c.id); continue }
      const s = t.shown(c), [w, h, l] = this.#size(c), y = this.ground(s.x, s.z) + h / 2 + 0.1; let k = moving.get(c.id)
      if (!k) { k = world.createRigidBody(R.RigidBodyDesc.kinematicVelocityBased().setTranslation(s.x, y, s.z).setRotation({ x: 0, y: Math.sin(s.a / 2), z: 0, w: Math.cos(s.a / 2) })); physics.describe(world.createCollider(R.ColliderDesc.cuboid(w / 2, h / 2 - 0.1, l / 2), k), { surface: 'Metal' }); moving.set(c.id, k); continue }
      // It moves with the speed the car has in the town, so that it hits others the way a moving car does, and drifts back to its place.
      const q = k.translation(), r = k.rotation(), was = k.userData ?? { x: s.x, z: s.z, a: s.a }, f = 1 / Math.max(dt, 1e-3), round = v => Math.atan2(Math.sin(v), Math.cos(v)), dx = s.x - q.x, dy = y - q.y, dz = s.z - q.z; k.userData = { x: s.x, z: s.z, a: s.a }
      if (Math.hypot(dx, dz) > 4) { k.setTranslation({ x: s.x, y, z: s.z }, true); k.setLinvel({ x: 0, y: 0, z: 0 }, true); continue }
      k.setLinvel({ x: (s.x - was.x) * f + dx * 8, y: dy * 8, z: (s.z - was.z) * f + dz * 8 }, true); k.setAngvel({ x: 0, y: round(s.a - was.a) * f + round(s.a - 2 * Math.atan2(r.y, r.w)) * 8, z: 0 }, true)
    }
    for (const id of [...near.keys(), ...moving.keys()]) if (!t.car(id)) this.#soft(id)
    for (const [id, b] of this.fallen) { const q = t.who(id), body = b.p.down?.parts.LowerTorso?.body; b.t += dt; if (q?.does === 'down' && body) { const p = body.translation(); if (t.grid.free(p.x, p.z)) { q.x = q.px = p.x; q.z = q.pz = p.z } } else if (!q || b.t > 1) { physics.remove(b.p); this.fallen.delete(id) } }
  }
  // The physics tells this in the middle of its step. The town hears it in `update`, because it may put the player somewhere else.
  #hear(name, e) {
    const { town: t, news } = this, mine = this.near.get(this.me.car), body = this.player.body, d = e?.harm?.damage
    if (name === 'crash' && e.at) { const { x, z } = e.at, force = e.g * 15; news.push(() => t.impact(x, z, force, this.me)) }
    if (name === 'hurt' && d && body && e.person === body) news.push(() => t.hurt(this.me, d, e.car ? 'car' : 'fall'))
    else if (name === 'hurt' && d && mine && e.car === mine && !e.person) news.push(() => t.hurt(this.me, Math.min(70, d * 0.8), 'crash'))
  }
  // Whoever is run over becomes a falling body for a while, and the town's person lies where that body came to rest.
  #throw(e) {
    const { town: t, physics } = this, q = t.who(e.person), c = t.car(e.car); if (!q || !c || this.fallen.size > 4) return
    const old = this.fallen.get(q.id); if (old) physics.remove(old.p)
    const p = physics.addPerson({ position: { x: q.x, y: this.ground(q.x, q.z) + 0.03, z: q.z }, angle: q.a }), v = Math.min(e.speed, 16) * 0.85
    physics.fall(p, { velocity: { x: -Math.sin(c.a) * v, y: 1 + v * 0.16, z: -Math.cos(c.a) * v }, stunned: 60 }); this.fallen.set(q.id, { p, t: 0 })
  }
  #thrown(q, v) {
    if (!this.physics || !v.view?.update) return v
    const plain = v.update
    v.update = (o, s, dt, far, pose) => { const b = this.fallen.get(q.id); if (!b) return plain.call(v, o, s, dt, far, pose); v.wear?.(o); v.view.from?.(far); v.group.position.set(0, 0, 0); v.group.rotation.set(0, 0, 0); v.view.update(b.p, dt) }
    return v
  }
  save() { return { ...this.town.save(), ...(this.parked && { parked: this.parked.save() }) } }
  /** Goes on from a saved game. The player is put where they stood. */
  load(data) {
    for (const id of [...this.near.keys(), ...this.moving.keys()]) this.#soft(id)
    for (const b of this.fallen.values()) this.physics.remove(b.p)
    this.fallen.clear(); this.town.load(data); this.parked?.load(data.parked); const id = this.me.id; this.me = this.town.players.find(p => p.id === id) ?? this.town.players[0]; this.car = this.town.car(this.me.car) ?? null; this.news.length = 0; this.#seen(!this.car)
    if (this.car && this.physics && !this.own.has(this.car.id)) { const p = this.#solid(this.car); p.state.occupants.driver ??= this.kimpact.newOccupant({ belted: true, door: -1 }) }
    if (this.car) this.#follow(this.car); else this.#move(this.me)
  }
  dispose() { this.gone = true; for (const f of this.off) f(); this.parked?.dispose(); if (this.physics) { for (const id of [...this.near.keys(), ...this.moving.keys()]) this.#soft(id); for (const b of this.fallen.values()) this.physics.remove(b.p) } this.view.dispose(); this.hud?.dispose() }
}
