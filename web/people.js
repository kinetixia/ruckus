// Passers-by. They walk between places, notice what happens in front of them, and remember what they really saw.
import { kinds } from './places.js'
import { openCase, know, caught } from './police.js'
import { gap, angleTo, turnTo } from './geo.js'

const SKIN = ['#c99a7c', '#8a5a3f', '#b98868', '#e0b79a'], TOP = ['#39444d', '#7c2f2b', '#55604a', '#c5b79f', '#28384f', '#8d8f8c', '#6b4a63', '#b0793a', '#1f2124', '#d9d5cb'], LOW = ['#27303f', '#23262c', '#3c3a37', '#5b5548', '#2c3a52', '#8a8573']

// How many people are out at this hour, from 0 to 1.
const busy = h => (h < 5 ? 0.08 : h < 7 ? 0.3 : h < 9 ? 0.8 : h < 20 ? 1 : h < 23 ? 0.6 : 0.25)

/** Keeps the streets around the players filled, and lets people go when nobody can see them. */
export function crowd(t, dt) {
  t.crowdAt -= dt
  if (t.crowdAt > 0 || !t.players.length) return
  t.crowdAt = 0.4
  const S = t.set, me = t.players[Math.floor(t.rnd() * t.players.length)], civil = t.people.filter(q => q.role === 'civil')
  const near = t.around(me, S.near * 1.3).filter(p => Math.hypot(p.x - me.x, p.z - me.z) < S.near * 1.3 && !p.squares), pull = near.reduce((s, p) => s + kinds[p.kind].crowd * (t.openNow(p) ? 1 : 0.1), 0), want = Math.min(S.people, Math.round((6 + pull * 1.6) * busy(t.hour) * S.crowd * (t.fires.length ? 0.4 : 1)))
  for (const q of civil) if (!q.saw && !q.missedAt && ['walk', 'stand'].includes(q.does)) { const d = Math.min(...t.players.map(p => gap(p, q))); if (d > S.near * 1.6 || (civil.length > want + 6 && d > 40 && t.rnd() < 0.2)) t.people.splice(t.people.indexOf(q), 1) }
  for (let n = 0; n < 3 && civil.length + n < want; n++) {
    // They step out of a door or come around a corner, never out of thin air in plain sight.
    const first = t.time < 1, p = first || t.rnd() < 0.5 ? null : t.pick(near.filter(p => !kinds[p.kind].flat && gap(p, me) > 14 && t.openNow(p)))
    let x, z
    if (p) { x = p.x; z = p.z } else {
      const a = t.rnd() * Math.PI * 2, d = first ? 8 + t.rnd() * S.near : S.near * (0.55 + 0.45 * t.rnd()), at = t.grid.nearest(me.x + Math.cos(a) * d, me.z + Math.sin(a) * d, 'walk', 10)
      if (at < 0 || t.grid.kind[at] !== 1) continue
      x = t.grid.x(at); z = t.grid.z(at)
      if (!first && t.grid.sight(me.x, me.z, x, z) && d < S.near * 0.9) continue
    }
    addPerson(t, { x, z })
  }
}
export function addPerson(t, o = {}) {
  const long = t.rnd() < 0.5, q = { id: t.name('person'), role: 'civil', x: 0, z: 0, a: t.rnd() * 6.28, speed: 0, pace: 1.1 + 0.5 * t.rnd(), nerve: t.rnd(), honest: t.rnd() < 0.86, does: 'walk', until: 0, way: null, tall: long ? 1.58 + 0.16 * t.rnd() : 1.68 + 0.2 * t.rnd(), long, build: 0.9 + 0.25 * t.rnd(), skin: t.pick(SKIN), top: t.pick(TOP), bottom: t.pick(LOW), health: 100, saw: null, call: null, ...o }
  q.px = q.x; q.pz = q.z; q.pa = q.a; t.people.push(q); return q
}

/** What this person knows: what the player wore, whether a mask hid the face, and the car if they watched them get in. */
export function saw(t, q, me, kind, level) {
  const c = t.car(me.car)
  q.saw = { who: me.id, kind, level: Math.max(level, q.saw?.level ?? 0), top: me.top, bottom: me.bottom, hat: me.hat, face: !me.mask && gap(q, me) < 14, car: c ? { id: c.id, color: c.color, model: c.model, plate: gap(q, me) < 12 ? c.plate : null } : (q.saw?.car ?? null), x: me.x, z: me.z, at: t.time }
  t.tell('noticed', { person: q.id, who: me.id, kind })
}
/** Fear, flight, a phone call or nothing at all, depending on who it is and how close they stand. */
export function react(t, q, me) {
  const d = gap(q, me)
  q.eye = me.id; q.way = null
  if (q.saw?.level >= 2 && d < 7 && q.nerve < 0.8) { q.does = 'freeze'; q.until = t.time + 20; return }
  if (q.saw?.level >= 2 && d < 18) { q.does = 'flee'; q.until = t.time + 5 + 4 * t.rnd(); return }
  q.does = 'look'; q.until = t.time + 1.2 + 2 * t.rnd()
}
/** Lets everyone near a crime notice it. Seeing takes a moment, longer from far away or from behind. */
export function notice(t, me, { kind, level, sight, noise = 0, x, z, quiet, all }) {
  for (const q of t.people) {
    if (q.role === 'officer' && Math.hypot(q.x - x, q.z - z) < sight * 1.2 && t.grid.sight(q.x, q.z, x, z) && !smoke(t, q, me)) { caught(t, me, kind, level); continue }
    if (q.role !== 'civil' || (q.quiet ?? 0) > t.time) continue
    const d = Math.hypot(q.x - x, q.z - z)
    if (d < noise && ['walk', 'stand'].includes(q.does)) { q.does = level >= 4 ? 'flee' : 'look'; q.until = t.time + (level >= 4 ? 7 : 2.5); q.eye = me.id; q.way = null }
    if (d > sight || (q.saw?.who === me.id && q.saw.kind === kind)) continue
    const front = !t.behind(me, q) || q.does === 'look'
    if (!t.grid.sight(q.x, q.z, x, z) || smoke(t, q, me)) continue
    q.sees = (q.seesAt > t.time - 1 ? q.sees : 0) + (all ? 1 : (0.1 * (front ? 1.6 : 0.12) * (1.25 - d / sight)) / (quiet ? 2.4 : 0.5)); q.seesAt = t.time
    if (q.sees >= 1) { q.sees = 0; saw(t, q, me, kind, level); react(t, q, me) }
  }
}
export const smoke = (t, a, b) => t.fires.some(f => { const r = f.size * 1.6; if (r < 2) return false; const dx = b.x - a.x, dz = b.z - a.z, l = dx * dx + dz * dz || 1, k = Math.max(0, Math.min(1, ((f.x - a.x) * dx + (f.z - a.z) * dz) / l)); return Math.hypot(a.x + dx * k - f.x, a.z + dz * k - f.z) < r })

/** Walks along `way`. Returns true at its end. */
export function follow(t, q, speed, dt) {
  const p = q.way?.[0]
  if (!p) { q.speed = 0; return true }
  const d = gap(q, p)
  q.speed += (speed - q.speed) * Math.min(1, dt * 5)
  const s = Math.min(d, q.speed * dt)
  if (d > 1e-3) { q.a = turnTo(q.a, angleTo(q, p), dt * 7); const x = q.x + ((p.x - q.x) / d) * s, z = q.z + ((p.z - q.z) / d) * s; if (!t.grid.free(x, z) && t.grid.free(q.x, q.z)) { q.way = null; q.speed = 0; return true } q.x = x; q.z = z }
  if (d - s < 0.2) q.way.shift()
  return !q.way.length
}
export function stepPeople(t, dt) {
  let ways = t.time < 1 ? 3 : 1 // new paths are spread over the steps, so that no frame has to wait
  for (const q of [...t.people]) {
    if (q.role !== 'civil') continue
    const eye = q.eye ? t.who(q.eye) : null
    if (q.saw?.told && t.time - q.saw.at > 60) q.saw = null
    if (q.does === 'walk') {
      if (!q.way?.length) {
        if (q.goal && q.way) {
          const p = t.byId.get(q.goal); q.goal = null; q.way = null
          if (p && !kinds[p.kind].flat && t.rnd() < 0.55) { t.people.splice(t.people.indexOf(q), 1); continue } // went in
          q.does = 'stand'; q.until = t.time + 2 + 9 * t.rnd(); continue
        }
        if (ways-- <= 0) continue
        const near = t.around(q, 110).filter(p => !p.squares && gap(p, q) < 110 && gap(p, q) > 8 && (t.openNow(p) || t.rnd() < 0.15)), p = near.length ? near.reduce((a, b) => (kinds[b.kind].crowd * t.rnd() > kinds[a.kind].crowd * t.rnd() ? b : a)) : null
        q.goal = p?.id ?? null; q.way = p ? t.grid.path(q, { x: p.x + (t.rnd() - 0.5) * 2, z: p.z + (t.rnd() - 0.5) * 2 }, 'walk', 20000) : null
        if (!q.way) { q.does = 'stand'; q.until = t.time + 3 + 5 * t.rnd(); q.goal = null }
        continue
      }
      follow(t, q, q.pace, dt)
      for (const f of t.fires) if (Math.hypot(f.x - q.x, f.z - q.z) < 6 + f.size * 3) { q.does = 'flee'; q.until = t.time + 6; q.at = { x: f.x, z: f.z }; q.eye = null; q.way = null }
    } else if (q.does === 'stand') { q.speed = 0; if (t.time > q.until) q.does = 'walk' } else if (q.does === 'look') {
      q.speed = 0; const at = eye && gap(q, eye) < 40 ? eye : q.at; if (at) q.a = turnTo(q.a, angleTo(q, at), dt * 6)
      if (t.time > q.until) after(t, q)
    } else if (q.does === 'freeze' || q.does === 'cower') {
      q.speed = 0; if (eye && q.does === 'freeze') q.a = turnTo(q.a, angleTo(q, eye), dt * 6)
      if (t.time > q.until || (q.does === 'freeze' && (!eye || gap(q, eye) > 13 || !t.grid.sight(q.x, q.z, eye.x, eye.z)))) after(t, q)
    } else if (q.does === 'flee') {
      const from = eye ?? q.at ?? q
      if (!q.way?.length && ways-- > 0) { const a = angleTo(from, q) + (t.rnd() - 0.5) * 1.6, n = t.grid.nearest(q.x - Math.sin(a) * 22, q.z - Math.cos(a) * 22, 'run', 12); q.way = n < 0 ? null : t.grid.path(q, { x: t.grid.x(n), z: t.grid.z(n) }, 'run', 6000) }
      follow(t, q, 4.2 + q.nerve, dt)
      if (t.time > q.until && gap(q, from) > 16) after(t, q)
    } else if (q.does === 'call') {
      q.speed = 0; if (eye && t.grid.sight(q.x, q.z, eye.x, eye.z) && gap(q, eye) < 40) { q.a = turnTo(q.a, angleTo(q, eye), dt * 4); const c = t.car(eye.car); if (q.saw) { q.saw.x = eye.x; q.saw.z = eye.z; q.saw.at = t.time; if (c && !q.saw.car) q.saw.car = { id: c.id, color: c.color, model: c.model, plate: gap(q, eye) < 12 ? c.plate : null } } }
      if (eye && q.saw?.level >= 2 && gap(q, eye) < 5 && q.nerve < 0.7) { q.call = null; q.does = 'flee'; q.way = null; q.until = t.time + 5; continue }
      if (t.time > q.call) report(t, q)
    } else if (q.does === 'down') { q.speed = 0; if (t.time > q.until) q.does = 'walk' }
  }
}
// Once the shock is over: whoever saw enough and cares picks up the phone.
function after(t, q) {
  q.way = null; q.goal = null
  if (q.saw && !q.saw.told && q.honest && (q.quiet ?? 0) < t.time) { q.does = 'call'; q.call = t.time + 4.5 + 4 * t.rnd(); t.tell('call', { person: q.id, until: q.call }); return }
  q.does = 'walk'; if (!q.saw || q.saw.told) q.eye = null
}
function report(t, q) {
  const s = q.saw, me = s && t.who(s.who); q.call = null; q.does = 'stand'; q.until = t.time + 4
  if (!me) { q.saw = null; return }
  s.told = true
  const c = openCase(t, me, { kind: s.kind, level: s.level, at: s })
  know(t, c, s); if (s.face) c.face = true; if (s.car) c.cars.push(s.car); c.witnesses++
  t.tell('report', { case: c.id, by: 'witness', person: q.id })
}
