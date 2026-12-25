// The ground of a town as squares: wall, footway or road. Paths, sight lines and quiet corners come from it.
export const WALL = 0, FOOT = 1, ROAD = 2
const NEAR = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]]

const EAGER = 1.25 // a search that leans towards its goal looks at far fewer squares, for ways a little longer

// A heap of squares ordered by cost. One is kept for all searches, so that they leave no garbage behind.
class Heap {
  constructor(n = 1024) { this.k = new Float64Array(n); this.v = new Int32Array(n); this.size = 0 }
  clear() { this.size = 0; return this }
  push(key, value) {
    if (this.size === this.k.length) { const k = new Float64Array(this.size * 2), v = new Int32Array(this.size * 2); k.set(this.k); v.set(this.v); this.k = k; this.v = v }
    const { k, v } = this
    let i = this.size++
    while (i > 0) { const up = (i - 1) >> 1; if (k[up] <= key) break; k[i] = k[up]; v[i] = v[up]; i = up }
    k[i] = key; v[i] = value
  }
  pop() {
    const { k, v } = this, top = v[0], n = --this.size, key = k[n], value = v[n]
    if (n) {
      let i = 0
      for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && k[c + 1] < k[c]) c++; if (k[c] >= key) break; k[i] = k[c]; v[i] = v[c]; i = c }
      k[i] = key; v[i] = value
    }
    return top
  }
}

// Everything that cannot be reached from a road or from the edge of the map.
function cutOff(kind, w, h) {
  const seen = new Uint8Array(w * h), out = []
  for (let n = 0; n < kind.length; n++) {
    if (seen[n] || kind[n] === WALL) continue
    const part = [n]; let open = false; seen[n] = 1
    for (let k = 0; k < part.length; k++) {
      const m = part[k], i = m % w; if (kind[m] === ROAD || i === 0 || i === w - 1 || m < w || m >= w * (h - 1)) open = true
      for (const o of [i && m - 1, i < w - 1 && m + 1, m - w, m + w]) if (o > 0 && o < kind.length && !seen[o] && kind[o] !== WALL) { seen[o] = 1; part.push(o) }
    }
    if (!open) for (const m of part) out.push(m)
  }
  return out
}
/** Houses are often only walls. What lies between them and cannot be reached is the inside, and counts as wall too. */
export function fillInside(kind, w, h) { for (const n of cutOff(kind, w, h)) kind[n] = WALL }

const FENCE = /^(fence|wall|hedge|retaining_wall)([ _.\d]|$)/i

export class Grid {
  constructor({ x0, z0, cell, w, h, kind, y = null }) {
    Object.assign(this, { x0, z0, cell, w, h, kind, y })
    this.room = this.measureRoom(); this.busy = new Uint8Array(w * h); this.cost = new Float64Array(w * h); this.from = new Int32Array(w * h); this.mark = new Int32Array(w * h); this.round = 0; this.heap = new Heap(); this.tolls = {}
  }

  /** `at(x, z)` answers what is there: 'wall', 'foot', 'road', or { kind, y } with the height. */
  static from({ bounds: [x0, z0, x1, z1], cell = 1, at }) {
    const w = Math.ceil((x1 - x0) / cell), h = Math.ceil((z1 - z0) / cell), kind = new Uint8Array(w * h), y = new Float32Array(w * h), names = { wall: WALL, foot: FOOT, road: ROAD }
    let high = false
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const a = at(x0 + (i + 0.5) * cell, z0 + (j + 0.5) * cell), o = typeof a === 'object' && a ? a : { kind: a }
      kind[j * w + i] = names[o.kind] ?? WALL
      if (o.y !== undefined) { y[j * w + i] = o.y; high = true }
    }
    return new Grid({ x0, z0, cell, w, h, kind, y: high ? y : null })
  }

  /** From the collision boxes of a cobblecat map: { name, tag, surface, box, position, rotation }. */
  static fromSolids(solids, { cell = 1 } = {}) {
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity
    const shape = solids.map(s => {
      const [x, y, z, w] = s.rotation ?? [0, 0, 0, 1], X = [1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y)], Y = [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)], Z = [2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y)], r = Math.hypot(s.box[0], s.box[1], s.box[2]) / 2
      const tag = String(s.tag ?? '').toLowerCase().replace('smith', '')
      return { s, X, Y, Z, r, building: tag === 'building', fence: tag === 'building' && FENCE.test(s.name ?? ''), prop: tag === 'prop', road: tag === 'road' && /asphalt|cobble|concrete/i.test(s.surface ?? 'asphalt') }
    }).filter(o => !o.prop)
    for (const { s, r, building } of shape) if (!building) { x0 = Math.min(x0, s.position[0] - r); x1 = Math.max(x1, s.position[0] + r); z0 = Math.min(z0, s.position[2] - r); z1 = Math.max(z1, s.position[2] + r) }
    if (!(x1 > x0)) throw new Error('This map has no ground')
    const w = Math.ceil((x1 - x0) / cell), h = Math.ceil((z1 - z0) / cell), kind = new Uint8Array(w * h), y = new Float32Array(w * h).fill(-Infinity)
    const paint = (o, act, more) => {
      const [px, py, pz] = o.s.position, [bw, bh, bd] = o.s.box, i1 = Math.min(w - 1, Math.floor((px + o.r - x0) / cell)), j1 = Math.min(h - 1, Math.floor((pz + o.r - z0) / cell))
      for (let j = Math.max(0, Math.floor((pz - o.r - z0) / cell)); j <= j1; j++) for (let i = Math.max(0, Math.floor((px - o.r - x0) / cell)); i <= i1; i++) {
        const dx = x0 + (i + 0.5) * cell - px, dz = z0 + (j + 0.5) * cell - pz, dy = (bh / 2 - o.Y[0] * dx - o.Y[2] * dz) / (o.Y[1] || 1)
        if (Math.abs(dx * o.X[0] + dy * o.X[1] + dz * o.X[2]) <= bw / 2 + (o.fence && bw > bd ? 0 : more) && Math.abs(dx * o.Z[0] + dy * o.Z[1] + dz * o.Z[2]) <= bd / 2 + (o.fence && bd >= bw ? 0 : more)) act(j * w + i, py + dy)
      }
    }
    for (const o of shape) if (!o.building) paint(o, (i, top) => { if (top > y[i] - 0.02) { y[i] = Math.max(y[i], top); kind[i] = o.road ? ROAD : FOOT } }, 0)
    for (const o of shape) if (o.building && !o.fence) paint(o, i => { kind[i] = WALL }, 0.15)
    for (let i = 0; i < y.length; i++) if (y[i] === -Infinity) y[i] = 0
    fillInside(kind, w, h)
    // Fences come after that, so a garden stays a garden. They are thinner than a square, so each is made just thick enough to have no holes.
    for (const o of shape) if (o.fence) paint(o, i => { kind[i] = WALL }, Math.max(0.15, cell / 2 - Math.min(o.s.box[0], o.s.box[2]) / 2))
    const grid = new Grid({ x0, z0, cell, w, h, kind, y }); if (shape.some(o => o.fence)) grid.closed = new Set(cutOff(kind, w, h)) // gardens without a way in
    return grid
  }

  // Squares to the nearest wall, up to 6.
  measureRoom() {
    const { w, h, kind } = this, r = new Uint8Array(w * h)
    for (let i = 0; i < r.length; i++) r[i] = kind[i] === WALL ? 0 : 6
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const n = j * w + i; if (r[n]) r[n] = Math.min(r[n], 1 + (i ? r[n - 1] : 0), 1 + (j ? r[n - w] : 0), 1 + (i && j ? r[n - w - 1] : 0), 1 + (j && i < w - 1 ? r[n - w + 1] : 0)) }
    for (let j = h - 1; j >= 0; j--) for (let i = w - 1; i >= 0; i--) { const n = j * w + i; if (r[n]) r[n] = Math.min(r[n], 1 + (i < w - 1 ? r[n + 1] : 0), 1 + (j < h - 1 ? r[n + w] : 0), 1 + (i < w - 1 && j < h - 1 ? r[n + w + 1] : 0), 1 + (j < h - 1 && i ? r[n + w - 1] : 0)) }
    return r
  }

  index(x, z) { const i = Math.floor((x - this.x0) / this.cell), j = Math.floor((z - this.z0) / this.cell); return i < 0 || j < 0 || i >= this.w || j >= this.h ? -1 : j * this.w + i }
  x(n) { return this.x0 + ((n % this.w) + 0.5) * this.cell }
  z(n) { return this.z0 + (Math.floor(n / this.w) + 0.5) * this.cell }
  height(x, z) { const n = this.y ? this.index(x, z) : -1; return n < 0 ? 0 : this.y[n] }
  free(x, z) { const n = this.index(x, z); return n >= 0 && this.kind[n] !== WALL }

  // How hard a square is to cross. Drivers stay off the pavement unless they must, walkers prefer it.
  toll(n, mode) { const t = (this.tolls[mode] ?? this.measureTolls(mode))[n]; return t && mode === 'car' && this.busy[n] ? t + 8 : t }
  measureTolls(mode) {
    const { kind, room, cell } = this, out = new Float32Array(kind.length)
    for (let n = 0; n < out.length; n++) {
      const k = kind[n]
      if (k === WALL) continue
      if (mode === 'car') out[n] = room[n] * cell < 1.5 ? 0 : k === ROAD ? (room[n] * cell < 2.5 ? 1.6 : 1) : 5
      else if (mode === 'run') out[n] = room[n] < 2 ? 1.3 : 1
      else out[n] = (k === ROAD ? 3 : 1) * (room[n] < 2 ? 1.5 : 1)
    }
    return (this.tolls[mode] = out)
  }
  /** One bit for each of the eight neighbours that can be stepped to: no wall, no cut corner, no ledge. */
  get doors() {
    if (this.open) return this.open
    const { w, h, kind, y, cell } = this, out = new Uint8Array(w * h)
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const n = j * w + i; let bits = 0
      if (kind[n]) for (let k = 0; k < 8; k++) {
        const [di, dj, d] = NEAR[k], x = i + di, z = j + dj, m = z * w + x
        if (x < 0 || z < 0 || x >= w || z >= h || !kind[m] || (di && dj && (!kind[j * w + x] || !kind[z * w + i])) || (y && Math.abs(y[m] - y[n]) > 0.75 * cell * d)) continue
        bits |= 1 << k
      }
      out[n] = bits
    }
    return (this.open = out)
  }

  /** Squares joined by a way carry the same number. */
  zones(mode) {
    const key = mode === 'car' ? 'car' : 'foot'
    if (this.zoned?.[key]) return this.zoned[key]
    const { w, h, doors } = this, out = new Int32Array(w * h), line = new Int32Array(w * h); let id = 0
    for (let s = 0; s < out.length; s++) {
      if (out[s] || !this.pass(s, key)) continue
      out[s] = ++id; line[0] = s
      for (let a = 0, b = 1; a < b; a++) { const n = line[a]; for (let k = 0; k < 8; k++) { if (!(doors[n] >> k & 1)) continue; const m = n + NEAR[k][0] + NEAR[k][1] * w; if (out[m] || !this.pass(m, key)) continue; out[m] = id; line[b++] = m } }
    }
    this.zoned = { ...this.zoned, [key]: out }
    return out
  }
  pass(n, key) { return key === 'car' ? this.room[n] * this.cell >= 1.5 : this.kind[n] !== WALL }

  /** The nearest usable square within `far` metres, or -1. With `from`, only squares one can reach from there. */
  nearest(x, z, mode = 'run', far = 14, from = -1) {
    const zone = from >= 0 ? this.zones(mode) : null
    const ci = Math.floor((x - this.x0) / this.cell), cj = Math.floor((z - this.z0) / this.cell), R = Math.ceil(far / this.cell)
    for (let r = 0; r <= R; r++) {
      let best = -1, least = Infinity
      for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i += j === cj - r || j === cj + r ? 1 : Math.max(1, 2 * r)) {
        if (i < 0 || j < 0 || i >= this.w || j >= this.h) continue
        const n = j * this.w + i, t = this.toll(n, mode)
        if (!t || (zone && zone[n] !== zone[from]) || (mode === 'car' && t > 4 && r < R / 2)) continue
        const d = (i - ci) ** 2 + (j - cj) ** 2
        if (d < least) { least = d; best = n }
      }
      if (best >= 0) return best
    }
    return -1
  }

  /** A way from a to b as points { x, z }, or null. */
  path(a, b, mode = 'walk', most = 90000) {
    const s = this.nearest(a.x, a.z, mode), e = s < 0 ? -1 : this.nearest(b.x, b.z, mode, mode === 'car' ? 40 : 14, s)
    if (s < 0 || e < 0) return null
    const { w, cost, from, mark, doors, busy } = this, tolls = this.tolls[mode] ?? this.measureTolls(mode), car = mode === 'car', round = ++this.round, heap = this.heap.clear(), ex = e % w, ey = Math.floor(e / w), rest = n => { const x = n % w, dx = Math.abs(x - ex), dy = Math.abs((n - x) / w - ey); return dx > dy ? dx + 0.4142 * dy : dy + 0.4142 * dx }
    const hop = NEAR.map(([i, j]) => i + j * w)
    cost[s] = 0; from[s] = -1; mark[s] = round; heap.push(rest(s) * EAGER, s)
    let near = s, least = rest(s), steps = 0
    while (heap.size && steps++ < most) {
      const n = heap.pop()
      if (n === e) { near = e; break }
      const base = cost[n], way = doors[n]
      for (let k = 0; k < 8; k++) {
        if (!(way >> k & 1)) continue
        const m = n + hop[k]; let t = tolls[m]
        if (!t) continue
        if (car && busy[m]) t += 8
        const c = base + (k < 4 ? t : t * Math.SQRT2)
        if (mark[m] === round && cost[m] <= c + 1e-9) continue
        const r = rest(m); if (r < least) { least = r; near = m }
        mark[m] = round; cost[m] = c; from[m] = n; heap.push(c + r * EAGER, m)
      }
    }
    if (near !== e && least * this.cell > 12) return null
    const line = []
    for (let n = near; n >= 0; n = from[n]) line.push(n)
    return this.smooth(line.reverse(), mode)
  }
  // Leaves out the points between which one can simply go straight.
  smooth(line, mode) {
    const out = [], far = mode === 'car' ? 14 : 30, p = n => ({ x: this.x(n), z: this.z(n) })
    let i = 0
    while (i < line.length - 1) {
      let k = Math.min(line.length - 1, i + far)
      while (k > i + 1 && !this.straight(line[i], line[k], mode)) k -= k - i > 8 ? 4 : 1
      i = Math.max(k, i + 1); out.push(p(line[i]))
    }
    return out.length ? out : [p(line[0])]
  }
  straight(a, b, mode) {
    const w = this.w, ax = (a % w) + 0.5, ay = Math.floor(a / w) + 0.5, dx = (b % w) + 0.5 - ax, dy = Math.floor(b / w) + 0.5 - ay, l = Math.hypot(dx, dy), n = Math.ceil(l * 2.5), sx = (-dy / l) * 0.35, sy = (dx / l) * 0.35, most = Math.max(this.toll(a, mode), this.toll(b, mode)) + 0.01
    for (let k = 1; k < n; k++) for (const s of [-1, 1]) { const m = Math.floor(ay + (dy * k) / n + sy * s) * w + Math.floor(ax + (dx * k) / n + sx * s), t = this.toll(m, mode); if (!t || t > most) return false }
    return true
  }

  /** Metres of way from the nearest of `starts` (squares) to every square, up to `far`. Infinity where nobody gets. */
  spread(starts, mode = 'run', far = Infinity) {
    const { w, h, doors } = this, out = new Float32Array(w * h).fill(Infinity), heap = this.heap.clear()
    for (const s of starts) if (s >= 0) { out[s] = 0; heap.push(0, s) }
    while (heap.size) {
      const n = heap.pop(), base = out[n], way = doors[n]
      if (base > far) break
      for (let k = 0; k < 8; k++) {
        if (!(way >> k & 1)) continue
        const m = n + NEAR[k][0] + NEAR[k][1] * w, t = this.toll(m, mode)
        if (!t) continue
        const c = base + (mode === 'car' ? Math.min(t, 2) : 1) * NEAR[k][2] * this.cell
        if (c < out[m] - 1e-4) { out[m] = c; heap.push(c, m) }
      }
    }
    return out
  }

  /** Is there a free line of sight? Walls block it. */
  sight(ax, az, bx, bz) {
    const c = this.cell, dx = bx - ax, dz = bz - az, d = Math.hypot(dx, dz), n = Math.ceil(d / (c * 0.6))
    for (let k = 1; k < n; k++) { const m = this.index(ax + (dx * k) / n, az + (dz * k) / n); if (m >= 0 && this.kind[m] === WALL) return false }
    return true
  }
  /** Metres to the first wall in a direction, and whether a road lies on the way. */
  look(x, z, dx, dz, far) {
    let road = false
    for (let d = this.cell; d < far; d += this.cell) { const n = this.index(x + dx * d, z + dz * d); if (n < 0) return { d: far, road }; if (this.kind[n] === WALL) return { d, road }; if (this.kind[n] === ROAD) road = true }
    return { d: far, road }
  }

  /**
   * Finds alleys and yards from the shape of the town alone: places few streets can see.
   * Each has the squares it covers, the number of ways out and `trap`, true when there is just one.
   */
  corners({ least = 14, most = 60 } = {}) {
    const step = Math.max(1, Math.round(2 / this.cell)), w = Math.ceil(this.w / step), h = Math.ceil(this.h / step), quiet = new Uint8Array(w * h), open = new Uint8Array(w * h), rays = Array.from({ length: 16 }, (_, k) => [Math.cos((k * Math.PI) / 8), Math.sin((k * Math.PI) / 8)]), at = n => Math.floor(n / w) * step * this.w + (n % w) * step
    const at4 = c => { const out = []; for (let b = 0; b < step; b++) for (let a = 0; a < step; a++) { const x = (c % w) * step + a, y = Math.floor(c / w) * step + b; if (x < this.w && y < this.h && this.kind[y * this.w + x] !== WALL) out.push(y * this.w + x) } return out }
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const n = j * step * this.w + i * step
      if (this.kind[n] === WALL || this.closed?.has(n)) continue
      open[j * w + i] = 1
      if (this.kind[n] === ROAD) continue
      const x = this.x(n), z = this.z(n)
      let roads = 0, sum = 0, walls = 0
      for (const [dx, dz] of rays) { const l = this.look(x, z, dx, dz, 40); if (l.road) roads++; if (l.d < 40) walls++; sum += l.d }
      if (roads <= 2 && walls >= 13 && sum / 16 < 13) quiet[j * w + i] = 1
    }
    const seen = new Uint8Array(w * h), found = [], sides = [[1, 0], [-1, 0], [0, 1], [0, -1]]
    for (let s = 0; s < quiet.length; s++) {
      if (!quiet[s] || seen[s]) continue
      const cells = [s], edge = new Set(); seen[s] = 1
      for (let k = 0; k < cells.length && cells.length < most * 6; k++) { const i = cells[k] % w, j = Math.floor(cells[k] / w); for (const [di, dj] of sides) { const x = i + di, y = j + dj, m = y * w + x; if (x < 0 || y < 0 || x >= w || y >= h || !open[m]) continue; if (quiet[m]) { if (!seen[m]) { seen[m] = 1; cells.push(m) } } else edge.add(m) } }
      if (cells.length * step * step * this.cell ** 2 < least) continue
      // Neighbouring edge squares are one way out.
      let ways = 0
      const left = new Set(edge)
      for (const e of edge) { if (!left.delete(e)) continue; ways++; const q = [e]; while (q.length) { const n = q.pop(), i = n % w, j = Math.floor(n / w); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const m = (j + b) * w + i + a; if (i + a >= 0 && i + a < w && left.delete(m)) q.push(m) } } }
      if (!ways) continue
      let best = cells[0], score = -1
      for (const c of cells) { const i = c % w, j = Math.floor(c / w); let d = 0; for (const [di, dj] of [...sides, [1, 1], [-1, -1], [1, -1], [-1, 1]]) d += quiet[(j + dj) * w + i + di] ? 1 : 0; if (d > score) { score = d; best = c } }
      const n = at(best)
      found.push({ x: this.x(n), z: this.z(n), size: Math.round(cells.length * (step * this.cell) ** 2), ways, trap: ways < 2, squares: cells.flatMap(at4) })
    }
    return found
  }

  /** Road squares where the map ends, the ways into town. */
  gates() {
    const edge = [], { w, h } = this, near = Math.max(2, Math.round(4 / this.cell))
    for (let n = 0; n < this.kind.length; n++) {
      if (this.kind[n] !== ROAD || this.toll(n, 'car') !== 1) continue
      const i = n % w, j = Math.floor(n / w)
      if (i < near || j < near || i >= w - near || j >= h - near) edge.push(n)
    }
    const out = []
    for (const n of edge) if (!out.some(m => Math.hypot(this.x(n) - this.x(m), this.z(n) - this.z(m)) < 12)) out.push(n)
    if (out.length > 1) return out
    // A round or ragged map has no roads at the rim of the grid. Then cars come in where the main road network ends far out.
    const zone = this.zones('car'), size = new Map()
    for (const v of zone) if (v) size.set(v, (size.get(v) ?? 0) + 1)
    const main = [...size].sort((a, b) => b[1] - a[1])[0]?.[0], ends = Array(16).fill(-1), far = n => Math.hypot(n % w - w / 2, Math.floor(n / w) - h / 2)
    for (let n = 0; n < this.kind.length; n++) if (this.kind[n] === ROAD && zone[n] === main && this.toll(n, 'car') === 1) { const k = Math.floor(((Math.atan2(Math.floor(n / w) - h / 2, n % w - w / 2) + Math.PI) / (2 * Math.PI)) * 16) % 16; if (ends[k] < 0 || far(n) > far(ends[k])) ends[k] = n }
    const most = Math.max(0, ...ends.filter(n => n >= 0).map(far))
    for (const n of ends) if (n >= 0 && far(n) > most * 0.7 && !out.some(m => Math.hypot(this.x(n) - this.x(m), this.z(n) - this.z(m)) < 20)) out.push(n)
    return out
  }

  /** Short text for a file. `Grid.load` reads it. */
  save() {
    const runs = []
    for (let n = 0; n < this.kind.length;) { let k = n; while (k < this.kind.length && this.kind[k] === this.kind[n]) k++; runs.push('wfr'[this.kind[n]] + (k - n).toString(36)); n = k }
    const o = { x0: this.x0, z0: this.z0, cell: this.cell, w: this.w, h: this.h, kind: runs.join(' ') }
    if (this.y) { const low = this.y.reduce((a, b) => Math.min(a, b), Infinity); let last = 0; o.low = low; o.y = Array.from(this.y, v => { const c = Math.round((v - low) * 20), d = c - last; last = c; return d }).join(',').replace(/(?:(?<=^|,)0,){3,}/g, m => `z${m.length / 2},`) }
    return o
  }
  static load(o) {
    const kind = new Uint8Array(o.w * o.h)
    let n = 0
    for (const r of o.kind.split(' ')) { const k = 'wfr'.indexOf(r[0]), c = parseInt(r.slice(1), 36); kind.fill(k, n, n + c); n += c }
    if (n !== kind.length) throw new Error('The ground file is damaged')
    let y = null
    if (o.y) { y = new Float32Array(kind.length); let last = 0, i = 0; for (const s of o.y.split(',')) if (s[0] === 'z') { const c = Number(s.slice(1)); y.fill(o.low + last / 20, i, i + c); i += c } else { last += Number(s); y[i++] = o.low + last / 20 } }
    return new Grid({ ...o, kind, y })
  }
}
