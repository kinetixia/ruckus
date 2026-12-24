// Makes the parked cars of a cobblecat map real: they can be stolen, driven, burnt, and the police have to get past them.
//   const city = await loadCity('Street.glb', { ... })
//   const parked = adoptCars(city, town)
//   const view = new TownView(THREE, scene, town, { own: parked.own, ... })   the map draws the ones that nobody touched
//   every frame: parked.update(me)
const like = [['Hatchback', '#7d8286'], ['Sedan', '#1d2023'], ['Hatchback', '#b9bcbd'], ['Van', '#5a1f22'], ['Sedan', '#22364f'], ['Hatchback', '#d8d8d4']]

export function adoptCars(city, town, { near = 26 } = {}) {
  const list = new Map()
  city.props.filter(p => p.kind === 'car').forEach((prop, i) => {
    const o = prop.object, q = o.quaternion, [model, color] = like[Number(/\d+$/.exec(prop.model)?.[0] ?? i) % like.length], id = `parked-${i + 1}`
    const c = town.car(id) ?? town.addCar({ id, model, color, x: o.position.x, z: o.position.z, a: 2 * Math.atan2(q.y, q.w) - Math.PI / 2 })
    list.set(id, { prop, x: o.position.x, z: o.position.z, still: true, c })
  })
  let wait = 0
  return {
    own: c => list.get(c.id)?.still ?? false,
    update({ x, z }) {
      if (wait-- > 0) return
      wait = 12; let changed = false
      for (const [id, s] of list) {
        const c = town.car(id), d = Math.hypot(s.x - x, s.z - z), touched = !c || c.driver || c.stolen || c.wreck || c.siren || Math.hypot(c.x - s.x, c.z - s.z) > 0.2, still = !touched && d > (s.still ? near : near + 10)
        if (still === s.still) continue
        s.still = still; s.prop.object.scale.setScalar(still ? 1 : 1e-4); changed = true
      }
      if (changed) city.sync()
    }
  }
}
