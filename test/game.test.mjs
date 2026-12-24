import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { addRuckus } from '../web/game.js'
import { readScene } from '../web/scene.js'
import { Town, ROAD, WALL, FOOT } from '../web/index.js'

const box = (scene, name, [w, h, d], [x, y, z], data = {}) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial()); m.name = name; m.position.set(x, y, z); Object.assign(m.userData, data); scene.add(m); return m }
function level() {
  const scene = new THREE.Scene(); box(scene, 'sidewalk', [120, 1, 120], [0, -0.5, 0]); box(scene, 'Road_main', [120, 0.1, 9], [0, 0, 0]); box(scene, 'Road_cross', [9, 0.1, 120], [0, 0, 0])
  box(scene, 'shop_1', [14, 8, 12], [20, 4, 14]); box(scene, 'petrol station', [14, 5, 12], [-20, 2.5, 14]); box(scene, 'house', [14, 9, 12], [20, 4.5, -14]); box(scene, 'block', [14, 9, 12], [-20, 4.5, -14], { place: 'bank', hours: '24/7' })
  box(scene, 'lamp', [0.2, 5, 0.2], [8, 2.5, 6]); box(scene, 'bridge', [9, 0.4, 30], [40, 5, 20]); return scene
}
const game = (more = {}) => { const scene = level(), camera = new THREE.PerspectiveCamera(), player = new THREE.Group(); player.position.set(20, 0, 7); scene.add(player); return { scene, camera, player, ruckus: addRuckus(THREE, { scene, camera, player, hour: 14, seed: 3, ...more }) } }
const run = (r, s, each) => { for (let i = 0; i < s * 20; i++) { each?.(); r.update(0.05) } }

test('a three.js scene is read: roads, walls, doors, headroom', () => {
  const { grid, places } = readScene(THREE, level(), { start: { x: 20, y: 0, z: 7 } }), at = (x, z) => grid.kind[grid.index(x, z)]
  assert.equal(at(30, 0), ROAD); assert.equal(at(20, 7), FOOT); assert.equal(at(20, 14), WALL, 'inside a house'); assert.equal(at(8.2, 6.2), FOOT, 'a lamp blocks nobody'); assert.equal(at(40, 20), FOOT, 'under a bridge'); assert.ok(Math.abs(grid.height(40, 20)) < 0.1)
  assert.deepEqual(places.map(p => p.kind).sort(), ['bank', 'fuel', 'shop']); const s = places.find(p => p.id === 'shop_1'); assert.deepEqual(s.facing, [0, -1]); assert.ok(s.at[2] < 8 && s.at[2] > 5)
  assert.throws(() => readScene(THREE, new THREE.Scene()), /nothing to stand on/i)
})
test('stairs lead up, a ledge does not', () => {
  const scene = new THREE.Scene(); box(scene, 'ground', [40, 1, 20], [0, -0.5, 0]); for (let i = 0; i < 6; i++) box(scene, 'step', [1, 0.3 * (i + 1), 4], [5.5 + i, 0.15 * (i + 1), 0]); box(scene, 'terrace', [6, 1.8, 4], [14, 0.9, 0]); box(scene, 'platform', [6, 1.8, 4], [-14, 0.9, 0])
  const { grid } = readScene(THREE, scene); assert.ok(Math.abs(grid.height(14, 0) - 1.8) < 0.01); assert.equal(grid.kind[grid.index(-14, 0)], WALL)
})
test('moved, scaled and repeated meshes count where they are drawn', () => {
  const scene = new THREE.Scene(), g = new THREE.Group(); g.position.set(100, 2, 0); g.rotation.y = Math.PI / 2; g.scale.setScalar(2); scene.add(g); box(g, 'floor', [20, 1, 10], [0, -0.5, 0])
  const m = new THREE.InstancedMesh(new THREE.BoxGeometry(2, 4, 2), new THREE.MeshBasicMaterial(), 2); m.setMatrixAt(0, new THREE.Matrix4().makeTranslation(104, 3, 0)); m.setMatrixAt(1, new THREE.Matrix4().makeTranslation(96, 3, 0)); scene.add(m)
  const { grid } = readScene(THREE, scene, { start: { x: 100, y: 2, z: 0 } }), at = (x, z) => grid.kind[grid.index(x, z)]; assert.equal(at(100, 18), FOOT); assert.equal(at(104, 0), WALL); assert.equal(at(96, 0), WALL); assert.equal(grid.height(100, 5), 2)
})
test('a game gets a town in one call: robbery, police, arrest', () => {
  const { ruckus: r, player } = game(), t = r.town, heard = []; t.on('*', e => heard.push(e.name)); const shop = t.places.find(p => p.kind === 'shop'); player.position.set(shop.x, 0, shop.z); run(r, 0.3)
  assert.equal(r.offers()[0].act, 'robbery'); assert.ok(r.act()); run(r, 15); assert.ok(r.me.money > 80); assert.ok(heard.includes('robbed')); run(r, 90)
  assert.ok(heard.includes('dispatch')); if (heard.includes('arrested')) assert.ok(Math.hypot(player.position.x - shop.x, player.position.z - shop.z) > 5, 'the player was put elsewhere')
  r.dispose(); assert.ok(!r.scene.children.some(o => o.name === 'ruckus'))
})
test('a car of the town can be driven, walls and other cars stop it', () => {
  const { ruckus: r, player } = game({ parked: 0 }), t = r.town, c = t.addCar({ x: 10, z: 2, a: -Math.PI / 2, locked: false, guarded: 0, fuel: 1 }); player.position.set(10, 0, 3.6); run(r, 0.3)
  assert.ok(r.act(r.offers(9).find(o => ['cartheft', 'getin'].includes(o.act)))); run(r, 25); assert.equal(r.car, c); assert.equal(player.visible, false)
  r.drive({ throttle: 1 }); run(r, 3); assert.ok(c.x > 20); assert.ok(Math.abs(player.position.x - c.x) < 0.01); assert.ok(r.me.speed > 5)
  run(r, 20); assert.ok(t.grid.free(c.x, c.z)); r.drive({ throttle: 0, brake: 0, handbrake: 1 }); run(r, 6); assert.ok(r.act(r.offers(9).find(o => o.act === 'getout'))); run(r, 3); assert.equal(r.car, null); assert.equal(player.visible, true)
})
test('a car of the game is followed, not drawn twice', () => {
  const calls = [], { ruckus: r, scene } = game({ on: { enter: (c, o) => calls.push(o) } }), mine = new THREE.Group(); mine.position.set(30, 0, 2); scene.add(mine); const c = r.addCar(mine, { color: '#22aa55', locked: false }); run(r, 0.2)
  mine.position.x = 33; mine.rotation.y = 1; run(r, 0.2); assert.equal(c.x, 33); assert.ok(Math.abs(c.a - 1) < 1e-6); assert.ok(r.view.own(c)); r.town.enter(r.me, c); assert.deepEqual(calls, [mine]); mine.position.x = 36; run(r, 0.1); assert.equal(r.player.position.x, 36)
  r.town.leave(r.me); r.removeCar(c); run(r, 0.1); assert.ok(!r.town.car(c.id))
})
test('a character that looks along +z, and pushing out of cars', () => {
  const { ruckus: r, player } = game({ front: '+z', parked: 0 }); run(r, 0.1); assert.ok(Math.abs(Math.abs(r.me.a) - Math.PI) < 1e-6); r.town.addCar({ x: 20, z: 2, a: 0 }); const p = r.pushOut({ x: 20.4, z: 2 }, 0.3); assert.ok(p.x > 21); void player
})
test('a saved game puts the player back, also behind the wheel', () => {
  const { ruckus: r, player } = game({ parked: 3 }); run(r, 1); const c = r.town.cars[0]; r.town.enter(r.me, c); run(r, 0.2); const s = JSON.parse(JSON.stringify(r.save())), x = c.x; r.town.leave(r.me); player.position.set(5, 0, 5); run(r, 1)
  r.load(s); assert.equal(r.car.id, c.id); assert.equal(player.visible, false); assert.ok(Math.abs(player.position.x - x) < 0.01); run(r, 1)
})
test('people far away cost a handful of draw calls, models are only built for those close by', () => {
  let made = 0; const person = () => { made++; return { group: new THREE.Group(), update() {} } }, { ruckus: r, player } = game({ person, rich: { people: [10, 2] } }); run(r, 5); player.position.set(20, 0, 7)
  for (let i = 0; i < 12; i++) r.town.people.push({ ...r.town.people[0], id: `extra-${i}`, x: 20 + i, z: 7, px: 20 + i, pz: 7, does: 'freeze', until: 1e9 }); r.camera.position.set(20, 2, 7); r.view.update(r.camera, 0.05); r.view.update(r.camera, 0.05); r.view.update(r.camera, 0.05)
  assert.ok(made >= 2); assert.ok([...r.view.drawn.values()].filter(v => v.on).length <= 2); let meshes = 0; r.view.crowd.sets.forEach(s => { if (s.m.visible) meshes++ }); assert.ok(meshes <= 14); assert.ok(r.view.crowd.torso.m.count >= 10)
})
test('a town read from a scene can be written to a file and read again', () => { const { ruckus: r } = game(), f = JSON.parse(JSON.stringify(r.town.file('Test'))), t = new Town(f); assert.deepEqual(t.plan.list.length, r.town.plan.list.length); assert.equal(f.places.find(p => p.kind === 'bank').hours, '24/7') })

// A world in the shape of ferret's openWorld: sectors come and go, objects are new each time, and what `sync` saw is remembered.
function sectors() {
  const ears = { data: new Set(), gone: new Set() }, live = new Map(), kept = new Map(), at = { '0_0': [[12, 4], [30, -4]], '1_0': [[45, 4], [52, -4]] }, tile = id => ({ id, key: `64/${id}` })
  const world = {
    props: [], groundAt: () => null,
    on(n, f) { ears[n].add(f); if (n === 'data') for (const [k, props] of live) f(tile(k), { props }); return world }, off(n, f) { ears[n].delete(f); return world },
    sync(...l) { for (const q of l.length ? l : world.props) kept.set(q.id, q.object.scale.x) },
    come(k) { const props = at[k].map(([x, z], i) => { const object = new THREE.Object3D(); object.position.set(x, 0, z); object.scale.setScalar(kept.get(`${k}/${i}`) ?? 1); return { id: `${k}/${i}`, kind: 'car', model: `car_${i}`, object } }); live.set(k, props); world.props.push(...props); for (const f of ears.data) f(tile(k), { props }) },
    go(k) { live.delete(k); world.props = world.props.filter(p => !p.id.startsWith(k + '/')); for (const f of ears.gone) f(tile(k)) },
    look: id => world.props.find(p => p.id === id)?.object.scale.x, ears
  }
  return world
}
test('cars come and go with the sectors of an open world, a stolen one stays', () => {
  const city = sectors(); city.come('0_0'); const { ruckus: r } = game({ city }), t = r.town, busy = () => t.grid.busy.reduce((a, b) => a + b, 0); run(r, 1); assert.equal(t.cars.filter(c => c.home).length, 2); const before = busy()
  city.come('1_0'); const c = t.car('parked-1_0/0'), plate = c.plate, other = t.car('parked-1_0/1').plate; assert.equal(t.cars.filter(c => c.home).length, 4)
  city.go('1_0'); assert.equal(t.cars.filter(c => c.home).length, 2); assert.equal(busy(), before); run(r, 1)
  city.come('1_0'); const mine = t.car('parked-1_0/0'); assert.equal(mine.plate, plate, 'the same car again'); mine.locked = false; t.enter(r.me, mine); mine.stolen = true; run(r, 1); mine.x = mine.px = 5; mine.z = mine.pz = 1; run(r, 1); assert.ok(city.look('1_0/0') < 0.01)
  city.go('1_0'); assert.equal(t.car('parked-1_0/0'), mine); assert.ok(!t.car('parked-1_0/1')); run(r, 1); assert.ok(!r.view.own(mine), 'the town draws it now')
  city.come('1_0'); assert.equal(t.cars.filter(c => c.id === 'parked-1_0/0').length, 1); assert.ok(city.look('1_0/0') < 0.01); assert.equal(city.look('1_0/1'), 1); assert.equal(t.car('parked-1_0/1').plate, other)
  t.leave(r.me); r.removeCar(mine); run(r, 1); city.go('1_0'); city.come('1_0'); assert.ok(!t.car('parked-1_0/0'), 'gone for good'); assert.ok(city.look('1_0/0') < 0.01)
  r.dispose(); assert.equal(city.ears.data.size + city.ears.gone.size, 0)
})
test('a saved game goes on with other sectors around the player', () => {
  const city = sectors(); city.come('0_0'); city.come('1_0'); const { ruckus: r } = game({ city }), t = r.town; r.removeCar(t.car('parked-0_0/1')); const c = t.car('parked-1_0/0'); c.stolen = true; run(r, 1)
  const s = JSON.parse(JSON.stringify(r.save())); assert.deepEqual(s.parked, ['parked-0_0/1']); city.go('1_0'); r.load(s)
  assert.ok(t.car('parked-1_0/0')?.stolen); assert.ok(!t.car('parked-1_0/1'), 'nobody touched it and its sector is away'); assert.ok(!t.car('parked-0_0/1')); assert.ok(t.car('parked-0_0/0')); run(r, 1)
  city.come('1_0'); assert.ok(t.car('parked-1_0/1')); assert.ok(city.look('1_0/0') < 0.01)
})

// The parts of a kimpact world and of its person that the town touches.
function body(x, z) {
  const at = { x, y: 0.9, z }, calls = [], physics = { ears: new Set(), addCar() {}, where: p => ({ position: { ...at } }), rise(p) { p.down = null; calls.push('rise') }, fall(p, o) { p.down = { parts: { LowerTorso: { body: { translation: () => ({ ...at, y: 0.2 }) } } } }; calls.push('fall') }, remove() {}, blast() {}, world: {} }
  const me = { kind: 'person', height: 1.76, health: 100, legs: 0.4, angle: 1, down: null, view: { group: new THREE.Group() }, walker: { on: true, setTranslation: p => Object.assign(at, p), setLinvel() {}, setEnabled(on) { this.on = on } } }
  return { at, calls, physics, me }
}
test('a person from kimpact is the player as it is', () => {
  const { at, calls, physics, me } = body(20, 7), kimpact = { Look: class {}, cars: { Hatchback: { width: 1.8, height: 1.5, length: 4.2 } } }, scene = level()
  const r = addRuckus(THREE, { scene, camera: new THREE.PerspectiveCamera(), player: me, physics, kimpact, person: () => ({ group: new THREE.Group(), update() {} }), car: () => ({ group: new THREE.Group(), update() {} }), hour: 14, seed: 3, parked: 0, hud: false }), t = r.town
  r.physics = null // only the player is under test, not the cars
  run(r, 0.2); assert.ok(Math.abs(r.player.position.y - 0.02) < 1e-9, 'feet, not the middle'); assert.equal(r.me.a, 1); at.x = 21; run(r, 0.1); assert.equal(r.me.x, 21)
  const mine = new THREE.Group(); mine.position.set(20, 0, 2); const c = r.addCar(mine, { locked: false }); t.enter(r.me, c); assert.equal(me.walker.on, false); assert.equal(me.view.group.visible, false); assert.ok(me.seat && me.away)
  mine.position.x = 24; run(r, 0.2); assert.equal(at.x, 24, 'comes along'); t.leave(r.me); assert.equal(me.walker.on, true); assert.equal(me.view.group.visible, true); assert.ok(!me.seat && !me.away); run(r, 0.1); assert.ok(Math.hypot(at.x - c.x, at.z - c.z) < 4)
  const hurt = d => { for (const f of physics.ears) f('hurt', { person: me, harm: { damage: d }, speed: 6 }) }; hurt(30); assert.equal(r.me.health, 100, 'not in the middle of a physics step'); run(r, 0.05); assert.equal(r.me.health, 70); assert.equal(me.health, 70)
  physics.fall(me); run(r, 0.1); assert.deepEqual(r.offers(), []); const x = at.x, z = at.z; hurt(90); run(r, 0.1); assert.equal(r.me.health, 100); assert.equal(me.health, 100); assert.equal(me.down, null); assert.equal(me.legs, 0); assert.ok(calls.includes('rise')); assert.ok(Math.hypot(at.x - x, at.z - z) > 5, 'at the hospital'); r.dispose()
  assert.throws(() => addRuckus(THREE, { scene, camera: new THREE.PerspectiveCamera(), player: me }), /physics/)
})

test('badly hurt behind the wheel, the player wakes up at the hospital and not at the car', () => {
  const moves = [], { ruckus: r, player } = game({ parked: 0, on: { move: p => moves.push(p) } }), t = r.town, c = t.addCar({ x: 20, z: 2, a: -Math.PI / 2, locked: false }); t.enter(r.me, c); run(r, 0.2); t.hurt(r.me, 200, 'crash'); run(r, 0.2)
  assert.equal(r.car, null); assert.equal(player.visible, true); assert.ok(Math.hypot(player.position.x - 20, player.position.z - 2) > 8); assert.equal(moves.length, 2)
})
