import { openTown } from '../src/town.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, writeFile, readFile, readdir, mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import vm from 'node:vm'
import { main } from '../src/cli.mjs'
import { attempt } from '../src/play.mjs'
import { Town, Host } from '../web/bundle.js'
import town from './town.mjs'

const here = new URL('./town.mjs', import.meta.url).pathname, folder = () => mkdtemp(join(tmpdir(), 'ruckus-'))
const run = async (root, ...a) => { const out = [], code = await main(a, s => out.push(s), root); return { code, text: out.join('\n') } }
function glb(nodes) { const doc = Buffer.from(JSON.stringify({ asset: { version: '2.0' }, nodes })), pad = Buffer.concat([doc, Buffer.alloc((4 - (doc.length % 4)) % 4, 32)]), h = Buffer.alloc(20); h.writeUInt32LE(0x46546c67, 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(20 + pad.length, 8); h.writeUInt32LE(pad.length, 12); h.writeUInt32LE(0x4e4f534a, 16); return Buffer.concat([h, pad]) }

test('plan, links, map and bake work on a module', async () => {
  const d = await folder(), p = await run(d, 'plan', '--town', here); assert.equal(p.code, 0); assert.match(p.text, /petrol station/); assert.match(p.text, /left in peace: school/)
  assert.equal((await run(d, 'links', '--town', here)).code, 0); await run(d, 'map', '--town', here); assert.match(await readFile(join(d, '.ruckus/map.svg'), 'utf8'), /^<svg/)
  await run(d, 'bake', '--town', here); assert.equal(await readFile(join(d, '.ruckus/.gitignore'), 'utf8'), '*\n')
  const file = JSON.parse(await readFile(join(d, '.ruckus/town.json'), 'utf8')), a = new Town(file), b = new Town(town); assert.deepEqual(a.plan.list, JSON.parse(JSON.stringify(b.plan.list))); assert.equal(a.quiet.size, b.quiet.size)
  assert.equal((await run(d, 'plan')).code, 0) // finds the baked file by itself
})
test('a cobblecat map is found by itself, rules change it', async () => {
  const d = await folder(), m = join(d, '.cobblecat/web'); await mkdir(m, { recursive: true }); await mkdir(join(d, '.ruckus'))
  await writeFile(join(m, 'X-solid.glb'), glb([{ extras: { tag: 'ground', surface: 'Pavement', box: [80, 1, 80] }, translation: [0, -0.5, 0] }, { extras: { tag: 'road', surface: 'Asphalt', box: [80, 1, 8] }, translation: [0, -0.48, 0] }, { extras: { tag: 'building', surface: 'Brick', box: [20, 9, 10] }, translation: [0, 4.5, 12] }]))
  await writeFile(join(m, 'X-places.json'), JSON.stringify({ format: 'cobblecat-places', version: 1, name: 'X', places: [{ id: 'a/front0', kind: 'shop', at: [0, 0, 12], entrances: [{ at: [0, 0, 6.6], facing: [0, -1] }], source: 'map' }], roads: [], areas: [] }))
  await writeFile(join(d, '.ruckus/rules.json'), '{"places":{"a/front0":{"kind":"bank"}}}')
  const p = await run(d, 'plan'); assert.match(p.text, /X-places\.json/); assert.match(p.text, /bank .*robbery/); assert.match(p.text, /edge of the map/)
})
test('a cobblecat map in sectors is found and read like a whole one', async () => {
  const d = await folder(), m = join(d, 'public/cobblecat/x'); await mkdir(join(m, 'data'), { recursive: true }); const box = (tag, surface, size, position) => ({ tag, surface, box: size, position, rotation: [0, 0, 0, 1] })
  await writeFile(join(m, 'data/-1_0.json'), JSON.stringify({ solids: [box('ground', 'Pavement', [40, 1, 80], [-20, -0.5, 0]), box('road', 'Asphalt', [40, 1, 8], [-20, -0.48, 0])] }))
  await writeFile(join(m, 'data/0_0.json'), JSON.stringify({ solids: [box('ground', 'Pavement', [40, 1, 80], [20, -0.5, 0]), box('road', 'Asphalt', [40, 1, 8], [20, -0.48, 0]), box('building', 'Brick', [20, 9, 10], [12, 4.5, 12])] }))
  await writeFile(join(m, 'world.json'), JSON.stringify({ format: 'sectors', version: 1, size: 64, info: { places: 'places.json' }, sectors: [{ id: '-1_0', data: { file: 'data/-1_0.json' } }, { id: '0_0', data: { file: 'data/0_0.json' } }, { id: '1_0' }] }))
  await writeFile(join(m, 'places.json'), JSON.stringify({ format: 'cobblecat-places', version: 1, name: 'X', places: [{ id: 'a/front0', kind: 'shop', at: [12, 0, 12], entrances: [{ at: [12, 0, 6.6], facing: [0, -1] }], source: 'map' }], roads: [], areas: [] }))
  const t = await openTown({ root: d, dir: join(d, '.ruckus') }), at = (x, z) => t.grid.kind[t.grid.index(x, z)]; assert.equal(t.name, 'X'); assert.equal(at(-30, 0), 2); assert.equal(at(30, 0), 2); assert.equal(at(12, 12), 0); assert.match((await run(d, 'plan')).text, /robbery/)
})
test('a missing town and bad options are said plainly', async () => { const d = await folder(); await assert.rejects(run(d, 'plan'), /No town found/); await assert.rejects(run(d, 'play', '--town', here, '--runs', '0'), /--runs/); await assert.rejects(run(d, 'install', '--for', 'atari'), /--for/) })
test('install copies what the engines need', async () => {
  const d = await folder(); await run(d, 'install', 'src'); assert.ok((await readdir(join(d, 'src/ruckus'))).includes('index.js')); const { Town: T } = await import(join(d, 'src/ruckus/index.js')); assert.ok(new T(town).plan.list.length)
  await run(d, 'install', '--for', 'godot'); assert.deepEqual((await readdir(join(d, 'ruckus'))).sort(), ['Ruckus.cs', 'RuckusTown.cs', 'ruckus.js']); await run(d, 'install', '--for', 'unity'); assert.equal((await readdir(join(d, 'Assets/Ruckus'))).length, 3)
})
test('the command starts from any folder', async () => { const { stdout } = await promisify(execFile)(process.execPath, [new URL('../src/cli.mjs', import.meta.url).pathname, '--help'], { cwd: tmpdir() }); assert.match(stdout, /^ruckus:/) })
test('escapes depend on what the player does', () => {
  const base = new Town(town), f = base.plan.list.find(f => f.place === 'market' && f.act === 'robbery'), all = ['run', 'hide', 'change'].flatMap(how => [1, 2, 3, 4].map(i => attempt(base, f, how, i * 31)))
  assert.ok(all.every(r => !r.failed && r.money > 0)); assert.ok(all.some(r => r.away)); assert.ok(all.some(r => r.busted || !r.away))
})
test('the packed file for other engines behaves like the modules', async () => {
  const box = vm.createContext({ console }); vm.runInContext(await readFile(new URL('../dist/ruckus.js', import.meta.url), 'utf8') + '\nthis.Ruckus = Ruckus', box)
  const text = JSON.stringify({ grid: town.grid.save(), places: town.places }), go = H => { const h = new H(text, '{"seed":4,"cars":5}'), me = h.addPlayer(15, 9.5); for (let i = 0; i < 10; i++) h.step(0.1); const o = h.offers(me).find(o => o.ready); h.begin(me, o.id); for (let i = 0; i < 300; i++) h.step(0.1); return JSON.stringify([h.status(me), h.people(), h.events().map(e => e.name)]) }
  assert.equal(go(box.Ruckus.Host), go(Host))
})
