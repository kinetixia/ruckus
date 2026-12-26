// Finds the streets of a three.js game that has no cobblecat map: walks through the scene itself and looks where one can stand.
//   const { grid, places } = readScene(THREE, scene, { start: player.position })
//   const town = new Town({ grid, places })
// Roads are recognised by the name of the mesh or its material (road, street, asphalt, ulica, jezdnia), or given in `roads`.
// Places are objects called after what they are (shop_1, Bank, petrol station) or with userData.place = 'shop'.
import { Grid, WALL, FOOT, ROAD } from './grid.js'
import { kindOf, kinds } from './places.js'

const ROADS = /(^|[^a-z])(road|street|asphalt|tarmac|carriageway|highway|jezdnia|ulica|droga|asfalt)/i, NOT = /side_?walk|pavement|foot|kerb|curb|chodnik|kraw|lamp|light|sign|znak/i, STEP = 0.6, HEAD = 1.75

/**
 * start: where the player stands, the town is what can be reached from there. radius or bounds [x0, z0, x1, z1]: how far to look.
 * skip: objects that move, such as the player and cars. kind(mesh) may answer 'road', 'foot', 'wall' or 'skip' for a mesh.
 * roads: [{ line: [[x, z], ...], width }] for a game whose ground is one piece. places: more places, or false for none from the scene.
 */
/**
 * @param {any} THREE
 * @param {any} root
 * @param {{start?:object,radius?:number,bounds?:number[],cell?:number,skip?:any[],kind?:Function,roads?:object[],places?:object[]}} [options]
 */
export function readScene(THREE, root, { start = { x: 0, y: 0, z: 0 }, radius = 220, bounds, cell = 1, skip = [], kind, roads = [], places = [] } = {}) {
  root.updateMatrixWorld(true)
  const [x0, z0, x1, z1] = bounds ?? around(THREE, root, start, radius, new Set(skip)), w = Math.ceil((x1 - x0) / cell), h = Math.ceil((z1 - z0) / cell)
  if (!(w > 0 && h > 0)) throw new Error('There is nothing to stand on near the start')
  if (w * h > 4e6) throw new Error(`${w} x ${h} squares are too many. Use a smaller radius or a larger cell`)
  const floors = new Array(w * h), blocks = new Array(w * h), out = new Set(skip), found = []
  const put = (n, y, road) => { (floors[n] ??= []).push(road ? { y, road } : { y }) }, block = (n, y) => { const b = (blocks[n] ??= []), q = Math.floor(y * 4); if (!b.includes(q)) b.push(q) }

  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), m = new THREE.Matrix4(), box = new THREE.Box3(), size = new THREE.Vector3()
  const surface = (pos, index, count, road, wall) => {
    for (let i = 0; i + 2 < count; i += 3) {
      const at = k => (index ? index.getX(i + k) : i + k)
      a.fromBufferAttribute(pos, at(0)).applyMatrix4(m); b.fromBufferAttribute(pos, at(1)).applyMatrix4(m); c.fromBufferAttribute(pos, at(2)).applyMatrix4(m)
      const ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z, vx = c.x - a.x, vy = c.y - a.y, vz = c.z - a.z, ny = uz * vx - ux * vz, l = Math.hypot(uy * vz - uz * vy, ny, ux * vy - uy * vx)
      if (l < 1e-9) continue
      const i0 = Math.max(0, Math.floor((Math.min(a.x, b.x, c.x) - x0) / cell)), i1 = Math.min(w - 1, Math.floor((Math.max(a.x, b.x, c.x) - x0) / cell)), j0 = Math.max(0, Math.floor((Math.min(a.z, b.z, c.z) - z0) / cell)), j1 = Math.min(h - 1, Math.floor((Math.max(a.z, b.z, c.z) - z0) / cell))
      if (i1 < i0 || j1 < j0) continue
      if (Math.abs(ny) / l > 0.7) {
        // Flat enough to stand on: its height at the middle of each square.
        const d = -ny
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
          const px = x0 + (i + 0.5) * cell - a.x, pz = z0 + (j + 0.5) * cell - a.z, s = (px * vz - pz * vx) / d, t = (ux * pz - uz * px) / d
          if (s < -1e-6 || t < -1e-6 || s + t > 1 + 1e-6) continue
          const y = a.y + s * uy + t * vy; if (wall) block(j * w + i, y); else put(j * w + i, y, road)
        }
      } else {
        // Steep: whatever it touches is blocked at that height. Long triangles are cut into short steps.
        const n = Math.min(400, Math.ceil(Math.max(Math.hypot(ux, uy, uz), Math.hypot(vx, vy, vz)) / Math.min(0.25, cell * 0.4)))
        for (let p = 0; p <= n; p++) for (let q = 0; q <= n - p; q++) { const s = p / n, t = q / n, i = Math.floor((a.x + s * ux + t * vx - x0) / cell), j = Math.floor((a.z + s * uz + t * vz - z0) / cell); if (i >= 0 && j >= 0 && i < w && j < h) block(j * w + i, a.y + s * uy + t * vy) }
      }
    }
  }
  const walk = (o, road, wall) => {
    if (out.has(o) || o.visible === false || o.userData.ruckus === false) return
    const what = kind?.(o), name = `${o.name} ${[o.material].flat().map(x => x?.name ?? '').join(' ')} ${o.userData.surface ?? ''}`
    if (what === 'skip') return
    if (what) { road = what === 'road'; wall = what === 'wall' } else if (NOT.test(name)) road = false; else if (ROADS.test(name)) road = true
    if (places !== false) { const k = placeOf(o); if (k) found.push({ o, kind: k }) }
    if (o.isMesh && !o.isSkinnedMesh && o.geometry?.attributes.position) {
      const g = o.geometry, count = g.index?.count ?? g.attributes.position.count; if (!g.boundingBox) g.computeBoundingBox()
      for (let i = 0; i < (o.isInstancedMesh ? o.count : 1); i++) {
        if (o.isInstancedMesh) { o.getMatrixAt(i, m); m.premultiply(o.matrixWorld) } else m.copy(o.matrixWorld)
        box.copy(g.boundingBox).applyMatrix4(m); if (box.max.x < x0 || box.min.x > x1 || box.max.z < z0 || box.min.z > z1) continue
        box.getSize(size); if (Math.max(size.x, size.z) < 1.1 && !wall) continue // posts, bins and hydrants: people walk around them
        surface(g.attributes.position, g.index, count, road, wall)
      }
    }
    for (const k of o.children) walk(k, road, wall)
  }
  walk(root, false, false)

  // From the start outwards, one step up or down at a time. What cannot be reached is a wall, and so are roofs and rooms without a door.
  const line = [], y = new Float32Array(w * h), kindAt = new Uint8Array(w * h), free = (n, v) => !blocks[n]?.some(q => q / 4 > v + 0.35 && q / 4 < v + HEAD) && !floors[n].some(f => f.y > v + 0.45 && f.y < v + HEAD)
  const stand = (n, from, up) => { let best = null; for (const f of floors[n] ?? []) if (Math.abs(f.y - from) <= up && (!best || f.y > best.y)) best = f; return best && free(n, best.y) ? best : null }
  const visit = (n, f) => { kindAt[n] = f.road ? ROAD : FOOT; y[n] = f.y; line.push(n) }
  const si = Math.floor((start.x - x0) / cell), sj = Math.floor((start.z - z0) / cell)
  for (let r = 0; r < 12 && !line.length; r++) for (let j = sj - r; j <= sj + r && !line.length; j++) for (let i = si - r; i <= si + r; i++) { if (i < 0 || j < 0 || i >= w || j >= h) continue; const f = stand(j * w + i, start.y ?? 0, 2.2); if (f) { visit(j * w + i, f); break } }
  if (!line.length) throw new Error('There is nothing to stand on at the start. Pass start: the place where the player stands')
  for (let k = 0; k < line.length; k++) { const n = line[k], i = n % w; for (const o of [i && n - 1, i < w - 1 && n + 1, n - w, n + w]) if (o > 0 && o < kindAt.length && kindAt[o] === WALL && o !== n) { const f = stand(o, y[n], STEP * Math.max(1, cell)); if (f) visit(o, f) } }
  for (const r of roads) for (let i = 1; i < r.line.length; i++) { const [ax, az] = r.line[i - 1], [bx, bz] = r.line[i], dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz || 1, half = (r.width ?? 7) / 2; for (let j = Math.max(0, Math.floor((Math.min(az, bz) - half - z0) / cell)); j <= Math.min(h - 1, (Math.max(az, bz) + half - z0) / cell); j++) for (let k = Math.max(0, Math.floor((Math.min(ax, bx) - half - x0) / cell)); k <= Math.min(w - 1, (Math.max(ax, bx) + half - x0) / cell); k++) { const px = x0 + (k + 0.5) * cell, pz = z0 + (j + 0.5) * cell, t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l)); if (Math.hypot(ax + dx * t - px, az + dz * t - pz) <= half && kindAt[j * w + k]) kindAt[j * w + k] = ROAD } }
  const grid = new Grid({ x0, z0, cell, w, h, kind: kindAt, y }), used = new Set(), list = []
  for (const { o, kind: k } of found) {
    const p = door(grid, box.setFromObject(o), o.userData.door); if (!p) continue
    let id = o.name || k; for (let i = 2; used.has(id); i++) id = `${o.name || k}-${i}`
    used.add(id); list.push({ id, kind: k, at: p.at, facing: p.facing, source: 'scene', ...(o.userData.hours && { hours: o.userData.hours }), ...(kinds[k].flat && { ring: [[box.min.x, box.min.z], [box.max.x, box.min.z], [box.max.x, box.max.z], [box.min.x, box.max.z]] }) })
  }
  return { grid, places: [...list, ...(places || [])] }
}

// "shop_1", "Bank", "petrol station 2". Only the whole name counts, so that "shopping cart" or "bank_holiday_banner" is no place.
function placeOf(o) {
  if (o.userData.place) return kindOf(o.userData.place)
  const t = (o.name ?? '').replace(/([a-z])([A-Z])/g, '$1_$2').toLowerCase().replace(/[\s_.:-]*\d*$/, '').replace(/[\s.:-]+/g, '_').replace(/_?(building|house|front)$/, '')
  return Object.hasOwn(kinds, t) && !['alley', 'yard', 'park', 'square', 'home'].includes(t) ? t : { petrol_station: 'fuel', gas_station: 'fuel', corner_shop: 'convenience', store: 'shop', car_park: 'parking', police_station: 'police', workshop: 'garage', sklep: 'shop', stacja: 'fuel', stacja_paliw: 'fuel', warsztat: 'garage', komisariat: 'police', szpital: 'hospital', apteka: 'pharmacy', jubiler: 'jeweller', kawiarnia: 'cafe', restauracja: 'restaurant', lombard: 'pawn', komis: 'pawn' }[t] ?? null
}
// The door is where the building meets the street: the free square beside it that lies closest to a road.
function door(grid, box, given) {
  if (given) return { at: given, facing: null }
  const { min, max } = box, c = grid.cell, cx = (min.x + max.x) / 2, cz = (min.z + max.z) / 2; let best = null
  const middle = grid.index(cx, cz); if (middle >= 0 && grid.kind[middle] !== WALL) return { at: [cx, grid.height(cx, cz), cz], facing: null }
  for (const [nx, nz, far, half] of [[0, 1, max.z, max.x - min.x], [0, -1, min.z, max.x - min.x], [1, 0, max.x, max.z - min.z], [-1, 0, min.x, max.z - min.z]]) for (const s of [0, -0.25, 0.25]) for (let out = 0.6; out < 4; out += c / 2) {
    const x = nx ? far + nx * out : cx + s * half, z = nz ? far + nz * out : cz + s * half, n = grid.index(x, z); if (n < 0 || grid.kind[n] === WALL) continue
    const l = grid.look(x, z, nx, nz, 40), road = l.road ? roadIn(grid, x, z, nx, nz) : 60, score = road + Math.abs(s) * 8 + out; if (!best || score < best.score) best = { score, at: [x, grid.height(x, z), z], facing: [nx, nz] }
    break
  }
  return best
}
const roadIn = (g, x, z, dx, dz) => { for (let d = 0; d < 40; d += g.cell) { const n = g.index(x + dx * d, z + dz * d); if (n >= 0 && g.kind[n] === ROAD) return d } return 40 }
function around(THREE, root, s, r, skip) {
  const all = new THREE.Box3(), one = new THREE.Box3(), at = [s.x - r, s.z - r, s.x + r, s.z + r]
  const see = o => { if (skip.has(o) || o.visible === false || o.userData.ruckus === false) return; if (o.isMesh && !o.isSkinnedMesh && o.geometry?.attributes.position) { if (o.isInstancedMesh) { o.computeBoundingBox(); one.copy(o.boundingBox) } else { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); one.copy(o.geometry.boundingBox) } all.union(one.applyMatrix4(o.matrixWorld)) } o.children.forEach(see) }
  see(root); return [Math.max(at[0], all.min.x), Math.max(at[1], all.min.z), Math.min(at[2], all.max.x), Math.min(at[3], all.max.z)]
}
