// Finds and reads the town a project has: a cobblecat map, a ready town file, or a small module written for the game.
import { readFile, readdir, stat } from 'node:fs/promises'
import { join, resolve, dirname, basename, extname } from 'node:path'
import { pathToFileURL } from 'node:url'
import { Grid } from '../web/grid.js'

export const json = async (p, none) => { try { return JSON.parse(await readFile(p, 'utf8')) } catch (e) { if (e.code === 'ENOENT' && none !== undefined) return none; throw new Error(e.code === 'ENOENT' ? `There is no file ${p}` : `${p}: ${e.message}`) } }

/** The collision boxes of a cobblecat `-solid.glb`. */
export function readSolids(buffer) {
  const v = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength)
  if (buffer.length < 20 || v.getUint32(0, true) !== 0x46546c67) throw new Error('This is not a .glb file')
  const size = v.getUint32(12, true), doc = JSON.parse(new TextDecoder().decode(buffer.subarray(20, 20 + size))), out = []
  for (const n of doc.nodes ?? []) if (n.extras?.box) out.push({ name: n.name, tag: n.extras.tag, surface: n.extras.surface, box: n.extras.box, position: n.translation ?? [0, 0, 0], rotation: n.rotation ?? [0, 0, 0, 1] })
  if (!out.length) throw new Error('This .glb has no collision boxes. Use the file that ends in -solid.glb')
  return out
}

/** The same boxes from a map in sectors: a `world.json` whose sectors each have a data file. */
export async function sectorSolids(world, dir) {
  const out = []
  for (const s of world.sectors ?? []) if (s.data?.file) out.push(...(await json(join(dir, s.data.file))).solids ?? [])
  if (!out.length) throw new Error('This world.json has no collision boxes')
  return out
}

const skip = new Set(['node_modules', '.git', 'dist', 'build', '.ruckus'])
async function find(dir, depth = 4) {
  const out = []; let world = false, places = null
  for (const e of await readdir(dir, { withFileTypes: true }).catch(() => [])) {
    if (e.isDirectory()) { if (depth && !skip.has(e.name)) out.push(...await find(join(dir, e.name), depth - 1)) } else if (e.name.endsWith('-places.json')) out.push(join(dir, e.name)); else if (e.name === 'world.json') world = true; else if (e.name === 'places.json') places = join(dir, e.name)
  }
  if (world && places) out.push(places) // a map in sectors
  return out
}

/** Returns { name, grid, places, rules, from }. Looks at --town, then for a cobblecat map, then for .ruckus/town.json. */
export async function openTown({ root, dir, town, places, solid }) {
  const rules = await json(join(dir, 'rules.json'), {})
  if (town) {
    const file = resolve(root, town)
    if (extname(file) === '.json') { const o = await json(file); return { name: o.name, grid: Grid.load(o.grid), places: o.places, rules: { ...o.rules, ...rules }, from: file } }
    const mod = await import(pathToFileURL(file).href), o = mod.default ?? mod
    if (!o.places || !(o.grid || (o.at && o.bounds))) throw new Error(`${file} must export places and either grid or bounds with at(x, z)`)
    return { name: o.name ?? basename(file, extname(file)), grid: o.grid ?? Grid.from(o), places: o.places, rules: { ...o.rules, ...rules }, from: file }
  }
  let file = places && resolve(root, places)
  if (!file) { const all = await find(root); if (all.length > 1) all.sort((a, b) => a.length - b.length); file = all[0] ?? null; if (all.length > 1) { const age = await Promise.all(all.map(async f => (await stat(f)).mtimeMs)); file = all[age.indexOf(Math.max(...age))] } }
  if (!file) { const ready = join(dir, 'town.json'), o = await json(ready, null); if (o) return { name: o.name, grid: Grid.load(o.grid), places: o.places, rules: { ...o.rules, ...rules }, from: ready }; throw new Error('No town found. Build a map with cobblecat, or write a small module and pass it with --town (see the skill).') }
  const list = await json(file), world = !solid && basename(file) === 'places.json' ? await json(join(dirname(file), 'world.json'), null) : null
  const glb = solid ? resolve(root, solid) : join(dirname(file), basename(file).replace(/-places\.json$/, '-solid.glb'))
  const solids = world ? await sectorSolids(world, dirname(file)) : readSolids(await readFile(glb).catch(() => { throw new Error(`The ground is missing: ${glb}`) }))
  return { name: list.name ?? basename(file).replace(/-places\.json$/, ''), grid: Grid.fromSolids(solids), places: list, rules, from: file }
}
