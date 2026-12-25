import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Town, Grid, kindOf, readHours, isOpen, readPlaces, acts, words, gap } from '../web/index.js'
import { grid, places, at, bounds } from './town.mjs'
import { huntMap, ground } from '../web/police.js'

const first = new Town({ grid, places })
const make = (o = {}) => new Town({ like: first, seed: 5, set: { crowd: 0, ...o.set }, ...o, ...(o.set && { set: { crowd: 0, ...o.set } }) })
const hear = t => { const log = []; t.on('*', e => log.push(e)); return log }
const run = (t, s) => { for (let i = 0; i < s * 10; i++) t.step(0.1) }
const person = (t, o) => { const q = { id: t.name('person'), role: 'civil', a: 0, speed: 0, pace: 1.3, nerve: 0.9, honest: true, does: 'stand', until: 1e9, way: null, top: '#111111', bottom: '#222222', health: 100, saw: null, call: null, ...o }; q.px = q.x; q.pz = q.z; t.people.push(q); return q }

test('the ground: paths stay out of walls, saving keeps every square and height', () => {
  const way = grid.path({ x: 15, z: 9.5 }, { x: 80, z: 80 }, 'run')
  let a = { x: 15, z: 9.5 }
  for (const p of way) { const n = Math.ceil(gap(a, p) * 3); for (let k = 1; k < n; k++) assert.ok(grid.free(a.x + ((p.x - a.x) * k) / n, a.z + ((p.z - a.z) * k) / n)); a = p }
  assert.ok(gap(a, { x: 80, z: 80 }) < 20)
  const hills = Grid.from({ bounds: [0, 0, 60, 40], at: (x, z) => ({ kind: at(x, z), y: x < 30 ? 0 : (x - 30) * 0.1 }) }), back = Grid.load(JSON.parse(JSON.stringify(hills.save())))
  assert.deepEqual(back.kind, hills.kind)
  for (let i = 0; i < hills.y.length; i++) assert.ok(Math.abs(back.y[i] - hills.y[i]) < 0.026)
})
test('a drop is not a way', () => { const g = Grid.from({ bounds: [0, 0, 20, 20], at: x => ({ kind: 'foot', y: x < 10 ? 0 : 3 }) }); assert.ok(g.path({ x: 2, z: 5 }, { x: 18, z: 5 }).at(-1).x < 10) })
test('alleys and yards are found in the shape of the town', () => { const c = grid.corners(); assert.ok(c.length >= 30); assert.ok(c.every(q => at(q.x, q.z) === 'foot')); assert.ok(c.every(q => q.trap)) })
test('turned boxes of a map become the right squares', () => {
  const s = Math.SQRT1_2, g = Grid.fromSolids([{ tag: 'ground', surface: 'Grass', box: [40, 1, 40], position: [0, -0.5, 0], rotation: [0, 0, 0, 1] }, { tag: 'SmithRoad', surface: 'Asphalt', box: [6, 1, 40], position: [0, -0.48, 0], rotation: [0, s, 0, s] }, { tag: 'building', surface: 'Brick', box: [8, 6, 4], position: [10, 3, 10], rotation: [0, 0, 0, 1] }])
  assert.equal(g.kind[g.index(15, 0)], 2); assert.equal(g.kind[g.index(0, 15)], 1); assert.equal(g.kind[g.index(10, 10)], 0); assert.ok(Math.abs(g.height(0, 15)) < 0.01)
})

test('map words become kinds', () => {
  for (const [a, b] of Object.entries({ bank_or_credit_union: 'bank', gas_station: 'fuel', fashion_and_apparel_store: 'clothes', second_hand_store: 'pawn', casual_eatery: 'restaurant', coffee_shop: 'cafe', warehouse_club_store: 'supermarket', elementary_school: 'school', christian_place_of_worship: 'church', 'shop=jewelry': 'jeweller', 'amenity:parking': 'parking', pharmacy_and_drug_store: 'pharmacy', police_station: 'police', fire_station: 'fire_station', hospital: 'hospital', bus_stop: 'bus_stop', automotive_service: 'garage', atm: 'atm', barber: 'hairdresser', 'small shop': 'shop', mountain: null, bridge: null })) assert.equal(kindOf(a), b, a)
})
test('opening hours', () => {
  const p = h => ({ kind: 'shop', hours: readHours(h) })
  assert.ok(isOpen(p('Mo-Fr 08:00-20:00; Sa 09:00-14:00'), 5, 10)); assert.ok(!isOpen(p('Mo-Fr 08:00-20:00; Sa 09:00-14:00'), 6, 10)); assert.ok(isOpen(p('Fr,Sa 20:00-04:00'), 6, 2)); assert.ok(!isOpen(p('Fr,Sa 20:00-04:00'), 0, 2)); assert.ok(isOpen(p('24/7'), 3, 3)); assert.ok(!isOpen(p('Mo-Su 08:00-18:00; We off'), 2, 12)); assert.equal(readHours('by appointment'), null); assert.ok(isOpen({ kind: 'bar', hours: null }, 2, 1))
})
test('places: doors, rules and what is left out', () => {
  const { places: p, skipped } = readPlaces({ places: [{ id: 'a', kind: 'bank', at: [0, 0, 0], entrances: [{ at: [3, 1, 4], facing: [0, 2] }] }, { id: 'b', kind: 'shop' }, { id: 'c', kind: 'thing' }, { id: 'd', kind: 'shop', at: [1, 0, 1] }], areas: [{ kind: 'parking', ring: [[0, 0], [10, 0], [10, 10], [0, 10]] }] }, { places: { d: { kind: 'pawn' }, extra: { kind: 'fuel', at: [9, 0, 9] } } })
  assert.deepEqual(p.map(q => [q.id, q.kind, q.x, q.z]), [['a', 'bank', 3, 4], ['d', 'pawn', 1, 1], ['parking-1', 'parking', 5, 5], ['extra', 'fuel', 9, 9]]); assert.deepEqual(p[0].face, [0, 1]); assert.deepEqual(skipped.map(s => s.why), ['nowhere', 'unknown'])
})

test('the plan: facts decide, schools are left in peace', () => {
  const of = id => first.plan.list.filter(f => f.place === id).map(f => f.act)
  assert.ok(of('market').includes('robbery')); assert.ok(of('pumps').includes('refuel')); assert.ok(of('workshop').includes('respray')); assert.ok(of('used').includes('sell')); assert.equal(of('primary').length, 0)
  assert.equal(first.plan.none.find(q => q.id === 'primary').why, 'left in peace')
  for (const f of first.plan.list.filter(f => acts[f.act].crime)) assert.ok(f.why.hide >= 0 && f.why.police > 0)
})
test('links: a missing workshop is named, with places that could be one', () => {
  assert.equal(first.links().loose.length, 0)
  const l = new Town({ grid, places: places.filter(p => p.id !== 'workshop') }).links(), q = l.loose.find(q => q.thing === 'hotcar')
  assert.deepEqual(q.from, ['cartheft']); assert.ok(q.idea.some(i => i.place === 'pumps' && i.become === 'garage'))
})
test('every mechanic and reason has a text in both languages', () => { for (const l of ['en', 'pl']) { for (const a of Object.keys(acts)) assert.ok(words[l].acts[a], `${l} ${a}`); assert.deepEqual(Object.keys(words[l].why).sort(), Object.keys(words.en.why).sort()); assert.deepEqual(Object.keys(words[l].kinds).sort(), Object.keys(words.en.kinds).sort()) } })

test('a robbery pays bit by bit and stops when you walk off', () => {
  const t = make(), me = t.addPlayer({ x: 15, z: 9.5, money: 0 }), log = hear(t); run(t, 1)
  assert.ok(t.begin(me, 'robbery')); assert.ok(!t.begin(me, 'robbery')); assert.deepEqual(t.offers(me), []); run(t, 4)
  const half = me.money; assert.ok(half > 0); me.x += 9; run(t, 1)
  assert.equal(me.money, half); assert.ok(log.some(e => e.name === 'broke')); assert.ok(!t.offers(me).some(o => o.ready))
  me.x = 15; run(t, 1); assert.equal(t.offers(me).find(o => o.act === 'robbery').why, 'scared')
})
test('a closed shop can be broken into, not robbed', () => { const t = make({ hour: 2 }), me = t.addPlayer({ x: 15, z: 9.5 }), o = Object.fromEntries(t.offers(me).map(o => [o.act, o])); assert.equal(o.robbery.why, 'closed'); assert.ok(o.burglary.ready) })
test('a witness sees, runs, calls, and the police learn exactly that', () => {
  const t = make(), me = t.addPlayer({ x: 15, z: 9.5, top: '#ff0000' }), log = hear(t), q = person(t, { x: 27, z: 9.5, a: Math.PI / 2 })
  run(t, 0.5); t.begin(me, 'robbery'); run(t, 9); assert.ok(log.some(e => e.name === 'noticed' && e.person === q.id)); assert.equal(q.saw.top, '#ff0000')
  t.set.police = 0; run(t, 25); assert.ok(log.some(e => e.name === 'report' && e.by === 'witness')); assert.ok(t.cases[0].looks.some(l => l.top === '#ff0000'))
})
test('nobody behind a wall sees anything', () => { const t = make(), me = t.addPlayer({ x: 15, z: 9.5 }), q = person(t, { x: 15, z: 48.5, a: 0 }); t.begin(me, 'robbery'); run(t, 8); assert.equal(q.saw, null) })
test('a call can be stopped', () => {
  const t = make({ set: { police: 0 } }), me = t.addPlayer({ x: 15, z: 9.5 }), log = hear(t), q = person(t, { x: 17, z: 9.5, does: 'call', call: 60, saw: { who: me.id, level: 1, kind: 'theft', top: me.top, bottom: me.bottom, hat: null, x: 15, z: 9.5, at: 0 } })
  assert.ok(t.begin(me, 'hush')); run(t, 2); assert.equal(q.call, null); assert.ok(log.some(e => e.name === 'hushed')); run(t, 30); assert.ok(!log.some(e => e.name === 'report'))
})
test('police come, look for the description, and lose someone who changed clothes', () => {
  const chase = change => { const t = make(), me = t.addPlayer({ x: 15, z: 9.5 }), log = hear(t); run(t, 0.5); t.crime(me, { kind: 'shooting', level: 3 }); const c = [...t.cases][0] ?? null; assert.equal(c, null); t.later(0, 'staffcall', { place: 'market', who: me.id, look: { top: me.top, bottom: me.bottom, hat: null }, kind: 'robbery' }); run(t, 1); if (change) t.dress(me, { top: '#abcdef', bottom: '#fedcba' }); run(t, 45); return log }
  assert.ok(chase(false).some(e => e.name === 'spotted')); assert.ok(!chase(true).some(e => e.name === 'spotted'))
})
test('an arrest takes the loot, a stash saves it', () => {
  const t = make(), me = t.addPlayer({ x: 29, z: 30, money: 100 }), log = hear(t); me.loot.push({ what: 'phone', value: 200, from: 'x', hot: true })
  assert.ok(t.begin(me, 'stash')); run(t, 2); assert.equal(me.loot.length, 0); me.loot.push({ what: 'phone', value: 50, from: 'x', hot: true })
  t.lost(me, 'police'); assert.equal(me.loot.length, 0); assert.ok(me.money < 100); assert.equal(log.find(e => e.name === 'arrested').taken, 50); assert.equal(t.stashes[0].loot[0].value, 200)
})
test('a stolen car is reported by its owner, and new paint clears it', () => {
  const t = make({ set: { police: 0 } }), me = t.addPlayer({ x: 4, z: 58, money: 900 }), log = hear(t), car = t.addCar({ x: 4, z: 60, guarded: 0 }); run(t, 0.3)
  assert.ok(t.begin(me, 'cartheft')); run(t, 6); assert.equal(me.car, car.id); car.ownerAt = t.time + 1; run(t, 2)
  assert.ok(car.hot); assert.ok(log.some(e => e.name === 'report' && e.by === 'owner')); const plate = car.plate; assert.equal(t.cases[0].cars[0].plate, plate)
  car.x = 7; car.z = 60; run(t, 1.5); assert.ok(t.begin(me, 'respray')); run(t, 7); assert.ok(!car.hot); assert.notEqual(car.plate, plate); assert.equal(t.cases[0].cars.length, 0); assert.equal(me.money, 650)
})
test('driving off without paying is a crime, paying is not', () => {
  const go = pay => { const t = make({ set: { police: 0 } }), p = t.pumps[0], me = t.addPlayer({ x: p.x, z: p.z + 3, money: 500 }), c = t.addCar({ x: p.x, z: p.z + 2, locked: false, fuel: 0.2 }), log = hear(t); t.enter(me, c); run(t, 1); assert.ok(t.begin(me, 'refuel')); run(t, 6); assert.equal(c.fuel, 1); if (pay) { assert.ok(t.begin(me, 'pay')); run(t, 2) } c.x -= 60; run(t, 12); return log.some(e => e.name === 'crime' && e.kind === 'fuel theft') }
  assert.ok(go(false)); assert.ok(!go(true))
})
test('a hit pump leaks, burns, explodes, and the fire crew ends it', () => {
  const t = make(), p = t.pumps[0], log = hear(t), me = t.addPlayer({ x: p.x + 60, z: p.z }), car = t.addCar({ x: p.x + 3, z: p.z }); person(t, { x: p.x + 5, z: p.z + 1 })
  t.impact(p.x, p.z, 90, me); run(t, 3); assert.ok(t.spills.length); t.ignite(p.x, p.z); run(t, 45)
  for (const e of ['leak', 'fire', 'blast']) assert.ok(log.some(q => q.name === e), e); assert.ok(p.gone); assert.ok(car.wreck || car.health < 100); assert.ok(log.some(e => e.name === 'hurt')); assert.ok(log.some(e => e.name === 'dispatch' && e.role === 'fire')); run(t, 150); assert.equal(t.fires.length, 0)
})
test('a parcel pays by the distance, less when late', () => { const t = make(), me = t.addPlayer({ x: 20, z: -40.5, money: 0 }); assert.ok(t.begin(me, 'courier')); run(t, 2); const to = t.byId.get(me.parcel.to), pay = me.parcel.pay; me.x = to.x; me.z = to.z; run(t, 1); assert.ok(t.begin(me, 'handover')); run(t, 2); assert.equal(me.money, pay); assert.equal(me.parcel, null) })

test('the frame rate changes nothing', () => {
  const play = dt => { const t = make({ set: { crowd: 1 } }), me = t.addPlayer({ x: 15, z: 9.5 }); t.parkCars(6); for (let i = 0; i < Math.round(40 / dt); i++) { if (i === Math.round(1 / dt)) t.begin(me, 'robbery'); t.step(dt) } return t }
  const a = play(0.1), b = play(0.02); assert.ok(Math.abs(a.time - b.time) < 0.11); assert.equal(a.players[0].money, b.players[0].money); assert.equal(a.people.length > 3, true); assert.deepEqual(a.people.map(q => q.id), b.people.map(q => q.id))
})
test('a saved game goes on exactly as before', () => {
  const t = make({ set: { crowd: 1 } }), me = t.addPlayer({ x: 15, z: 9.5 }); t.parkCars(8); run(t, 1); t.begin(me, 'robbery'); run(t, 25)
  const text = JSON.stringify(t.save()); run(t, 30); const end = JSON.stringify(t.save()), u = make({ set: { crowd: 1 } }).load(JSON.parse(text)); run(u, 30); assert.equal(JSON.stringify(u.save()), end)
  assert.throws(() => u.load({ version: 9 }))
})
test('long play stays sound: nobody in a wall, no broken numbers', () => {
  const t = make({ seed: 77, set: { crowd: 1 } }), me = t.addPlayer({ x: 15, z: 9.5 }); t.parkCars(10)
  for (let i = 0; i < 6000; i++) {
    if (i % 400 === 20) { const o = t.offers(me).find(o => o.ready); if (o) t.begin(me, o) }
    if (i % 400 > 150) { const p = t.places[(Math.floor(i / 400) * 7) % 10], g = t.grid.path(me, p, 'run')?.[0]; if (g && !me.car) { const d = gap(g, me) || 1, s = Math.min(d, 0.5); me.x += ((g.x - me.x) / d) * s; me.z += ((g.z - me.z) / d) * s } }
    t.step(0.1)
    if (i % 50 === 0) { for (const q of [...t.people, ...t.cars, me]) { assert.ok(Number.isFinite(q.x + q.z + q.a), q.id); assert.ok(t.grid.free(q.x, q.z), `${q.id} in a wall at ${q.x} ${q.z}`) } assert.ok(t.people.length < 80 && t.units.length < 12) }
  }
})

test('a car that hits somebody is a crime with a victim', () => {
  const t = make({ seed: 5, set: { crowd: 1 } }), me = t.addPlayer({ x: 0, z: 0 }), heard = []
  t.on('struck', e => heard.push(e)); for (let i = 0; i < 60; i++) t.step(0.1)
  const q = t.people.find(p => p.role === 'civil'); assert.ok(q)
  const c = t.addCar({ x: q.x, z: q.z + 6, a: 0, locked: false }); t.enter(me, c)
  for (let i = 0; i < 8; i++) { c.z -= 1; c.x = q.x; t.step(0.1) }
  assert.equal(heard[0]?.person, q.id); assert.equal(q.does, 'down'); assert.ok(q.health < 100)
})

test('the inside of houses is not a place to walk', () => {
  const wall = (x, z, w, d) => ({ tag: 'building', box: [w, 9, d], position: [x, 4.5, z] }), g = Grid.fromSolids([{ tag: 'road', surface: 'asphalt', box: [60, 0.2, 8], position: [0, 0, 0] }, { tag: 'ground', surface: 'stone', box: [60, 0.2, 40], position: [0, 0, 24] }, wall(0, 15, 12, 0.6), wall(0, 27, 12, 0.6), wall(-6, 21, 0.6, 12), wall(6, 21, 0.6, 12)])
  assert.equal(g.kind[g.index(0, 21)], 0); assert.equal(g.kind[g.index(12, 21)], 1)
})

test('parked cars leave room to pass', () => {
  const t = make({ seed: 9 }); t.parkCars(12); assert.ok(t.cars.length > 4)
  const a = t.grid.nearest(t.cars[0].x, t.cars[0].z, 'car', 20); assert.ok(a >= 0)
})

test('a round map still has roads that lead in', () => {
  const g = Grid.from({ bounds: [-60, -60, 60, 60], at: (x, z) => (Math.hypot(x, z) > 50 ? 'wall' : Math.abs(x) < 4 || Math.abs(z) < 4 ? 'road' : 'foot') }), gates = g.gates()
  assert.equal(gates.length, 4); for (const n of gates) assert.ok(Math.hypot(g.x(n), g.z(n)) > 40)
})
test('a town of two by two kilometres is no problem', () => {
  const far = 1000, block = v => Math.abs(((v % 50) + 50) % 50 - 25) < 17, big = Grid.from({ bounds: [-far, -far, far, far], at: (x, z) => (block(x) && block(z) ? 'wall' : 'road') }), list = []
  for (let i = -19; i < 19; i++) for (let j = -19; j < 19; j++) list.push({ id: `s${i}_${j}`, kind: 'shop', at: [i * 50 + 25, 0, j * 50 + 25], facing: [0, 1] })
  const t = new Town({ grid: big, places: list, seed: 3 }), at = { x: 40, z: -70 }, near = t.places.filter(p => Math.abs(p.x - at.x) < 60 && Math.abs(p.z - at.z) < 60); assert.ok(near.length > 2); assert.deepEqual(t.around(at, 60), near)
  assert.deepEqual(huntMap(t, { hunt: new Array(200000).fill(0) }), []); const k = ground(t), hunt = new Array(k.open.length).fill(0), n = k.open.findIndex(v => v >= 0); hunt[n] = 0.5; assert.equal(huntMap(t, { hunt })[0].p, 1)
})
test('fences stop people, but a garden behind them is no house', () => {
  const box = (name, tag, size, position, turn = 0) => ({ name, tag, surface: tag === 'road' ? 'Asphalt' : 'Pavement', box: size, position, rotation: [0, Math.sin(turn / 2), 0, Math.cos(turn / 2)] }), base = [box('ground', 'ground', [80, 1, 80], [0, -0.5, 0]), box('road', 'road', [80, 1, 8], [0, -0.45, -30])]
  const yard = (name, gate) => [box(name, 'building', [20, 1.8, 0.1], [0, 0.6, 20]), box(name, 'building', [20, 1.8, 0.1], [-10, 0.6, 10], Math.PI / 2), box(name, 'building', [20, 1.8, 0.1], [10, 0.6, 10], Math.PI / 2), ...(gate ? [box(name, 'building', [8.5, 1.8, 0.1], [-5.75, 0.6, 0]), box(name, 'building', [8.5, 1.8, 0.1], [5.75, 0.6, 0])] : [box(name, 'building', [20, 1.8, 0.1], [0, 0.6, 0])])]
  const closed = Grid.fromSolids([...base, ...yard('fence')]), open = Grid.fromSolids([...base, ...yard('hedge', true)]), house = Grid.fromSolids([...base, ...yard('Building 1').map(o => ({ ...o, box: [o.box[0], 1.8, 0.8] }))]), joined = (g, a, b) => g.zones('run')[g.index(...a)] === g.zones('run')[g.index(...b)]
  assert.ok(closed.free(0, 10)); assert.ok(!house.free(0, 10)); assert.ok(closed.closed.has(closed.index(0, 10))); assert.ok(!open.closed.has(open.index(0, 10))); assert.ok(joined(open, [0, 10], [0, -10])); assert.ok(!joined(closed, [0, 10], [0, -10]))
  const slanted = Grid.fromSolids([...base, box('wall_3', 'building', [120, 2, 0.24], [0, 0.7, 10], 0.6)]); assert.ok(!joined(slanted, [0, 0], [0, 20]), 'no holes in a slanted wall')
  const shop = [{ id: 's', kind: 'shop', at: [0, 0, 10], facing: [0, -1] }]; assert.equal(new Town({ grid: closed, places: shop }).plan.list.filter(f => f.place === 's').length, 0); assert.ok(new Town({ grid: open, places: shop }).plan.list.some(f => f.place === 's'))
})
