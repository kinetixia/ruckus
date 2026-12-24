// Plays the plan without a screen: a made-up player commits each crime many times and tries to get away in three ways.
import { Town } from '../web/town.js'
import { acts } from '../web/acts.js'
import { gap } from '../web/geo.js'

const step = (t, me, way, speed) => { const p = way?.[0]; if (!p) return true; const d = gap(p, me), s = Math.min(d, speed * 0.1); if (d > 1e-6) { me.x += ((p.x - me.x) / d) * s; me.z += ((p.z - me.z) / d) * s; me.a = Math.atan2(me.x - p.x, me.z - p.z) } if (d - s < 0.4) way.shift(); return !way.length }
/** One try. Returns { away, busted, seconds, money, heat, seen }. `how` is run, hide or change. */
export function attempt(base, fit, how, seed) {
  const t = new Town({ like: base, seed, hour: fit.act === 'burglary' ? (fit.kind === 'home' ? 11 : 2) : 14 }), p = t.byId.get(fit.place), me = t.addPlayer({ x: p.x + (p.face?.[0] ?? 0) * 1.2, z: p.z + (p.face?.[1] ?? 0) * 1.2, money: 0 }), g = t.grid
  const at = g.nearest(me.x, me.z); me.x = me.px = g.x(at); me.z = me.pz = g.z(at)
  let top = 0, busted = false, seen = 0, calls = 0
  t.on('arrested', () => (busted = true)); t.on('spotted', () => seen++); t.on('report', () => calls++)
  if (p.hours) for (let i = 0; i < 24 && !t.offers(me).some(o => o.act === fit.act && o.ready); i++) t.pass(1)
  for (let i = 0; i < 20; i++) t.step(0.1)
  if (!t.begin(me, fit.act)) return { failed: t.offers(me).find(o => o.act === fit.act)?.why ?? 'no offer' }
  const from = { x: me.x, z: me.z }, start = t.time
  let way = null, went = false, calm = false
  while (t.time - start < 260) {
    t.step(0.1); top = Math.max(top, t.heat(me))
    if (busted) break
    if (t.doing(me)) continue
    const c = t.wantedBy(me), chased = t.contact(me)
    if (!went || (chased && !way?.length)) {
      went = true; calm = false
      const away = c ? c.last : from, cops = t.people.filter(q => q.role === 'officer'), safe = o => Math.min(60, ...cops.map(q => gap(q, o)))
      if (how === 'run' || chased) { let best = null, most = -Infinity; for (let k = 0; k < 14; k++) { const a = (k / 14) * 6.283 + seed, d = 55 + (k % 3) * 25, n = g.nearest(me.x + Math.cos(a) * d, me.z + Math.sin(a) * d), o = n >= 0 && { x: g.x(n), z: g.z(n) }; if (o) { const s = gap(o, away) + 1.5 * safe(o) - (cops.length ? 40 * cops.some(q => (q.x - me.x) * Math.cos(a) + (q.z - me.z) * Math.sin(a) > 0.7 * gap(q, me) && gap(q, me) < 30) : 0); if (s > most) { most = s; best = o } } } way = best && g.path(me, best, 'run') }
      else { const nooks = t.places.filter(q => q.squares && gap(q, from) > 25 && gap(q, from) < 160).sort((a, b) => gap(a, me) - gap(b, me)); way = nooks.length ? g.path(me, nooks[Math.min(nooks.length - 1, seed % 3)], 'run') : null }
      if (!way) { how = 'run'; way = [] }
    }
    const there = step(t, me, way, calm ? 1.4 : 5.4)
    if (there && !chased) {
      if (how === 'change' && !me.turned && t.quietAt(me)) t.begin(me, 'turncoat')
      else if (how === 'change' && me.turned && !calm) { calm = true; const n = g.nearest(me.x + (me.x - from.x), me.z + (me.z - from.z)); way = n >= 0 ? g.path(me, { x: g.x(n), z: g.z(n) }, 'walk') : [] }
    }
    if (c ? c.state === 'wanted' || c.state === 'cold' : t.time - start > 70 && !t.cases.length) break
  }
  return { away: !busted && t.heat(me) === 0, busted, seconds: Math.round(t.time - start), money: me.money + me.loot.reduce((s, q) => s + q.value * 0.4, 0), heat: top, seen, calls }
}
/** Tries every crime of the plan. Returns one row per place and mechanic, with the share of escapes for each way out. */
export function playAll(base, { runs = 12, only = null, most = 40 } = {}) {
  const first = new Town(base), plan = first.plan.list.filter(f => acts[f.act].armed || f.act === 'burglary').filter(f => !only || f.act === only || f.place === only || f.kind === only), rows = []
  for (const f of plan.slice(0, most)) {
    const row = { place: f.place, kind: f.kind, act: f.act, guess: f.level, ways: {}, money: 0, heat: 0, calls: 0, failed: null }
    let n = 0
    for (const how of ['run', 'hide', 'change']) { let ok = 0, tries = 0; for (let i = 0; i < runs; i++) { const r = attempt(first, f, how, 101 + i * 7); if (r.failed) { row.failed = r.failed; break } tries++; n++; ok += r.away ? 1 : 0; row.money += r.money; row.heat += r.heat; row.calls += r.calls } row.ways[how] = tries ? Math.round((100 * ok) / tries) : null }
    if (n) { row.money = Math.round(row.money / n); row.heat = +(row.heat / n).toFixed(1); row.calls = +(row.calls / n).toFixed(1) }
    const best = Math.max(...Object.values(row.ways)), worst = Math.min(...Object.values(row.ways))
    row.verdict = row.failed ? 'never starts' : best < 15 ? 'nobody gets away' : worst > 90 && row.heat < 2 ? 'no risk' : best - worst < 8 && worst > 90 ? 'any way out works' : 'ok'
    rows.push(row)
  }
  return { rows, left: Math.max(0, plan.length - most) }
}

/** Moves the head start of each place until some ways out work and some do not. Returns { id: { head } } for rules.json. */
export function tune(base, { runs = 6, only = null, most = 24, log = () => {} } = {}) {
  const first = new Town(base), out = {}, own = base.rules?.places ?? {}
  for (const f of first.plan.list.filter(f => acts[f.act].armed).filter(f => !only || f.act === only || f.place === only || f.kind === only).slice(0, most)) {
    const p = first.byId.get(f.place), was = p.head
    if (out[p.id]) continue // one mechanic sets the place, the plan lists the simplest first
    let share = 0
    for (let turn = 0; turn < 4; turn++) {
      const won = ['run', 'hide', 'change'].map(how => { let ok = 0, n = 0; for (let i = 0; i < runs; i++) { const r = attempt(first, f, how, 211 + i * 13); if (r.failed) return null; n++; ok += r.away ? 1 : 0 } return ok / n })
      if (won.includes(null)) break
      share = Math.max(...won); const low = Math.min(...won)
      if (share < 0.34) p.head += 8; else if (low > 0.9) p.head -= 5; else break
    }
    if (p.head !== was) out[p.id] = { ...(typeof own[p.id] === 'object' ? own[p.id] : {}), head: p.head }
    log(`${p.id}: ${Math.round(share * 100)}% on the best way out${p.head !== was ? `, head start ${p.head > 0 ? '+' : ''}${p.head} s` : ''}`)
  }
  return out
}
