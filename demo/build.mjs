// node demo/build.mjs --map <folder with a cobblecat map> --kimpact <kimpact repo> [--out demo/out]
// Packs the demo: a cobblecat city, cars and people from kimpact, mechanics from ruckus.
import { build } from 'esbuild'
import { readFileSync, writeFileSync, copyFileSync, mkdirSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { openTown } from '../src/town.mjs'
import { Town } from '../web/town.js'
import { gap } from '../web/geo.js'
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1] }, here = new URL('.', import.meta.url).pathname
const map = resolve(arg('map', join(here, 'map'))), kimpact = resolve(arg('kimpact', join(here, '../../kimpact'))), out = resolve(arg('out', join(here, 'out')))
const name = readdirSync(map).find(f => f.endsWith('-places.json')).replace('-places.json', '')
mkdirSync(out, { recursive: true })

// The map has no pawn shop, so one of its invented shop fronts becomes one. Real places keep what they are.
const read = await openTown({ root: map, dir: join(map, '.none'), places: `${name}-places.json` }), first = new Town({ grid: read.grid, places: read.places })
const front = first.places.filter(p => p.kind === 'shop' && p.source === 'guess' && Math.hypot(p.x, p.z) < 110).sort((a, b) => Math.abs(gap(a, { x: 0, z: 0 }) - 45) - Math.abs(gap(b, { x: 0, z: 0 }) - 45))[0]
const rules = { places: front ? { [front.id]: { kind: 'pawn' } } : {} }, town = new Town({ grid: read.grid, places: read.places, rules })
writeFileSync(join(out, 'town.json'), JSON.stringify({ name, grid: read.grid.save(), rules, study: town.notes() }))
for (const s of ['', '-far', '-solid']) copyFileSync(join(map, name + s + '.glb'), join(out, `city${s}.glb`))

const { outputFiles } = await build({ entryPoints: [here + 'main.js'], bundle: true, minify: true, format: 'esm', write: false, target: 'es2022', logLevel: 'error', alias: { kimpact: join(kimpact, 'web'), city: join(map, 'city.js') }, nodePaths: [join(here, '../node_modules')] })
writeFileSync(join(out, 'game.js'), outputFiles[0].text)
writeFileSync(join(out, 'index.html'), readFileSync(here + 'page.html', 'utf8'))
console.log(out, Math.round(outputFiles[0].text.length / 1024) + ' kB', town.links().loose.map(l => l.thing))
