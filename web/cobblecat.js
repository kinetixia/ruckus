// Makes the parked cars of a cobblecat map real: they can be stolen, driven, burnt, and the police have to get past them.
//   const city = await loadCity('Street.glb', { ... })
//   const parked = adoptCars(city, town)
//   const view = new TownView(THREE, scene, town, { own: parked.own, ... })   the map draws the ones that nobody touched
//   every frame: parked.update(me)
// A world that loads and drops its sectors around the player (ferret's openWorld) works the same way. Its cars come and go with their
// sector, and those that somebody touched stay in the town.
const like = [['Hatchback', '#7d8286'], ['Sedan', '#1d2023'], ['Hatchback', '#b9bcbd'], ['Van', '#5a1f22'], ['Sedan', '#22364f'], ['Hatchback', '#d8d8d4']]
const FIRST = 'parked-', sectorOf = id => String(id).slice(0, String(id).lastIndexOf('/'))

export function adoptCars(city, town, { near = 26 } = {}) {
  const list = new Map(), lost = new Set(); let wait = 0, count = 0
  const touched = (c, [x, z]) => !c || !!(c.driver || c.stolen || c.wreck || c.siren || c.health < 100) || Math.hypot(c.x - x, c.z - z) > 0.2
  const show = (s, still) => { s.still = still; s.prop.object.scale.setScalar(still ? 1 : 1e-4) }
  const make = (id, s) => {
    const [x, z] = s.home, own = s.prop.id === undefined ? {} : same(id)
    town.addCar({ id, model: s.like[0], color: s.like[1], x, z, a: s.a, ...own }).home = s.home
  }
  const add = prop => {
    if (prop.kind !== 'car') return false
    const o = prop.object, q = o.quaternion, n = count++, id = FIRST + (prop.id ?? n + 1); if (list.get(id)?.prop === prop) return false
    const s = { prop, home: [o.position.x, o.position.z], a: 2 * Math.atan2(q.y, q.w) - Math.PI / 2, like: like[Number(/\d+$/.exec(prop.model)?.[0] ?? n) % like.length], still: true }
    list.set(id, s); if (!town.car(id) && !lost.has(id)) make(id, s)
    // Somebody took it earlier, so the place stays empty. A world may also remember it hidden, although it stands there again.
    const still = !touched(town.car(id), s.home), was = o.scale.x > 0.01; show(s, still); return was !== still
  }
  const drop = id => { const s = list.get(id), c = town.car(id); list.delete(id); if (!c) lost.add(id); else if (!touched(c, s.home)) town.removeCar(c) }

  // Sector worlds and cobblecat from 0.6 on can update a single prop. Older maps place all of them again.
  const sync = changed => { if (city.on || city.sync.length) for (const p of changed) city.sync(p); else if (changed.length) city.sync() }

  sync(city.props.filter(add))
  const hear = (name, f) => { const off = city.on?.(name, f); return typeof off === 'function' ? off : () => (city.off ? city : city.world)?.off?.(name, f) }
  const off = [
    hear('data', (sector, { props = [] } = {}) => { sync(props.filter(add)) }),
    hear('gone', sector => { const key = String(sector?.id ?? sector); for (const [id, s] of [...list]) if (s.prop.id !== undefined && sectorOf(s.prop.id) === key) drop(id) })
  ]
  return {
    own: c => list.get(c.id)?.still ?? false,
    update({ x, z }) {
      if (wait-- > 0) return
      wait = 12; const changed = []
      for (const [id, s] of list) {
        const c = town.car(id), d = Math.hypot(s.home[0] - x, s.home[1] - z), still = !touched(c, s.home) && d > (s.still ? near : near + 10)
        if (!c) lost.add(id)
        if (still !== s.still) { show(s, still); changed.push(s.prop) }
      }
      sync(changed)
    },
    /** Cars of the map that are gone for good, for a saved game. */
    save: () => [...lost],
    /** After `town.load`: the sectors around the player may be other ones than when the game was saved. */
    load(gone = []) {
      lost.clear(); for (const id of gone) lost.add(id)
      for (const c of [...town.cars]) if (c.home && !list.has(c.id) && !touched(c, c.home)) town.removeCar(c)
      for (const [id, s] of list) if (!town.car(id) && !lost.has(id)) make(id, s)
      wait = 0
    },
    dispose() { for (const f of off) f() }
  }
}

// A car that comes back with its sector is the same one again: same plate, same fuel. It takes no chance from the town's seed.
function same(id) {
  let h = 2166136261; for (const ch of id) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  const next = () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h ^= h >>> 13; return (h >>> 0) / 4294967296 }, L = 'ABCDEFGHJKLMNPRSTUWXYZ', letter = () => L[Math.floor(next() * L.length)]
  next(); return { plate: `R${letter()}${letter()} ${Array.from({ length: 4 }, () => Math.floor(next() * 10)).join('')}${letter()}`, guarded: next(), fuel: 0.25 + 0.7 * next() }
}
