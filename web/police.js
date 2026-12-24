// The police only know what somebody told them or what they saw. A case holds that knowledge, a hunt holds where the player may be by now.
import { gap, angleTo, turnTo } from './geo.js'
import { follow, smoke } from './people.js'

const STEP = 4, UNITS = [0, 1, 2, 3, 4, 5]

/** Opens a case or adds to the one that is already open for this player. */
export function openCase(t, me, { kind, level, at, delay = 0 }) {
  let c = t.cases.find(q => q.who === me.id && q.state !== 'cold')
  if (!c) { c = { id: t.name('case'), who: me.id, kinds: [], level: 0, state: 'sent', place: null, looks: [], face: false, cars: [], witnesses: 0, sure: 0, seenAt: -1e9, sendAt: t.time + 2 + delay, last: { x: at.x, z: at.z, at: at.at ?? t.time, vx: 0, vz: 0, car: false }, until: 0, hunt: null }; t.cases.push(c) }
  else if (c.state === 'wanted') { c.state = 'sent'; c.sendAt = t.time + 2 + delay; c.hunt = null }
  if (kind !== 'alarm' && !c.kinds.includes(kind)) { if (c.kinds.length) level = Math.max(level, c.level + (c.state === 'chase' ? 1 : 0)); c.kinds.push(kind) }
  c.level = Math.min(5, Math.max(c.level, level)); c.until = Math.max(c.until, t.time + 35 + 14 * c.level)
  if (c.state !== 'chase' && (at.at ?? t.time) >= c.last.at) { c.last = { ...c.last, x: at.x, z: at.z, at: at.at ?? t.time }; c.hunt = null }
  if (t.cases.length > 12) t.cases = t.cases.filter(q => q.state !== 'cold')
  return c
}
export function know(t, c, look) { if (!c.looks.some(l => l.top === look.top && l.bottom === look.bottom && l.hat === look.hat)) c.looks.push({ top: look.top, bottom: look.bottom, hat: look.hat ?? null }) }
/** How well a description fits: 1 the same clothes, 0 nothing in common. */
export function knownLook(l, me) { return l.top === me.top ? (l.bottom === me.bottom ? (l.hat === me.hat ? 1 : 0.7) : 0.45) : l.bottom === me.bottom ? 0.3 : 0 }
/** An officer saw it happen. */
export function caught(t, me, kind, level) { const c = openCase(t, me, { kind, level, at: me }); c.sendAt = Math.min(c.sendAt, t.time); spot(t, c, me) }

function recognise(t, c, me, d) {
  const car = t.car(me.car)
  if (car) return Math.max(car.hot && d < 13 ? 1 : 0, ...c.cars.map(k => (k.plate && k.plate === car.plate && d < 15 ? 1 : k.color === car.color && k.model === car.model ? 0.6 : 0)))
  let r = Math.max(0, ...c.looks.map(l => knownLook(l, me)))
  if (c.face && !me.mask && d < 7) r = Math.max(r, 0.9)
  if (me.mask) r = Math.max(r, 0.7)
  if (me.speed > 3.4 && t.time - c.last.at < 40 && Math.hypot(me.x - c.last.x, me.z - c.last.z) < 70) r = Math.max(r, 0.35)
  const around = t.people.reduce((n, q) => n + (q.role === 'civil' && gap(q, me) < 4 ? 1 : 0), 0)
  if (t.hour < 5 && t.time - c.last.at < 120 && Math.hypot(me.x - c.last.x, me.z - c.last.z) < 130) r = Math.max(r, 0.45) // at night you are the only one out
  r = Math.max(0, r - 0.2) * 1.25 // a vague likeness takes long to be sure of
  return around >= 3 ? r * 0.55 : r // a crowd hides you
}
function spot(t, c, me) {
  const car = t.car(me.car)
  if (c.state !== 'chase') t.tell('spotted', { case: c.id, who: me.id, x: me.x, z: me.z })
  c.state = 'chase'; c.seenAt = t.time; c.sure = 1; c.hunt = null
  c.last = { x: me.x, z: me.z, at: t.time, vx: -Math.sin(me.a) * me.speed, vz: -Math.cos(me.a) * me.speed, car: !!car }
  know(t, c, me); if (car && !c.cars.some(k => k.plate === car.plate && k.color === car.color)) c.cars.push({ id: car.id, color: car.color, model: car.model, plate: car.plate })
}

// Where the player may be: a cloud over 4 m squares that spreads through open ground and vanishes where officers look.
export function ground(t) {
  if (t.wide) return t.wide
  const g = t.grid, s = Math.max(1, Math.round(STEP / g.cell)), w = Math.ceil(g.w / s), h = Math.ceil(g.h / s), open = new Int32Array(w * h).fill(-1), right = new Uint8Array(w * h), down = new Uint8Array(w * h), quiet = new Uint8Array(w * h)
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    let best = Infinity
    for (let b = 0; b < s; b++) for (let a = 0; a < s; a++) { const x = i * s + a, y = j * s + b, n = y * g.w + x; if (x >= g.w || y >= g.h || !g.kind[n]) continue; const d = Math.abs(a - s / 2) + Math.abs(b - s / 2); if (d < best) { best = d; open[j * w + i] = n } if (t.quiet.has(n)) quiet[j * w + i] = 1; if (a === s - 1 && x + 1 < g.w && g.kind[n + 1]) right[j * w + i] = 1; if (b === s - 1 && y + 1 < g.h && g.kind[n + g.w]) down[j * w + i] = 1 }
  }
  for (let n = 0; n < open.length; n++) { if (right[n] && (n % w === w - 1 || open[n + 1] < 0)) right[n] = 0; if (down[n] && (n + w >= open.length || open[n + w] < 0)) down[n] = 0 }
  return (t.wide = { s, w, h, open, right, down, quiet })
}
const cellOf = (t, k, x, z) => { const g = t.grid, i = Math.floor((x - g.x0) / g.cell / k.s), j = Math.floor((z - g.z0) / g.cell / k.s); return i < 0 || j < 0 || i >= k.w || j >= k.h ? -1 : j * k.w + i }
function beginHunt(t, c) { const k = ground(t), p = new Array(k.w * k.h).fill(0), n = cellOf(t, k, c.last.x, c.last.z); if (n >= 0) p[n] = 1; c.hunt = p; spreadHunt(t, c, Math.min(40, Math.floor((t.time - c.last.at) / 0.5))) }
function spreadHunt(t, c, times = 1) {
  const k = ground(t), { w } = k, size = c.hunt.length, r = 0.2
  if (k.a?.length !== size) { k.a = new Float64Array(size); k.b = new Float64Array(size) }
  let p = k.a, q = k.b; p.set(c.hunt)
  // Only the rows the cloud has reached need any work.
  let from = 0, to = size - 1; while (from < size && p[from] < 1e-7) from++; while (to > from && p[to] < 1e-7) to--
  for (let turn = times * (c.last.car ? 3 : 1); turn > 0; turn--) {
    from = Math.max(0, from - w); to = Math.min(size - 1, to + w); q.set(p)
    for (let n = from; n <= to; n++) {
      const v = p[n]
      if (k.right[n]) { const f = (v - p[n + 1]) * r; if (f) { q[n] -= f; q[n + 1] += f } }
      if (k.down[n]) { const f = (v - p[n + w]) * r; if (f) { q[n] -= f; q[n + w] += f } }
    }
    [p, q] = [q, p]
  }
  for (let n = 0; n < size; n++) c.hunt[n] = p[n] < 1e-7 ? 0 : p[n]
}
function lookAround(t, c, eye, far) {
  const k = ground(t), m = cellOf(t, k, eye.x, eye.z), r = Math.ceil(far / STEP); if (m < 0) return
  const ci = m % k.w, cj = Math.floor(m / k.w)
  for (let j = Math.max(0, cj - r); j <= Math.min(k.h - 1, cj + r); j++) for (let i = Math.max(0, ci - r); i <= Math.min(k.w - 1, ci + r); i++) { const n = j * k.w + i, o = k.open[n]; if (o < 0 || c.hunt[n] < 1e-6) continue; const x = t.grid.x(o), z = t.grid.z(o); if (Math.hypot(x - eye.x, z - eye.z) < far && t.grid.sight(eye.x, eye.z, x, z)) c.hunt[n] *= 0.12 }
}
function likely(t, c, from, taken, car) {
  const k = ground(t); let best = -1, most = 0
  for (let n = 0; n < c.hunt.length; n++) { const v = c.hunt[n]; if (v < 1e-6) continue; const x = t.grid.x(k.open[n]), z = t.grid.z(k.open[n]), s = (v * (k.quiet[n] && !car ? 1.8 : 1)) / (Math.hypot(x - from.x, z - from.z) + 14); if (s > most && !taken.some(q => Math.hypot(q.x - x, q.z - z) < 14)) { most = s; best = k.open[n] } }
  return best < 0 ? { x: c.last.x, z: c.last.z } : { x: t.grid.x(best), z: t.grid.z(best) }
}
/** The cloud for a map or a debug view: [{ x, z, p }] with p from 0 to 1. */
export function huntMap(t, c) {
  if (!c?.hunt) return []
  const k = ground(t), h = c.hunt, out = []; let top = 0; for (let n = 0; n < h.length; n++) if (h[n] > top) top = h[n]
  if (top) for (let n = 0; n < h.length; n++) if (h[n] > top * 0.02 && k.open[n] >= 0) out.push({ x: t.grid.x(k.open[n]), z: t.grid.z(k.open[n]), p: h[n] / top })
  return out
}

/** Sends a car into town, from the station or from the edge of the map, out of sight if possible. */
export function sendCar(t, role, to, extra = {}) {
  const g = t.grid, near = o => Math.min(Infinity, ...t.players.map(p => gap(p, o))), from = [...(role === 'police' ? t.stations.map(p => g.nearest(p.x, p.z, 'car', 30)) : []), ...t.gates].filter(n => n >= 0).map(n => ({ x: g.x(n), z: g.z(n) })).sort((a, b) => gap(a, to) - gap(b, to)), fair = from.filter(o => near(o) > 45), start = fair[t.units.length % Math.min(2, fair.length || 1)] ?? from.at(-1)
  if (!start) return null
  const car = t.addCar({ role, model: role === 'police' ? 'Sedan' : 'Van', color: role === 'police' ? '#e8eaec' : '#b3261e', x: start.x, z: start.z, a: angleTo(start, to), locked: false, fuel: 1, guarded: 1 })
  const u = { id: t.name('unit'), role, car: car.id, case: null, does: 'drive', crew: [], way: null, goal: null, planAt: 0, stuck: 0, home: start, ...extra }
  t.units.push(u); return u
}
/** Drives a car along its way. True when it has arrived. */
export function drive(t, u, goal, top, dt) {
  const c = t.car(u.car), moved = u.goal && gap(u.goal, goal) > 9
  if ((!u.way || moved) && t.time >= u.planAt) { u.way = t.grid.path(c, goal, 'car', 60000); u.goal = { x: goal.x, z: goal.z }; u.planAt = t.time + 0.8; if (!u.way) u.planAt = t.time + 3 }
  const p = u.way?.[0]
  if (!p) { c.v = Math.max(0, c.v - 9 * dt); return !!u.way }
  const d = gap(c, p), to = angleTo(c, p), off = Math.abs(turnTo(c.a, to, 9) - c.a), next = u.way[1], bend = next ? Math.abs(turnTo(to, angleTo(p, next), 9) - to) : 0
  let want = off > 0.7 ? 3.5 : Math.min(top, Math.sqrt(2 * 5 * d + (next ? Math.max(3, top * (1 - bend / 1.4)) ** 2 : 0)))
  const ahead = { x: c.x - Math.sin(c.a) * 5, z: c.z - Math.cos(c.a) * 5 }
  if (t.units.some(q => q !== u && q.id < u.id && gap(t.car(q.car), ahead) < 3.2)) want = 0
  for (const q of t.people) if (gap(q, ahead) < 2 && q.role === 'civil') want = Math.min(want, 2)
  c.v += Math.max(-9 * dt, Math.min(4.5 * dt, want - c.v)); c.a = turnTo(c.a, to, dt * (0.9 + 2.2 * Math.min(1, c.v / 5)))
  const s = Math.min(d, c.v * dt); if (d > 1e-3) { c.x += ((p.x - c.x) / d) * s; c.z += ((p.z - c.z) / d) * s }
  if (d - s < 1.2) u.way.shift()
  return !u.way.length
}
function out(t, u) { const c = t.car(u.car); for (const s of [-1, 1]) { const q = { id: t.name('officer'), role: 'officer', unit: u.id, x: c.x + Math.cos(c.a) * 1.5 * s, z: c.z - Math.sin(c.a) * 1.5 * s, a: c.a, speed: 0, does: 'run', way: null, goal: null, planAt: 0, tall: 1.78, build: 1.08, skin: '#c99a7c', top: '#1d2a44', bottom: '#171b26', hat: '#1d2a44', health: 100 }; const n = t.grid.nearest(q.x, q.z); if (n >= 0 && !t.grid.free(q.x, q.z)) { q.x = t.grid.x(n); q.z = t.grid.z(n) } q.px = q.x; q.pz = q.z; q.pa = q.a; t.people.push(q); u.crew.push(q.id) } u.does = 'foot' }

export function stepPolice(t, dt) {
  if (!t.set.police) return
  for (const c of t.cases) stepCase(t, c, dt)
  // Now and then a patrol comes by, more often after trouble.
  if (t.time > t.patrolAt && t.players.length) { const calm = !t.units.some(u => u.role === 'police'); t.patrolAt = t.time + (t.cases.some(c => c.state === 'wanted') ? 45 : 95) + 50 * t.rnd(); if (calm) { const spots = Object.keys(t.memory).filter(id => t.memory[id].robbed).map(id => t.byId.get(id)).filter(Boolean), me = t.players[0]; sendCar(t, 'police', me, { does: 'patrol', stops: [spots.length && t.rnd() < 0.6 ? t.pick(spots) : me, t.pick(t.places)].map(p => ({ x: p.x, z: p.z })) }) } }
  for (const u of [...t.units]) if (u.role === 'police') stepUnit(t, u, dt)
  for (const me of t.players) if (!t.people.some(q => q.role === 'officer' && gap(q, me) < 6) && !t.units.some(u => gap(t.car(u.car), me) < 7)) me.held = Math.max(0, me.held - dt * 2)
}
function stepCase(t, c, dt) {
  if (c.state === 'cold') return
  const me = t.who(c.who); if (!me) { c.state = 'cold'; return }
  const mine = t.units.filter(u => u.role === 'police' && u.case === c.id)
  if (c.state !== 'wanted' && t.time > c.sendAt && mine.length < Math.ceil(UNITS[c.level] * t.set.police)) { const free = t.units.find(u => u.role === 'police' && !u.case && u.does !== 'foot'), u = free ?? sendCar(t, 'police', c.last); if (u) { u.case = c.id; u.does = 'drive'; u.way = null; u.planAt = 0; u.stops = null; c.sendAt = t.time + 3.5; t.tell('dispatch', { case: c.id, unit: u.id }) } else c.sendAt = t.time + 10 }
  // Who can see the player right now, and do they know who that is?
  let seen = 0
  const eyes = [...t.people.filter(q => q.role === 'officer').map(q => ({ q, far: 45, wide: -0.35 })), ...t.units.filter(u => u.role === 'police' && u.does !== 'foot').map(u => ({ q: t.car(u.car), far: 40, wide: -0.1 }))]
  for (const { q, far, wide } of eyes) {
    const d = gap(q, me); if (d > far) continue
    const front = d < 4 ? 1 : (-Math.sin(q.a) * (me.x - q.x) - Math.cos(q.a) * (me.z - q.z)) / d
    if (front < wide || !t.grid.sight(q.x, q.z, me.x, me.z) || smoke(t, q, me)) continue
    seen = Math.max(seen, (c.state === 'chase' ? 1 : recognise(t, c, me, d)) * (1.25 - d / far))
  }
  if (c.state === 'chase') {
    if (seen > 0) spot(t, c, me)
    else if (t.time - c.seenAt > 2.2) { c.state = 'search'; c.sure = 0; c.until = t.time + 22 + 14 * c.level; beginHunt(t, c); t.tell('lost', { case: c.id, who: me.id, x: c.last.x, z: c.last.z }) }
  } else {
    c.sure = Math.max(0, Math.min(1, c.sure + (seen > 0 ? seen * dt * 1.6 : -dt * 0.35))); if (c.sure >= 1) spot(t, c, me)
    if (['sent', 'search'].includes(c.state) && !c.hunt) beginHunt(t, c)
    if (c.state === 'sent' && mine.some(u => gap(t.car(u.car), c.last) < 28 || u.does === 'foot')) { c.state = 'search'; c.until = t.time + 22 + 14 * c.level; t.tell('arrived', { case: c.id, x: c.last.x, z: c.last.z }) }
    if (c.state === 'search' || c.state === 'sent') { c.huntAt = (c.huntAt ?? 0) - dt; if (c.huntAt <= 0) { c.huntAt = 0.5; spreadHunt(t, c); for (const e of eyes) lookAround(t, c, e.q, 26) } if (t.time > c.until && (c.state === 'search' || t.time > c.until + 60)) { c.state = 'wanted'; c.hunt = null; c.until = t.time + 60 * c.level; t.tell('gone', { case: c.id, who: me.id, until: c.until }) } }
    else if (c.state === 'wanted' && (t.time > c.until || (!c.face && !c.cars.length && !c.looks.some(l => knownLook(l, me) > 0.3) && t.time > c.until - 30 * c.level))) { c.state = 'cold'; t.tell('cold', { case: c.id, who: me.id }) }
  }
}
// A new place to look at, once the old one has been reached or has taken too long.
function seek(t, u, c, car, taken) { if (!u.look || (gap(car, u.look) < 14 && t.time > u.lookAt - 12) || t.time > u.lookAt) { u.look = likely(t, c, car, taken, true); u.lookAt = t.time + 14 } return u.look }
function stepUnit(t, u, dt) {
  const car = t.car(u.car), c = t.cases.find(q => q.id === u.case && ['sent', 'chase', 'search'].includes(q.state)), me = c && t.who(c.who), crew = u.crew.map(id => t.people.find(q => q.id === id)).filter(Boolean)
  const taken = t.units.filter(q => q !== u && q.goal && q.case === u.case).map(q => q.goal)
  if (u.does === 'patrol') { if (drive(t, u, u.stops[0], 8, dt) || (u.lost = (u.lost ?? 0) + (car.v < 0.3 ? dt : 0)) > 12) { u.stops.shift(); u.way = null; u.planAt = 0; u.lost = 0; if (!u.stops.length) u.does = 'leave' } return }
  if (!c) { // done here: back to the car and away
    if (u.case) { u.case = null; u.way = null; u.planAt = 0 }
    if (crew.length) { car.v = 0; for (const q of crew) { q.does = 'walk'; if (goTo(t, q, car, 2, dt, 4) || gap(q, car) < 3 || q.lostFor > 20) { t.people.splice(t.people.indexOf(q), 1); u.crew.splice(u.crew.indexOf(q.id), 1) } } return }
    u.does = 'leave'
    const end = drive(t, u, u.home, 10, dt); u.idle = car.v < 0.3 ? (u.idle ?? 0) + dt : 0
    if (end || u.idle > 15 || t.players.every(p => gap(p, car) > 110)) remove(t, u)
    return
  }
  const hot = c.state === 'chase', aim = hot ? { x: c.last.x + c.last.vx * 0.8, z: c.last.z + c.last.vz * 0.8 } : null
  if (crew.length) {
    car.v = 0
    if ((hot && c.last.car && gap(car, c.last) > 22) || (hot && crew.every(q => gap(q, c.last) > 75))) { for (const q of crew) if (goTo(t, q, car, 5.6, dt, 3) || gap(q, car) < 3) { t.people.splice(t.people.indexOf(q), 1); u.crew.splice(u.crew.indexOf(q.id), 1) } if (!u.crew.length) { u.does = 'drive'; u.way = null; u.planAt = 0 } return }
    for (const [i, q] of crew.entries()) {
      if (c.closed) return
      if (hot) { goTo(t, q, gap(q, me) < 9 && t.time - c.seenAt < 0.5 ? me : aim, 5.5, dt, 1.1); hold(t, me, q, dt) }
      else { if (!q.goal || (gap(q, q.goal) < 3 && t.time > q.goalAt - 8) || t.time > q.goalAt) { q.goal = c.hunt ? likely(t, c, q, [...taken, ...crew.filter(o => o !== q && o.goal).map(o => o.goal)], false) : { x: c.last.x + i * 2, z: c.last.z }; q.goalAt = t.time + 9 } goTo(t, q, q.goal, 3.1, dt, 2) }
    }
    return
  }
  const n = t.units.filter(q => q.case === c.id).indexOf(u), lead = c.last.car ? 0.8 + n * 1.6 : 0, to = hot ? { x: c.last.x + c.last.vx * lead, z: c.last.z + c.last.vz * lead } : c.state === 'sent' || !c.hunt ? c.last : seek(t, u, c, car, taken), here = drive(t, u, to, hot ? 17 : 13, dt), d = gap(car, c.last)
  u.stuck = car.v < 0.4 ? u.stuck + dt : 0
  if (hot && c.last.car) { if (me.car && gap(car, me) < 7) hold(t, me, car, dt * 0.5) ; if (u.stuck > 6 && d < 25) out(t, u) }
  else if ((hot && d < 24) || (here && car.v < 1) || (u.stuck > 2.5 && d < 60) || (c.state !== 'chase' && d < 12)) { car.v = 0; out(t, u) }
}
function hold(t, me, q, dt) {
  const near = gap(q, me) < (me.car ? 7 : 1.8)
  if (!near || me.speed > (me.car ? 1.2 : 2.6)) return
  if (!me.held) t.tell('grab', { who: me.id, by: q.id })
  me.held += dt
  if (me.held > 1.3) { if (t.set.bust) t.lost(me, 'police'); else { me.held = 0; t.tell('arrested', { who: me.id, fine: 0, taken: 0, moved: false }) } }
}
function goTo(t, q, goal, speed, dt, near) {
  if (gap(q, goal) < near) { q.speed = 0; q.a = turnTo(q.a, angleTo(q, goal), dt * 6); return true }
  if (gap(q, goal) < 14 && t.grid.sight(q.x, q.z, goal.x, goal.z)) q.way = [{ x: goal.x, z: goal.z }]
  else if ((!q.way?.length || !q.to || gap(q.to, goal) > 5) && t.time >= (q.planAt ?? 0)) { q.way = t.grid.path(q, goal, 'run', 25000); q.to = { x: goal.x, z: goal.z }; q.planAt = t.time + 0.7 }
  const x = q.x, z = q.z; follow(t, q, speed, dt); q.lostFor = Math.hypot(q.x - x, q.z - z) < 0.02 ? (q.lostFor ?? 0) + dt : 0
  return false
}
export function remove(t, u) { t.units.splice(t.units.indexOf(u), 1); t.cars.splice(t.cars.findIndex(c => c.id === u.car), 1); t.people = t.people.filter(q => !u.crew.includes(q.id)) }
