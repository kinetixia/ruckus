// Fixed routes in map coordinates. Distances are in metres along the centreline.
function route({ line, width = 6, speedKph = 40, stops = [], lights = [] }, reverse) {
  const path = reverse ? [...line].reverse() : line,
    parts = []
  let length = 0
  for (let i = 1; i < path.length; i++) {
    const [x, y, z] = path[i - 1],
      [a, b, c] = path[i],
      size = Math.hypot(a - x, c - z)
    if (size < 0.01) continue
    parts.push({ x, y, z, at: length, dx: (a - x) / size, dy: (b - y) / size, dz: (c - z) / size })
    length += size
  }
  if (!length) throw Error('Empty road')
  return {
    parts,
    length,
    limit: Math.min(33, Math.max(3, (Number(speedKph) || 40) / 3.6)),
    offset: Math.min(1.7, width / 4),
    stops,
    lights,
  }
}
function locate(car, lane) {
  const seg = lane.parts.findLast((s) => s.at <= car.at),
    { x, y, z, dx, dy, dz } = seg
  const d = car.at - seg.at
  Object.assign(car, {
    x: x + dx * d - dz * lane.offset,
    y: y + dy * d,
    z: z + dz * d + dx * lane.offset,
    angle: Math.atan2(-dx, -dz),
    vx: dx * car.speed,
    vz: dz * car.speed,
  })
}
export class Traffic {
  constructor(roads, { spacing = 50, max = 100 } = {}) {
    this.time = 0
    this.lanes = []
    this.cars = []
    for (const road of roads) {
      if (road.foot || road.line.length < 2 || this.cars.length >= max) continue
      const first = road.line[0],
        last = road.line.at(-1)
      if (Math.hypot(first[0] - last[0], first[2] - last[2]) > 0.01) continue
      for (const reverse of road.oneway ? [false] : [false, true]) {
        const lane = route(road, reverse),
          index = this.lanes.push(lane) - 1
        const n = Math.min(max - this.cars.length, Math.floor(lane.length / Math.max(9, spacing)))
        for (let i = 0; i < n; i++) {
          const car = {
            lane: index,
            at: ((i + 0.45) * lane.length) / n,
            speed: 0,
            waiting: 0,
            stop: -1,
            type: road.service ?? 'car',
          }
          locate(car, lane)
          this.cars.push(car)
        }
      }
    }
  }
  step(dt, walkers = []) {
    this.time += dt
    // Cars never overtake on these lanes, so the leader stays the next array entry.
    let first = 0
    for (let i = 0; i < this.cars.length; i++) {
      const c = this.cars[i],
        lane = this.lanes[c.lane],
        wrap = (d) => (d + lane.length) % lane.length
      if (this.cars[i - 1]?.lane !== c.lane) first = i
      const lead = this.cars[i + 1]?.lane === c.lane ? this.cars[i + 1] : this.cars[first]
      let gap = lead === c ? Infinity : wrap(lead.at - c.at) - 5.8
      for (const light of lane.lights)
        if ((this.time + (light.phase ?? 0)) % 20 < 9) gap = Math.min(gap, wrap(light.at - c.at))
      if (c.stop >= 0 && wrap(c.at - lane.stops[c.stop]) > 5 && wrap(lane.stops[c.stop] - c.at) > 5) c.stop = -1
      for (let j = 0; j < lane.stops.length; j++) {
        if (c.stop === j) continue
        const d = wrap(lane.stops[j] - c.at)
        gap = Math.min(gap, d)
        if (d < 0.2) {
          c.waiting = 4
          c.stop = j
        }
      }
      const dx = -Math.sin(c.angle),
        dz = -Math.cos(c.angle)
      for (const p of walkers) {
        const x = p.x - c.x,
          z = p.z - c.z,
          along = x * dx + z * dz
        if (along > 0 && Math.abs(z * dx - x * dz) < 1.45) gap = Math.min(gap, along - 3.1)
      }
      c.waiting = Math.max(0, c.waiting - dt)
      const target = c.waiting ? 0 : Math.min(lane.limit, Math.sqrt(Math.max(0, 7 * gap)))
      c.speed = Math.max(0, Math.min(c.speed + 2.2 * dt, Math.max(target, c.speed - 6 * dt), gap / dt))
      c.at = wrap(c.at + c.speed * dt)
      locate(c, lane)
    }
  }
  save() {
    return structuredClone({ time: this.time, cars: this.cars })
  }
  load(data) {
    if (data.cars.some((c) => !this.lanes[c.lane])) throw Error('Roads changed')
    this.time = data.time
    this.cars = structuredClone(data.cars)
  }
}
