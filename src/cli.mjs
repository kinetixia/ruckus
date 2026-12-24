#!/usr/bin/env node
import { mkdir, readFile, writeFile, readdir, cp } from 'node:fs/promises'
import { join, resolve, relative } from 'node:path'
import { parseArgs } from 'node:util'
import { Town } from '../web/town.js'
import { say as word } from '../web/words.js'
import { openTown, json } from './town.mjs'
import { mapSvg } from './map.mjs'
import { playAll, tune } from './play.mjs'

const HELP = `ruckus: city mechanics that know where they are

  plan                    what can happen where, and why
  links                   does every mechanic lead on to another one
  play [--only <what>]    a made-up player tries every crime and every way out
  tune [--only <what>]    sets the head start of each place so that escapes are neither certain nor hopeless
  map                     a picture of the plan (.ruckus/map.svg)
  bake                    writes .ruckus/town.json, the file the game loads
  install <folder>        copies the engine into the game
        --for web         JavaScript modules (default)
        --for unity       C# for Unity
        --for godot       C# for Godot with .NET

The town comes from a cobblecat map in the project, or from --town <module or json>.
Options: --places <file> --solid <glb> --dir <folder> (default .ruckus) --lang en|pl --runs <n> --json`
const list = (rows, heads) => { const all = [heads, ...rows.map(r => r.map(c => String(c ?? '')))], w = heads.map((_, i) => Math.max(...all.map(r => r[i].length))); return all.map(r => r.map((c, i) => c.padEnd(w[i])).join('  ').trimEnd()).join('\n') }
const here = f => new URL(f, import.meta.url)

export async function main(argv, say = console.log, root = process.cwd()) {
  const { values: o, positionals: [cmd, where] } = parseArgs({ args: argv, allowPositionals: true, options: { town: { type: 'string' }, places: { type: 'string' }, solid: { type: 'string' }, dir: { type: 'string', default: '.ruckus' }, lang: { type: 'string', default: 'en' }, only: { type: 'string' }, runs: { type: 'string' }, for: { type: 'string', default: 'web' }, json: { type: 'boolean' }, help: { type: 'boolean', short: 'h' } } })
  if (o.help || !['plan', 'links', 'play', 'tune', 'map', 'bake', 'install'].includes(cmd)) { say(HELP); return o.help || !cmd ? 0 : 1 }
  const dir = resolve(root, o.dir), keep = async (name, body) => { await mkdir(dir, { recursive: true }); await writeFile(join(dir, '.gitignore'), '*\n'); const f = join(dir, name); await writeFile(f, body); return relative(root, f) || f }, runs = o.runs === undefined ? undefined : Number(o.runs)
  if (runs !== undefined && !(Number.isInteger(runs) && runs > 0 && runs <= 200)) throw new Error('--runs must be a whole number from 1 to 200')
  if (cmd === 'install') return install(resolve(root, where ?? '.'), o.for, say, root)
  const base = await openTown({ ...o, root, dir }), town = new Town(base), n = town.plan.list, name = p => `${p.id} (${word(o.lang, 'kinds', p.kind)})`
  if (cmd === 'plan') {
    if (o.json) { say(JSON.stringify({ from: base.from, ...town.plan, skipped: town.skipped, links: town.links() })); return 0 }
    const guess = town.places.filter(p => p.source === 'guess').length, shape = town.places.filter(p => p.source === 'shape').length, quiet = id => town.byId.get(id).squares, open = n.filter(f => !quiet(f.place)), kinds = new Map(), short = id => (id.length > 26 ? `${id.slice(0, 8)}..${id.slice(-14)}` : id)
    for (const f of open) { const k = kinds.get(f.kind) ?? { places: new Set(), acts: new Map() }; k.places.add(f.place); k.acts.set(f.act, (k.acts.get(f.act) ?? 0) + 1); kinds.set(f.kind, k) }
    say(`${base.from}\n${town.places.length} places: ${shape} alleys and yards found in the shape of the town${guess ? `, ${guess} are a guess of the map` : ''}. ${n.length} mechanics fit${town.plan.crowded ? `, ${town.plan.crowded} more were left out because a better spot is close by` : ''}.\n`)
    say(list([...kinds].sort((a, b) => b[1].places.size - a[1].places.size).map(([k, v]) => [word(o.lang, 'kinds', k), v.places.size, [...v.acts].map(([a, c]) => (c === v.places.size ? a : `${a} (${c})`)).join(', ')]), ['kind', 'places', 'mechanics']))
    say('\nThe strongest spots:'); say(list(open.filter(f => f.level).slice(0, 25).map(f => { const p = town.byId.get(f.place); return [short(f.place), word(o.lang, 'kinds', f.kind), f.act, f.level, `${f.why.hide ?? '?'} s`, `${f.why.police} s`, `${Math.round(p.x)}, ${Math.round(p.z)}`] }), ['place', 'kind', 'mechanic', 'escape', 'to hide', 'police', 'x, z']))
    const left = Map.groupBy ? [...Map.groupBy(town.plan.none, q => q.why)] : Object.entries(town.plan.none.reduce((a, q) => ({ ...a, [q.why]: [...(a[q.why] ?? []), q] }), {}))
    for (const [why, l] of left) say(`\n${l.length} ${why}: ${[...new Set(l.map(q => q.kind))].join(', ')}`)
    if (town.skipped.length) say(`\n${town.skipped.length} left out: ${[...new Set(town.skipped.map(s => `${s.category ?? s.id} (${s.why})`))].slice(0, 12).join(', ')}`)
    say(`\nPolice come from ${town.plan.police.station ? `the station ${town.plan.police.station}` : `the edge of the map (${town.plan.police.gates} roads)`}.`)
    if (!town.plan.police.station && !town.plan.police.gates) say('No car can get into this town, so police and fire crews never come. Check that the ground has squares marked as road.')
    return 0
  }
  if (cmd === 'links') {
    const l = town.links(); if (o.json) { say(JSON.stringify(l)); return 0 }
    say(list(l.chains.map(c => [c.thing, c.from.join(' '), c.to.join(' ')]), ['what', 'comes from', 'goes to']))
    for (const q of l.loose) say(`\nLoose end: ${q.thing} from ${q.from.join(', ')} leads nowhere on this map.${q.idea.length ? ` Could be fixed in ${relative(root, join(dir, 'rules.json'))}: ${q.idea.slice(0, 4).map(i => `${i.place} (${i.kind}) as "${i.become}"`).join(', or ')}.` : q.thing === 'search' ? ' There is no quiet corner to hide in.' : ''}`)
    return l.loose.length ? 2 : 0
  }
  if (cmd === 'play') {
    const r = playAll(base, { runs: runs ?? 5, only: o.only }); if (o.json) { say(JSON.stringify(r)); return 0 }
    if (!r.rows.length) { say('No armed crime or break-in fits here, so there is nothing to play.'); return 1 }
    const pc = v => (v === null ? '-' : `${v}%`)
    say(list(r.rows.map(x => [x.place.slice(0, 24), x.act, pc(x.ways.run), pc(x.ways.hide), pc(x.ways.change), x.money, x.heat, x.failed ? `${x.verdict}: ${word('en', 'why', x.failed)}` : x.verdict]), ['place', 'mechanic', 'run far', 'hide', 'hide + jacket', 'money', 'heat', 'result']))
    if (r.left) say(`\n${r.left} more were not played. Pick them with --only <place, kind or mechanic>.`)
    return r.rows.some(x => x.verdict !== 'ok') ? 2 : 0
  }
  if (cmd === 'tune') {
    const found = tune(base, { runs: runs ?? 6, only: o.only, log: say }), file = join(dir, 'rules.json'), rules = await json(file, {})
    if (!Object.keys(found).length) { say('Nothing to change.'); return 0 }
    rules.places = { ...rules.places }; for (const [id, v] of Object.entries(found)) rules.places[id] = { ...rules.places[id], ...v }
    say(`Written to ${await keep('rules.json', JSON.stringify(rules, null, 2) + '\n')}`); return 0
  }
  if (cmd === 'map') { say(await keep('map.svg', mapSvg(town, { lang: o.lang, title: base.name }))); return 0 }
  const clean = town.places.filter(p => !p.squares).map(p => ({ id: p.id, kind: p.kind, at: [p.x, p.y, p.z].map(v => +v.toFixed(2)), ...(p.face && { facing: p.face.map(v => +v.toFixed(3)) }), ...(p.known && { hours: p.hours.length === 1 && p.hours[0].days.length === 7 ? [p.hours[0].from, p.hours[0].to] : (Array.isArray(base.places) ? base.places : base.places.places).find(q => q.id === p.id)?.hours }), source: p.source, ...(p.ring && { ring: p.ring }), ...(p.head && { head: p.head }) }))
  const file = await keep('town.json', JSON.stringify({ format: 'ruckus-town', version: 1, name: base.name, grid: town.grid.save(), places: clean, rules: base.rules, study: town.notes() })); say(`${file}\n${clean.length} places, ${n.length} mechanics.`); return 0
}

async function install(to, target, say, root) {
  const shown = f => relative(root, f) || '.'
  if (target === 'web') { const out = join(to, 'ruckus'), from = here('../web/'); await mkdir(out, { recursive: true }); for (const f of await readdir(from)) if (f.endsWith('.js')) await cp(new URL(f, from), join(out, f)); say(`Copied to ${shown(out)}. Load it with: import { Town } from './ruckus/index.js'`); return 0 }
  if (target === 'unity' || target === 'godot') {
    const out = join(to, target === 'unity' ? 'Assets/Ruckus' : 'ruckus'); await mkdir(out, { recursive: true })
    await cp(here('../engines/Ruckus.cs'), join(out, 'Ruckus.cs')); await cp(here('../dist/ruckus.js'), join(out, target === 'unity' ? 'ruckus.js.txt' : 'ruckus.js'))
    if (target === 'godot') await cp(here('../engines/RuckusTown.godot.cs'), join(out, 'RuckusTown.cs')); else await cp(here('../engines/RuckusTown.unity.cs'), join(out, 'RuckusTown.cs'))
    say(`Copied to ${shown(out)}. It needs the free package Jint (NuGet), version 4.`); return 0
  }
  throw new Error('--for must be web, unity or godot')
}
if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href || process.env.RUCKUS_MAIN) main(process.argv.slice(2)).then(c => { process.exitCode = c }, e => { console.error(e.message); process.exitCode = 1 })
