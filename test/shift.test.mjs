import test from 'node:test'
import assert from 'node:assert/strict'
import { Traffic, Shift } from '../web/index.js'
test('the first lane yields, follows the red signal and can resume from a checkpoint', () => {
  const traffic = new Traffic(
    [
      {
        line: [
          [0, 0, 0],
          [60, 0, 0],
          [60, 0, 60],
          [0, 0, 60],
          [0, 0, 0],
        ],
        lights: [{ at: 40 }],
      },
    ],
    { spacing: 60 }
  )
  for (let i = 0; i < 360; i++) traffic.step(1 / 60)
  assert.equal(traffic.cars[0].at, 40)
  const clone = traffic.save()
  for (let i = 0; i < 300; i++) traffic.step(1 / 60)
  assert.ok(traffic.cars[0].at > 40)
  traffic.load(clone)
  traffic.lanes[0].lights = []
  for (let i = 0; i < 180; i++) traffic.step(1 / 60, [{ x: 45, z: 1.5 }])
  assert.ok(traffic.cars[0].x < 42)
})
test('a courier contract requires both visits and pays once', () => {
  const player = { x: 0, z: 0, money: 0 },
    stops = [
      { id: 'a', x: 0, z: 0 },
      { id: 'b', x: 10, z: 0 },
    ]
  const shift = new Shift({
    grid: { path: (_, p) => [p], sight: () => true },
    places: stops,
    tell() {},
    earn(p, n) {
      p.money += n
    },
  })
  assert.ok(!shift.begin('taxi', player, ['a', 'missing']))
  assert.ok(shift.begin('courier', player, ['a', 'b']))
  assert.ok(shift.act(player))
  assert.ok(!shift.act(player))
  player.x = 10
  assert.ok(shift.act(player))
  assert.ok(!shift.act(player))
  assert.equal(player.money, 25)
})
test('a witness remembers the original clothes across save and delayed dispatch', async () => {
  const { grid, places } = await import('./town.mjs')
  const { Town } = await import('../web/index.js')
  const t = new Town({ grid, places, set: { crowd: 0 } })
  const player = t.addPlayer({ x: 2, z: 2 }),
    first = player.top
  assert.ok(t.witness({ id: 'resident-9', x: 2, z: 4 }, { who: player.id, x: 2, z: 2, kind: 'damage' }, 0.5))
  player.top = '#000'
  t.load(t.save())
  assert.equal(t.cases.length, 0)
  for (let i = 0; i < 10; i++) t.step(0.1)
  assert.equal(t.cases[0].witnesses, 1)
  assert.equal(t.cases[0].looks[0].top, first)
})
test('two local clients can exchange positions without a signalling server', async (t) => {
  const { pair } = await import('../web/index.js')
  const a = pair(),
    b = pair()
  t.after(() => {
    a.close()
    b.close()
  })
  await b.accept(a.tabs())
  a.send({ x: 3, z: -2, a: 1, speed: 4, phase: 3 })
  b.send({ x: 8, z: 5, a: 0.1, speed: 0, phase: 2 })
  for (let i = 0; i < 60 && (!a.guests().length || !b.guests().length); i++) await new Promise((r) => setTimeout(r, 10))
  assert.equal(a.guests()[0].x, 8)
  assert.equal(b.guests()[0].x, 3)
  assert.equal(a.transport, 'tabs')
  b.close()
  assert.equal(b.guests().length, 0)
})
