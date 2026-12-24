// Fuel, fire and explosions. A hit pump leaks, fuel burns, heat spreads, and the fire crew comes to end it.
import { gap } from './geo.js'
import { notice } from './people.js'
import { sendCar, drive, remove } from './police.js'

/** A hard hit at a point. Pumps tear off from about 60 kN, sparks fly from 140 kN. */
export function impact(t, x, z, force, by = null) {
  for (const p of t.pumps) if (!p.gone && Math.hypot(p.x - x, p.z - z) < 3 && force > 60) { if (!p.leak) t.tell('leak', { pump: p.id, x: p.x, z: p.z }); p.leak = 1; p.by = by?.id ?? by ?? null; if (force > 140 && t.rnd() < 0.55) t.later(0.6 + 2 * t.rnd(), 'spark', { x: p.x, z: p.z, by: p.by }) }
  for (const c of t.cars) if (Math.hypot(c.x - x, c.z - z) < 3.5 && force > 40) { c.health = Math.max(0, c.health - (force - 40) * 0.25); if (c.health < 25 && !c.wreck && t.rnd() < 0.5) t.later(2 + 4 * t.rnd(), 'spark', { x: c.x, z: c.z, by: by?.id ?? by ?? null }) }
}
export function ignite(t, x, z, by = null, size = 0.6) {
  const near = t.fires.find(f => Math.hypot(f.x - x, f.z - z) < 1.5)
  if (near) { near.size = Math.min(4, near.size + 0.3); return near }
  if (t.fires.length > 40) return null
  const f = { id: t.name('fire'), x, z, size, by, at: t.time }; t.fires.push(f); t.tell('fire', { id: f.id, x, z }); return f
}
export function blast(t, x, z, power, by) {
  const radius = 5 + power * 3.2
  t.tell('blast', { x, z, radius, power, who: by })
  for (const o of [...t.people, ...t.players]) { const d = Math.hypot(o.x - x, o.z - z); if (d < radius && t.grid.sight(x, z, o.x, o.z)) { const hit = (1 - d / radius) * 40 * power; if (o.role === 'civil') { o.does = 'down'; o.until = t.time + 6 + hit * 0.1; o.call = null; o.way = null } if (!o.car) t.hurt(o, Math.round(o.role === 'player' ? Math.min(hit, 85) : hit), 'blast') } }
  for (const c of t.cars) { const d = Math.hypot(c.x - x, c.z - z); if (d < radius && d > 0.5) { c.health = Math.max(0, c.health - (1 - d / radius) * 60 * power); c.heat += (1 - d / radius) * 0.35 * power } }
  for (const p of t.pumps) { const d = Math.hypot(p.x - x, p.z - z); if (!p.gone && d > 0.5 && d < radius) { p.leak = 1; p.heat += (1 - d / radius) * 0.5 } }
  for (let i = 0; i < 2 + power * 2; i++) { const a = t.rnd() * 6.28, d = t.rnd() * radius * 0.55, q = { x: x + Math.cos(a) * d, z: z + Math.sin(a) * d }; if (t.grid.free(q.x, q.z)) ignite(t, q.x, q.z, by, 0.8 + t.rnd()) }
  const me = by && t.who(by); if (me) notice(t, me, { kind: 'explosion', level: 4, sight: 60, noise: 90, x, z, all: gap(me, { x, z }) < 45 })
}
export function stepFire(t, dt) {
  for (const p of t.pumps) if (p.leak && !p.gone) { let s = t.spills.find(q => q.pump === p.id); if (!s) { s = { id: t.name('spill'), pump: p.id, x: p.x, z: p.z, size: 0.3 }; t.spills.push(s) } if (s.size < 4.5) s.size += 0.22 * dt; if (t.cars.some(c => c.wreck === false && c.health < 20 && gap(c, s) < s.size)) ignite(t, s.x, s.z, p.by, 1) }
  for (const f of [...t.fires]) {
    const fed = t.spills.find(s => Math.hypot(s.x - f.x, s.z - f.z) < s.size + f.size * 0.6), age = t.time - f.at
    f.size += (fed ? 0.35 : age < 8 ? 0.05 : -0.05) * dt; f.size = Math.min(fed ? 4 : 2.6, f.size)
    if (fed) { fed.size -= 0.12 * dt; if (fed.size <= 0) t.spills.splice(t.spills.indexOf(fed), 1) }
    for (const p of t.pumps) if (!p.gone && Math.hypot(p.x - f.x, p.z - f.z) < 2.5 + f.size) { p.heat += f.size * 0.03 * dt; if (p.heat >= 1) { p.gone = true; p.leak = 0; const s = t.spills.find(q => q.pump === p.id); if (s) t.spills.splice(t.spills.indexOf(s), 1); t.recall(p.place).blastAt = t.time; t.recall(p.place).scaredTill = t.time + 900; blast(t, p.x, p.z, 3, f.by ?? p.by) } }
    for (const c of t.cars) if (!c.wreck && Math.hypot(c.x - f.x, c.z - f.z) < 2 + f.size) { c.heat += f.size * 0.035 * dt; c.fireBy = f.by }
    for (const me of t.players) if (!me.car && Math.hypot(me.x - f.x, me.z - f.z) < 0.5 + f.size * 0.6 && t.time > (me.burnAt ?? 0)) { me.burnAt = t.time + 0.5; t.hurt(me, 4, 'fire') }
    if (f.size <= 0.05) { t.fires.splice(t.fires.indexOf(f), 1); t.tell('fireout', { id: f.id }) }
  }
  for (const c of t.cars) if (!c.wreck && c.heat >= 1) { c.wreck = true; c.locked = false; c.health = 0; const me = c.driver && t.who(c.driver); if (me) { t.leave(me); t.hurt(me, 45, 'blast') } t.tell('wreck', { car: c.id }); blast(t, c.x, c.z, 1.4, c.fireBy); ignite(t, c.x, c.z, c.fireBy, 1.8) }
  // The fire crew.
  const big = t.fires.reduce((s, f) => s + f.size, 0)
  if (big > 1.2 && !t.units.some(u => u.role === 'fire')) { t.fireCall ??= t.time + 14; if (t.time > t.fireCall) { t.fireCall = null; const f = t.fires[0], u = sendCar(t, 'fire', f, { target: { x: f.x, z: f.z } }); if (u) t.tell('dispatch', { unit: u.id, role: 'fire' }) } } else if (!big) t.fireCall = null
  for (const u of [...t.units]) {
    if (u.role !== 'fire') continue
    const car = t.car(u.car), near = t.fires.filter(f => gap(f, car) < 26).sort((a, b) => gap(a, car) - gap(b, car)), f = near[0] ?? t.fires[0]
    if (!f && !t.spills.some(s => gap(s, car) < 26)) { const end = drive(t, u, u.home, 10, dt); u.idle = car.v < 0.3 ? (u.idle ?? 0) + dt : 0; u.hose = null; if (end || u.idle > 15) remove(t, u); continue }
    if (near.length && (car.v < 0.5 || gap(f, car) < 14)) { car.v = Math.max(0, car.v - 9 * dt); f.size -= 0.6 * dt; u.hose = { x: f.x, z: f.z }; u.way = null } else if (f) { u.hose = null; drive(t, u, f, 14, dt) } else { const s = t.spills.find(q => gap(q, car) < 26); s.size -= 0.5 * dt; const p = t.pumps.find(q => q.id === s.pump); if (p) p.leak = 0; if (s.size <= 0) t.spills.splice(t.spills.indexOf(s), 1) }
  }
}
