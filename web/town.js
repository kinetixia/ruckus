// The living town: time, people, offers and everything the mechanics share. It draws nothing and needs no engine.
//   const town = new Town({ grid, places })
//   const me = town.addPlayer({ x, z })
//   every frame: me.x = ..., me.z = ..., me.a = ...; town.step(dt); town.offers(me)
// Metres, seconds, y up. An angle `a` looks along (-sin a, -cos a), so 0 looks along -z.
import { Grid } from './grid.js'
import { gap, turnTo } from './geo.js'
import { readPlaces, kinds, isOpen, inside } from './places.js'
import { plan, quietPlaces, links } from './fit.js'
import { acts } from './acts.js'
import { crowd, stepPeople, react, saw, notice } from './people.js'
import { stepPolice, openCase, know, knownLook, ground } from './police.js'
import { stepFire, impact, ignite } from './fire.js'

const TICK = 0.1

const defaults = {
  crowd: 1, people: 46, near: 75, minutesPerSecond: 1, police: 1, shopRest: 10, wounds: true, bust: true,
  paints: ['#7d1f22', '#1f3350', '#b9bcbd', '#17181a', '#e6e5df', '#3d4a3a', '#6d2b1f', '#5b6770', '#c9a227', '#2f6f73']
}

export class Town {
  /** @param {{grid?:object,places?:object[]|object,rules?:object,seed?:number,hour?:number,day?:number,set?:object,like?:Town,study?:object}} [options] */
  constructor({ grid, places = [], rules = {}, seed = 1, hour = 14, day = 2, set = {}, like = null, study = null } = {}) {
    if (like) { grid = like.grid; rules = like.rules } // the same town once more, without working it all out again
    this.grid = grid instanceof Grid ? grid : grid.kind instanceof Uint8Array ? new Grid(grid) : Grid.load(grid)
    this.rules = rules; this.set = { ...defaults, ...(rules.set ?? {}), ...set }
    if (like) for (const k of ['places', 'skipped', 'plan', 'byId', 'fits', 'quiet', 'gates', 'stations', 'wide', 'squares']) this[k] = like[k]
    else if (study) this.known(study)
    else this.study(places)
    if (!this.grid.ready) this.warm()
    this.grid.busy.fill(0); this.off = new Set(rules.off ?? []); this.ears = new Map()
    // Everything below is plain data and goes into a saved game.
    this.seed = seed >>> 0 || 1; this.time = 0; this.rest = 0; this.hour = hour; this.day = day; this.last = 0
    this.players = []; this.people = []; this.cars = []; this.units = []; this.cases = []; this.fires = []; this.spills = []; this.pumps = []; this.stashes = []; this.memory = {}; this.running = []; this.plans = []; this.patrolAt = 20; this.crowdAt = 0; this.fireCall = null
    for (const p of this.places) if (p.kind === 'fuel') this.addPumps(p)
  }

  study(places) {
    const read = readPlaces(places, this.rules)
    this.places = [...read.places, ...(this.rules.quiet === false ? [] : quietPlaces(this.grid, read.places))]; this.skipped = read.skipped
    this.plan = plan(this.grid, this.places, this.rules); this.gates = this.grid.gates(); this.index()
  }
  /** Works out while the game loads what would otherwise make the first chase stutter. */
  warm() {
    const g = this.grid; g.zones('foot'); g.zones('car'); ground(this); g.ready = true
    const far = this.places.filter(p => !p.squares), a = this.gates.map(n => ({ x: g.x(n), z: g.z(n) }))
    for (let i = 0; i < 12 && far.length > 1; i++) g.path(far[(i * 7) % far.length], far[(i * 13 + 1) % far.length], i % 2 ? 'run' : 'walk')
    for (let i = 0; i < 6 && a.length > 1; i++) g.path(a[i % a.length], a[(i + 1 + (i >> 1)) % a.length], 'car')
  }
  // Places by squares of 32 m, so that a city of ten thousand places costs no more in a frame than a street.
  around({ x, z }, r) {
    const out = []; for (let i = Math.floor((x - r) / 32); i <= Math.floor((x + r) / 32); i++) for (let j = Math.floor((z - r) / 32); j <= Math.floor((z + r) / 32); j++) for (const n of this.squares.get(i * 65536 + j) ?? []) out.push(n)
    return out.sort((a, b) => a - b).map(n => this.places[n]).filter(p => Math.abs(p.x - x) < r && Math.abs(p.z - z) < r)
  }
  index() { this.squares = new Map(); this.places.forEach((p, n) => { const k = Math.floor(p.x / 32) * 65536 + Math.floor(p.z / 32); if (!this.squares.has(k)) this.squares.set(k, []); this.squares.get(k).push(n) }); this.byId = new Map(this.places.map(p => [p.id, p])); this.fits = new Map(this.plan.list.map(f => [f.place + '/' + f.act, f])); this.quiet = new Set(this.places.flatMap(p => p.squares ?? [])); this.stations = this.places.filter(p => p.kind === 'police') }
  /** The whole town as plain data for a file. `new Town(file)` and all commands read it. */
  file(name = 'Town') {
    const places = this.places.filter(p => !p.squares).map(p => ({ id: p.id, kind: p.kind, at: [p.x, p.y, p.z].map(v => +v.toFixed(2)), ...(p.face && { facing: p.face.map(v => +v.toFixed(3)) }), ...(p.times && { hours: p.times }), source: p.source, ...(p.ring && { ring: p.ring }), ...(p.head && { head: p.head }) }))
    return { format: 'ruckus-town', version: 1, name, grid: this.grid.save(), places, rules: this.rules, study: this.notes() }
  }
  /** What `study` found out, for a file, so that a game does not work it out again at every start. */
  notes() { const runs = l => { const out = []; for (const n of [...l].sort((a, b) => a - b)) { if (out.length && out.at(-2) + out.at(-1) === n) out[out.length - 1]++; else out.push(n, 1) } return out }; return { places: this.places.map(p => (p.squares ? { ...p, squares: runs(p.squares) } : p)), plan: this.plan, gates: this.gates } }
  known(s) { this.skipped = []; this.plan = s.plan; this.gates = s.gates; this.places = s.places.map(p => { if (!p.squares) return p; const squares = []; for (let i = 0; i < p.squares.length; i += 2) for (let k = 0; k < p.squares[i + 1]; k++) squares.push(p.squares[i] + k); return { ...p, squares } }); this.index() }

  // Events. `on('*')` hears all of them.
  on(name, fn) { if (!this.ears.has(name)) this.ears.set(name, new Set()); this.ears.get(name).add(fn); return () => this.ears.get(name).delete(fn) }
  tell(name, data = {}) { const e = { name, time: this.time, ...data }; for (const f of this.ears.get(name) ?? []) f(e); for (const f of this.ears.get('*') ?? []) f(e) }

  // Chance comes from the seed, so the same seed and the same moves give the same story.
  rnd() { this.seed = (this.seed + 0x6d2b79f5) >>> 0; let t = this.seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
  pick(list) { return list[Math.floor(this.rnd() * list.length)] }
  name(kind) { return `${kind}-${++this.last}` }
  plate() { const L = 'ABCDEFGHJKLMNPRSTUWXYZ'; return `R${this.pick(L)}${this.pick(L)} ${Array.from({ length: 5 }, (_, i) => (i < 4 ? Math.floor(this.rnd() * 10) : this.pick(L))).join('')}` }

  addPlayer(o = {}) {
    const me = { id: o.id ?? this.name('player'), role: 'player', x: o.x ?? 0, z: o.z ?? 0, a: o.a ?? 0, top: o.top ?? '#8a3b2a', bottom: o.bottom ?? '#2b3038', hat: o.hat ?? null, lining: o.lining ?? '#5e6a58', mask: false, turned: false, money: o.money ?? 80, loot: [], parcel: null, health: 100, car: null, lastCar: null, speed: 0, held: 0, does: 'free' }
    me.px = me.x; me.pz = me.z; this.players.push(me); return me
  }
  addCar(o = {}) {
    const c = { id: o.id ?? this.name('car'), role: o.role ?? 'civil', model: o.model ?? 'Hatchback', color: o.color ?? this.pick(this.set.paints), plate: o.plate ?? this.plate(), x: o.x ?? 0, z: o.z ?? 0, a: o.a ?? 0, v: 0, locked: o.locked ?? true, guarded: o.guarded ?? this.rnd(), fuel: o.fuel ?? 0.25 + 0.7 * this.rnd(), driver: null, hot: false, stolen: false, health: 100, heat: 0, wreck: false }
    c.px = c.x; c.pz = c.z; c.pa = c.a; this.cars.push(c); this.stands(c, 1); return c
  }
  removeCar(c) { const i = this.cars.indexOf(c); if (i < 0) return; if (!c.driver) this.stands(c, -1); this.cars.splice(i, 1) }
  addPumps(p, spots) { for (const [i, s] of (spots ?? this.rules.pumps?.[p.id] ?? [this.besideRoad(p)]).entries()) this.pumps.push({ id: `${p.id}/pump-${i + 1}`, place: p.id, x: s.x ?? s[0], z: s.z ?? s[1], leak: 0, heat: 0, gone: false }) }
  besideRoad(p) { const n = this.grid.nearest(p.x, p.z, 'car', 25), g = this.grid; return n < 0 ? { x: p.x, z: p.z } : { x: (g.x(n) + p.x) / 2, z: (g.z(n) + p.z) / 2 } }
  /** Fills car parks and kerbs with parked cars. Give your own cars with addCar instead if the map has them. */
  parkCars(count = 14) {
    const g = this.grid, lots = this.places.filter(p => p.kind === 'parking'), kerb = []
    for (let n = 0; n < g.kind.length; n++) if (g.kind[n] === 2 && g.toll(n, 'car') && [1, -1, g.w, -g.w].some(d => g.kind[n + 2 * d] === 1)) kerb.push(n)
    for (let i = 0, tries = 0; i < count && tries < count * 30; tries++) {
      const lot = lots.length && this.rnd() < 0.6 ? this.pick(lots) : null, n = lot ? g.nearest(lot.x + (this.rnd() - 0.5) * 24, lot.z + (this.rnd() - 0.5) * 24, 'car', 10) : kerb.length ? this.pick(kerb) : -1
      if (n < 0) continue
      // Close to the kerb, and only where another car still gets past.
      const a = this.along(g.x(n), g.z(n)), side = s => { let d = 0; while (d < 12 && g.kind[g.index(g.x(n) + Math.cos(a) * s * d, g.z(n) - Math.sin(a) * s * d)] === 2) d += 0.5; return d }, r = side(1), l = side(-1), to = r < l ? r - 1.3 : 1.3 - l
      if (!lot && r + l < 6.5) continue
      const x = g.x(n) + (lot ? 0 : Math.cos(a) * to), z = g.z(n) - (lot ? 0 : Math.sin(a) * to)
      if (this.cars.some(c => Math.hypot(c.x - x, c.z - z) < 6) || this.pumps.some(p => Math.hypot(p.x - x, p.z - z) < 7)) continue
      this.addCar({ x, z, a: a + (!lot && r >= l ? Math.PI : 0) }); i++
    }
  }
  /** The direction in which a road runs at a point. */
  along(x, z) { let best = 0, far = -1; for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 8, run = s => { let d = 0; while (d < 24) { const n = this.grid.index(x - Math.sin(a) * s * (d + 1), z - Math.cos(a) * s * (d + 1)); if (n < 0 || this.grid.kind[n] !== 2) break; d++ } return d }, l = run(1) + run(-1); if (l > far) { far = l; best = a } } return best }

  // Parked cars make a square harder to drive over.
  stands(c, by) { if (c.role !== 'civil') return; const g = this.grid; for (let dx = -2; dx <= 2; dx += 0.5) for (let dz = -2; dz <= 2; dz += 0.5) { const n = g.index(c.x + dx, c.z + dz); if (n >= 0) g.busy[n] = Math.max(0, g.busy[n] + by) } }

  // Small questions the mechanics ask.
  car(id) { return id ? this.cars.find(c => c.id === id) : undefined }
  who(id) { return this.players.find(p => p.id === id) ?? this.people.find(p => p.id === id) }
  recall(id) { return (this.memory[id] ??= {}) }
  openNow(p) { return isOpen(p, this.day, this.hour) }
  quietAt(o) { return this.quiet.has(this.grid.index(o.x, o.z)) }
  price(v, p) { return this.openNow(p) ? v : v * 1.6 }
  behind(me, q) { const d = gap(me, q); if (d < 0.05) return true; return (-Math.sin(q.a) * (me.x - q.x) - Math.cos(q.a) * (me.z - q.z)) / d < 0.25 }
  contact(me) { return this.cases.some(c => c.who === me.id && c.state === 'chase') }
  wantedBy(me) { return this.cases.find(c => c.who === me.id && c.state !== 'cold') ?? null }
  /** 0 to 5, what most games show as stars. It falls to 0 once nobody looks for the player any more. */
  heat(me) { const c = this.wantedBy(me); return !c ? 0 : c.state === 'chase' ? c.level : c.state === 'wanted' ? 0 : Math.max(1, c.level - 1) }
  knownHere(p, me) { const m = this.memory[p.id]; return !!m?.looks?.some(l => knownLook(l, me) >= 1) }

  // What the mechanics do to the player and the town.
  earn(me, sum, from) { me.money += sum; if (sum) this.tell('money', { who: me.id, sum, from }) }
  loot(me, what, value, from) { me.loot.push({ what, value, from: from.id, hot: true }); this.tell('loot', { who: me.id, what, value }) }
  dress(me, look) {
    Object.assign(me, look)
    // Whoever watches you change knows the new look too.
    const seen = [...this.people, ...this.players].some(q => q !== me && (q.role === 'officer' || q.saw) && gap(q, me) < 30 && this.grid.sight(q.x, q.z, me.x, me.z))
    if (seen) for (const c of this.cases) if (c.who === me.id && c.state !== 'cold') know(this, c, me)
    this.tell('dressed', { who: me.id, seen })
  }
  enter(me, c) { me.car = c.id; me.lastCar = c.id; if (!c.driver) this.stands(c, -1); c.driver = me.id; c.locked = false; for (const q of this.people) if (q.saw?.who === me.id && gap(q, me) < 35 && this.grid.sight(q.x, q.z, me.x, me.z)) q.saw.car = { color: c.color, model: c.model, plate: gap(q, me) < 12 ? c.plate : null }; this.tell('entered', { who: me.id, car: c.id }) }
  leave(me) { const c = this.car(me.car); if (!c) return; c.driver = null; me.car = null; this.stands(c, 1); const n = this.grid.nearest(c.x + Math.cos(c.a) * -1.6, c.z + Math.sin(c.a) * 1.6); if (n >= 0) { me.x = me.px = this.grid.x(n); me.z = me.pz = this.grid.z(n) } this.tell('left', { who: me.id, car: c.id, x: me.x, z: me.z }) }
  forgetCar(c) { for (const k of this.cases) k.cars = k.cars.filter(q => q.id !== c.id) }
  heard(at, radius, by) { for (const q of this.people) if (q.role === 'civil' && gap(q, at) < radius && ['walk', 'stand'].includes(q.does) && this.rnd() < 0.6) { q.does = 'look'; q.until = this.time + 2 + this.rnd() * 2; q.at = { x: at.x, z: at.z }; if (by) q.eye = by.id } }
  alarm(p, me, how) { const quick = kinds[p.kind].quick ?? 14; this.tell('alarm', { place: p.id, how }); const c = openCase(this, me, { kind: 'alarm', level: 2, at: p, delay: Math.max(0, quick * 0.5 + (acts[this.doing(me)?.act]?.lead ?? 0) + p.head) }); c.place = p.id; if (how === 'button' || kinds[p.kind].cam) know(this, c, me) }
  robbed(p, me, run) {
    const m = this.recall(p.id), k = kinds[p.kind]
    m.robbed = (m.robbed ?? 0) + 1; m.takenAt = this.time; m.scaredTill = this.time + this.set.shopRest * 60
    if (run.act !== 'burglary' || k.cam) (m.looks ??= []).push({ top: me.top, bottom: me.bottom, hat: me.hat })
    // The staff call too, unless the button did it already.
    if (!run.button && (run.act !== 'burglary' || this.rnd() < 0.5)) this.later(6 + 6 * this.rnd(), 'staffcall', { place: p.id, who: me.id, look: { top: me.top, bottom: me.bottom, hat: me.hat }, kind: run.act })
    this.tell('robbed', { place: p.id, who: me.id, act: run.act })
  }
  later(after, what, data) { this.plans.push({ at: this.time + after, what, data }) }

  /** Tell the town about a crime your own game made up: town.crime(me, { kind: 'shooting', level: 4, sight: 60, noise: 90 }). */
  /**
   * @param {any} me
   * @param {{kind?:string,level?:number,sight?:number,noise?:number,x?:number,z?:number}} [options]
   */
  crime(me, { kind, level = 2, sight = 35, noise = 20, x = me.x, z = me.z } = {}) { this.tell('crime', { who: me.id, kind, x, z, level }); notice(this, me, { kind, level, sight, noise, x, z, all: true }) }
  /** Tell the town about a hard hit, for example from a crash in kimpact. `force` in kilonewtons. */
  impact(x, z, force, by) { impact(this, x, z, force, by) }
  ignite(x, z) { ignite(this, x, z) }
  hurt(who, amount, why) { if (!this.set.wounds) return; who.health = Math.max(0, who.health - amount); this.tell('hurt', { who: who.id, amount, health: who.health, why }); if (who.role === 'player' && who.health === 0) this.lost(who, 'hospital') }
  saw(q, me, kind, level) { saw(this, q, me, kind, level) }
  react(q, me) { react(this, q, me) }
  // Arrested or badly hurt: the player loses what they carry and starts again at the station or the hospital.
  lost(me, where) {
    const p = where === 'hospital' ? this.places.find(q => q.kind === 'hospital') ?? this.places.find(q => kinds[q.kind].heals) : this.stations[0], fine = Math.round(Math.min(me.money, where === 'hospital' ? 100 : 60 + me.money * 0.2)), taken = where === 'police' ? me.loot.reduce((s, g) => s + g.value, 0) : 0
    this.stop(me); if (me.car) this.leave(me)
    me.money -= fine; if (where === 'police') me.loot = []; me.parcel = null; me.health = 100; me.held = 0; me.mask = false
    for (const c of this.cases) if (c.who === me.id) { c.state = 'cold'; c.closed = true }
    const far = p ? null : this.gates.map(n => ({ x: this.grid.x(n), z: this.grid.z(n) })).sort((a, b) => gap(b, me) - gap(a, me))[0], to = p ? this.grid.nearest(p.x + (p.face?.[0] ?? 0) * 1.5, p.z + (p.face?.[1] ?? 0) * 1.5) : far ? this.grid.nearest(far.x, far.z) : -1
    if (to >= 0) { me.x = me.px = this.grid.x(to); me.z = me.pz = this.grid.z(to) }
    this.pass(where === 'hospital' ? 4 : 8); this.tell(where === 'hospital' ? 'patched' : 'arrested', { who: me.id, fine, taken, x: me.x, z: me.z, moved: to >= 0 })
  }
  /** Lets hours go by at once. */
  pass(hours) { this.hour += hours; while (this.hour >= 24) { this.hour -= 24; this.day = (this.day + 1) % 7 } for (const m of Object.values(this.memory)) for (const k of ['takenAt', 'scaredTill', 'vaultAt']) if (m[k] !== undefined) m[k] -= (hours * 60) / this.set.minutesPerSecond }

  /**
   * What the player can do here and now, nearest first. `ready` is false when something is missing, then `why` holds the code
   * (texts for all codes are in words.js). Draw the first few as prompts and call begin with the one that was chosen.
   */
  offers(me) {
    if (me.held > 0 || this.doing(me)) return []
    const out = [], add = (id, act, target, at) => {
      const d = gap(me, at); if (d > act.reach) return
      const ok = act.needs ? act.needs(this, me, target) : true
      if (ok === null) return
      out.push({ act: id, id: `${id}:${target.id}`, target: target.id, x: at.x, z: at.z, d, ready: ok === true, why: ok === true ? null : ok, crime: !!act.crime })
    }
    for (const [id, act] of Object.entries(acts)) {
      if (this.off.has(id) || (act.drive ? false : me.car && id !== 'getout')) continue
      if (act.spots) { for (const s of act.spots(this, me)) add(id, act, s, s); continue }
      for (const p of this.around(me, act.reach + 6)) if ((act.anywhere || this.fits.has(p.id + '/' + id))) { const pump = act.drive && p.kind === 'fuel' ? this.pumps.find(q => q.place === p.id && !q.gone && gap(q, me) < act.reach) : null; add(id, act, p, pump ?? p) }
    }
    return out.sort((a, b) => b.ready - a.ready || a.d - b.d)
  }
  doing(me) { return this.running.find(r => r.who === me.id) ?? null }
  begin(me, offer) {
    const o = typeof offer === 'string' ? this.offers(me).find(q => q.act === offer || q.id === offer) : offer, act = o && acts[o.act]
    if (!act || !this.offers(me).some(q => q.id === o.id && q.ready)) return false
    const target = this.target(o), run = { who: me.id, act: o.act, target: o.target, x: o.x, z: o.z, at: 0, takes: act.takes?.(target) ?? 1, pay: this.fits.get(o.target + '/' + o.act)?.pay ?? this.rules.money ?? 1, luck: this.rnd() }
    act.begin?.(this, me, target, run); this.running.push(run)
    this.tell('begin', { who: me.id, act: o.act, target: o.target, takes: run.takes })
    if (act.crime && act.armed) notice(this, me, { kind: act.crime, level: act.weight, sight: act.sight, noise: act.noise, x: me.x, z: me.z })
    return true
  }
  target(o) { return this.byId.get(o.target) ?? this.who(o.target) ?? this.car(o.target) ?? this.stashes.find(s => s.id === o.target) }
  stop(me) { const r = this.doing(me); if (!r) return; this.running.splice(this.running.indexOf(r), 1); const t = this.target(r); if (t && r.at > 0.5) acts[r.act].broke?.(this, me, t, r); this.tell('broke', { who: me.id, act: r.act, target: r.target }) }
  stepActs(dt) {
    for (const r of [...this.running]) {
      const me = this.who(r.who), act = acts[r.act], t = this.target(r), moving = act.thing === 'person' ? t : r
      if (!me || !t || gap(me, moving) > act.reach * 1.35 + 0.4) { if (me) this.stop(me); continue }
      r.at += dt
      const out = act.tick?.(this, me, t, r)
      if (out === 'broke') { this.stop(me); continue }
      if (act.crime) notice(this, me, { kind: act.crime, level: act.weight, sight: act.sight, noise: 0, x: me.x, z: me.z, quiet: !act.armed })
      if (r.at >= r.takes && this.running.includes(r)) { this.running.splice(this.running.indexOf(r), 1); act.done?.(this, me, t, r); this.tell('done', { who: me.id, act: r.act, target: r.target }) }
    }
  }

  /** Moves the town on. Call it every frame with the frame time in seconds. It works in fixed steps, so the frame rate changes nothing. */
  step(dt) {
    this.rest += Math.min(dt, 0.5)
    while (this.rest >= TICK - 1e-9) { this.rest -= TICK; this.tick(TICK) }
  }
  tick(dt) {
    this.time += dt; this.hour += (dt * this.set.minutesPerSecond) / 60; if (this.hour >= 24) { this.hour -= 24; this.day = (this.day + 1) % 7 }
    for (const me of this.players) {
      const c = this.car(me.car); if (c) { me.x = c.x; me.z = c.z; me.a = c.a }
      const v = Math.hypot(me.x - me.px, me.z - me.pz) / dt; me.speed = v > 80 ? 0 : me.speed + (v - me.speed) * 0.5; if (me.speed < 1e-3) me.speed = 0; if (c) { c.v = me.speed; c.fuel = Math.max(0, c.fuel - me.speed * dt * 0.00012); this.unpaid(me, c); this.runOver(me, c) } me.px = me.x; me.pz = me.z
    }
    for (const o of [this.people, this.cars]) for (const q of o) if (q.driver == null || o === this.people) { q.px = q.x; q.pz = q.z; q.pa = q.a }
    { const due = this.plans.filter(p => p.at <= this.time); if (due.length) { this.plans = this.plans.filter(p => p.at > this.time); for (const p of due) this.happen(p) } }
    this.stepActs(dt); this.owners(); crowd(this, dt); stepPeople(this, dt); stepPolice(this, dt); stepFire(this, dt)
  }
  // A resident managed by another plugin saw the incident. Capture appearance now,
  // since the suspect may have moved or changed clothes before the witness calls.
  witness(person, event, delay = 5) {
    const me = this.who(event.who)
    if (!me || !this.grid.sight(person.x, person.z, event.x, event.z)) return false
    this.later(delay, 'resident', { person: person.id, who: me.id, kind: event.kind, level: event.level ?? 1,
      x: event.x, z: event.z, top: me.top, bottom: me.bottom, hat: me.hat, face: !me.mask && gap(person,me)<8 })
    return true
  }
  happen({ what, data }) {
    if (what === 'resident') {
      const me = this.who(data.who)
      if (!me) return
      const c = openCase(this,me,{kind:data.kind,level:data.level,at:data})
      know(this,c,data)
      if (data.face) c.face=true
      c.witnesses++
      this.tell('report',{case:c.id,by:'witness',person:data.person})
    }
    if (what === 'staffcall') { const me = this.who(data.who), p = this.byId.get(data.place); if (!me) return; const c = openCase(this, me, { kind: data.kind, level: acts[data.kind].weight, at: p }); c.place = p.id; know(this, c, data.look) ; this.tell('report', { case: c.id, by: 'staff', place: p.id }) }
    if (what === 'spark') ignite(this, data.x, data.z, data.by, 0.8)
    if (what === 'camera') { const me = this.who(data.who); if (me) { const c = openCase(this, me, { kind: data.kind, level: 1, at: data }); if (data.car) c.cars.push(data.car); this.tell('report', { case: c.id, by: 'camera' }) } }
  }
  /** Whoever stands in front of a moving car goes down. The event `struck` tells your game to throw a body. */
  runOver(me, c) {
    if (me.speed < 3) return
    const s = Math.sin(c.a), k = Math.cos(c.a), long = c.model === 'Van' ? 3 : 2.4
    for (const q of this.people) {
      const x = q.x - c.x, z = q.z - c.z
      if (q.does === 'down' || Math.abs(x) > 4 || Math.abs(z) > 4 || Math.abs(x * k - z * s) > 1.15 || Math.abs(x * s + z * k) > long) continue
      q.does = 'down'; q.until = this.time + 6 + me.speed; q.call = null; q.way = null; this.hurt(q, Math.round(Math.min(100, me.speed * 5)), 'car')
      this.tell('struck', { person: q.id, who: me.id, car: c.id, speed: me.speed }); this.crime(me, { kind: 'hit and run', level: 2, sight: 40, noise: 25 })
    }
  }
  // Driving off without paying: the camera at the pump has the plate.
  unpaid(me, c) { if (!c.bill) return; const p = this.byId.get(c.bill.place); if (gap(c, p) < 26) return; c.bill = null; c.hot = true; this.tell('crime', { who: me.id, kind: 'fuel theft', x: c.x, z: c.z }); this.later(8, 'camera', { who: me.id, kind: 'fuel theft', x: p.x, z: p.z, car: { id: c.id, color: c.color, model: c.model, plate: c.plate } }) }
  // Owners come back to an empty space, and people feel for their wallet.
  owners() {
    for (const c of this.cars) if (c.ownerAt && c.ownerAt < this.time) { c.ownerAt = null; if (c.stolen && !c.hot) { c.hot = true; const me = this.who(c.driver) ?? this.players.find(p => p.lastCar === c.id); if (me) { const k = openCase(this, me, { kind: 'car theft', level: 1, at: c.lostAt ?? c }); k.cars.push({ id: c.id, color: c.color, model: c.model, plate: c.plate }); this.tell('report', { case: k.id, by: 'owner', car: c.id }) } } }
    for (const q of this.people) if (q.missedAt && q.missedAt < this.time) { q.missedAt = null; const me = this.players.find(p => gap(p, q) < 9 && this.grid.sight(p.x, p.z, q.x, q.z)); if (me) { saw(this, q, me, 'theft', 1); react(this, q, me) } else this.tell('missed', { person: q.id }) }
  }

  /** Position between two steps, for smooth drawing: people and cars move ten times a second. */
  shown(o) { const k = this.rest / TICK; return { x: o.px + (o.x - o.px) * k, z: o.pz + (o.z - o.pz) * k, a: (o.pa ?? o.a) + (turnTo(o.pa ?? o.a, o.a, 9) - (o.pa ?? o.a)) * k, y: this.grid.height(o.x, o.z) } }
  links() { return links(this.plan, this.places) }
  isIn(p, o) { return p.ring ? inside(p.ring, o.x, o.z) : gap(p, o) < 12 }

  /** Everything needed to go on later, as plain data. The map and the rules are not in it. */
  save() { const o = { version: 1 }; for (const k of kept) o[k] = this[k]; return JSON.parse(JSON.stringify(o)) }
  load(o) { if (o?.version !== 1) throw new Error('This saved game is from another version'); const c = JSON.parse(JSON.stringify(o)); for (const k of kept) this[k] = c[k]; this.grid.busy.fill(0); for (const q of this.cars) if (!q.driver) this.stands(q, 1); return this }
}
const kept = ['seed', 'time', 'rest', 'hour', 'day', 'last', 'players', 'people', 'cars', 'units', 'cases', 'fires', 'spills', 'pumps', 'stashes', 'memory', 'running', 'plans', 'patrolAt', 'crowdAt', 'fireCall']
