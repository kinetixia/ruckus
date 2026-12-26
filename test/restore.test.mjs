import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, writeFile, readFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { Host } from '../web/host.js'
import { main } from '../src/cli.mjs'
import { sectorSolids } from '../src/town.mjs'
import { grid, places } from './town.mjs'
test('discard queued events only when a save was restored', () => {
  const host = new Host(JSON.stringify({ grid: grid.save(), places }))
  const id = host.addPlayer(0, 0),
    save = host.save()
  host.events()
  host.crime(id, 'theft', 2, 5, 5)
  assert.throws(() => host.load('{}'))
  assert.ok(host.events().some((e) => e.name === 'crime'))
  host.crime(id, 'theft', 2, 5, 5)
  host.load(save)
  assert.deepEqual(host.events(), [])
})
test('explicit output folders preserve git rules and reject malformed solids', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'town-'))
  t.after(() => rm(dir, { recursive: true }))
  const ignore = join(dir, '.gitignore')
  await writeFile(ignore, 'local/')
  await main(['map', '--town', fileURLToPath(new URL('town.mjs', import.meta.url)), '--dir', '.'], () => {}, dir)
  assert.equal(await readFile(ignore, 'utf8'), 'local/')
  await writeFile(join(dir, 'tile.json'), '{"solids":[{"box":[1]}]}')
  await assert.rejects(
    sectorSolids({ format: 'sectors', version: 1, sectors: [{ id: '0_0', data: { file: 'tile.json' } }] }, dir),
    /Invalid collision/
  )
})
