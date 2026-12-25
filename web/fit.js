// Decides what can happen where, why, and how hard it should be. Everything is worked out from the place and the streets around it.
import { kinds } from './places.js'
import { acts } from './acts.js'

const RUN = 5.2, DRIVE = 11

/** Adds alleys and yards found in the shape of the town to the list of places. */
export function quietPlaces(grid, places) {
  return grid.corners().filter(c => !places.some(p => ['alley', 'yard'].includes(p.kind) && Math.hypot(p.x - c.x, p.z - c.z) < 10)).map((c, i) => ({ id: `${c.trap ? 'yard' : 'alley'}-${i + 1}`, kind: c.trap ? 'yard' : 'alley', x: c.x, y: grid.height(c.x, c.z), z: c.z, face: null, back: null, building: null, area: c.size, hours: null, known: false, source: 'shape', ring: null, acts: null, money: 1, head: 0, ways: c.ways, squares: c.squares }))
}

/**
 * The plan of a town: which mechanics fit which place. Each entry has `why`, a list of facts with numbers,
 * and `level`: easy, fair or hard, from the time you need to vanish against the time the police need to come.
 */
export function plan(grid, places, rules = {}) {
  const off = new Set(rules.off ?? []), hideFrom = grid.spread(places.filter(p => p.squares || p.kind === 'alley' || p.kind === 'yard').flatMap(p => p.squares ?? [grid.nearest(p.x, p.z)])), stations = places.filter(p => p.kind === 'police')
  const gates = grid.gates(), starts = [...stations.map(p => grid.nearest(p.x, p.z, 'car', 30)), ...gates].filter(n => n >= 0), carFrom = starts.length ? grid.spread(starts, 'car') : null, all = [], none = []
  for (const p of places) {
    const n = grid.nearest(p.x, p.z), k = kinds[p.kind], road = grid.nearest(p.x, p.z, 'car', 60)
    if (n < 0 || grid.closed?.has(n)) { none.push({ id: p.id, kind: p.kind, why: 'walled in' }); continue }
    const hide = hideFrom[n] / RUN, police = 12 + (carFrom && road >= 0 && Number.isFinite(carFrom[road]) ? carFrom[road] / DRIVE + Math.hypot(grid.x(road) - p.x, grid.z(road) - p.z) / 3.5 : 45), near = places.filter(q => q !== p && !kinds[q.kind].flat && Math.hypot(q.x - p.x, q.z - p.z) < 60), crowd = k.crowd + near.reduce((s, q) => s + kinds[q.kind].crowd * 0.15, 0)
    const ctx = { hide, police, crowd, road: road >= 0, kind: k }
    let any = false
    for (const [id, act] of Object.entries(acts)) {
      if (!act.fits || off.has(id) || (p.acts && !p.acts.includes(id)) || (k.calm && act.crime)) continue
      const fit = act.fits(p, ctx)
      if (!fit) continue
      any = true
      const margin = act.crime ? police + (k.quick ?? 14) + (act.lead ?? 0) + p.head - (act.takes?.(p) ?? 6) - Math.min(hide, 90) : null, level = margin === null ? null : margin > 18 ? 'easy' : margin > 0 ? 'fair' : 'hard'
      all.push({ score: (act.worth?.(p, ctx) ?? 1) * (p.source === 'guess' ? 0.4 : 1), room: act.room ?? 0, p, place: p.id, kind: p.kind, act: id, level, margin: margin === null ? null : Math.round(margin), pay: +(p.money * (rules.money ?? 1) * (level === 'hard' ? 1.35 : level === 'easy' ? 0.85 : 1)).toFixed(2), why: { ...fit, ...(act.crime && { hide: Number.isFinite(hide) ? Math.round(hide) : null, police: Math.round(police), crowd: +crowd.toFixed(1) }) } })
    }
    if (!any) none.push({ id: p.id, kind: p.kind, why: k.calm ? 'left in peace' : 'nothing fits' })
  }
  // Not everything at every door: the best spots come first, and the next one of the same sort needs some distance. Guessed places give way to real ones.
  const list = [], kept = new Map()
  let crowded = 0
  for (const f of all.sort((a, b) => b.score - a.score)) {
    const { score, room, p, ...entry } = f, near = kept.get(f.act) ?? []
    if (room && !p.acts && near.some(q => Math.hypot(q.x - p.x, q.z - p.z) < room * (p.source === 'guess' ? 1.8 : 1))) { crowded++; continue }
    kept.set(f.act, [...near, p]); list.push(entry)
  }
  return { list, none, crowded, police: { station: stations[0]?.id ?? null, gates: gates.length } }
}

/**
 * Follows what each mechanic leaves behind (loot, a hot car, a description, a chase) to the mechanics that use it up.
 * Returns the chains and the loose ends, with places nearby that could take the missing part.
 */
export function links(found, places) {
  const used = new Set(found.list.map(f => f.act)), has = id => used.has(id) || !acts[id].fits || !!acts[id].spots, make = new Map(), take = new Map()
  for (const [id, a] of Object.entries(acts)) { if (!has(id)) continue; for (const m of a.makes ?? []) make.set(m, [...(make.get(m) ?? []), id]); for (const m of a.takes_up ?? []) take.set(m, [...(take.get(m) ?? []), id]) }
  const chains = [], loose = []
  if (places.some(p => p.kind === 'alley' || p.kind === 'yard')) take.set('search', ['hide'])
  for (const [thing, from] of make) {
    if (thing === 'money' || thing === 'parcel') { if (thing === 'parcel' && !take.has(thing)) loose.push({ thing, from, idea: [] }); continue }
    const to = take.get(thing) ?? []
    if (to.length) chains.push({ thing, from, to })
    else loose.push({ thing, from, idea: Object.entries(acts).filter(([, a]) => a.takes_up?.includes(thing) && a.hosts).flatMap(([id, a]) => places.filter(p => a.hosts.includes(p.kind)).slice(0, 2).map(p => ({ act: id, place: p.id, kind: p.kind, become: a.wants }))) })
  }
  const spend = [...(take.get('money') ?? [])]
  if (make.has('money')) (spend.length ? chains : loose).push(spend.length ? { thing: 'money', from: make.get('money'), to: spend } : { thing: 'money', from: make.get('money'), idea: [] })
  return { chains, loose }
}
