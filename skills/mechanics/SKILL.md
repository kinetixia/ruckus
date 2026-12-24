---
name: mechanics
description: "Open-world city mechanics chosen by what each place is: robbery, burglary, car theft, witnesses who call, police that search, hiding, changing clothes, respray, fuel, fire, deliveries. For browser games (three.js, JS), Godot, Unity and other engines. Use for a wanted system, police AI, crime, heists, shops that can be robbed, NPC crowds that react, mechaniki jak w GTA, napad na sklep, policja, pościg, świadkowie, poziom poszukiwania, kradzież auta, stacja benzynowa, co można robić w mieście."
---

# Mechanics for a city

Command: `node "${CLAUDE_PLUGIN_ROOT}/src/cli.mjs"`. Run it in the user's project folder. It writes only to `.ruckus/`. Do not write a police or witness system by hand. Install this one, connect it, and add what is missing.

## 1. Give it the town

It needs the ground (walls, footways, roads) and a list of places.

- **A cobblecat map in the project:** nothing to do. The newest `<name>-places.json` with its `-solid.glb` is found by itself.
- **A three.js game without such a map:** go to 3a, the streets can be read from the running scene.
- **Any other game:** write `town.mjs` and pass `--town town.mjs` to every command. Take the numbers from the level itself, never invent a layout.

```js
export const name = 'Harbour'
export const bounds = [-120, -80, 120, 80]            // x0, z0, x1, z1 in metres, y is up
export const at = (x, z) => 'road'                    // or 'foot' or 'wall', or { kind: 'foot', y: 1.2 } on hills
export const places = [
  { id: 'corner-shop', kind: 'convenience', at: [12, 0, 4], facing: [0, 1], hours: 'Mo-Su 06:00-23:00' },
  { id: 'lot', kind: 'parking', ring: [[30, 0], [60, 0], [60, 25], [30, 25]] }
]
```

`at` is the door, `facing` points out of it. `kind` takes plain words and map categories (`gas_station`, `shop=jewelry`). Alleys and yards are found from the shape of the walls, do not list them. A 2D game uses its own x and y as x and z.

## 2. Look at the plan

`plan` prints what fits where, how hard the escape is, how far the next corner to hide is, and when the police arrive. `map` draws it. Then:

- `links` follows what each mechanic leaves behind to the one that uses it up. If something leads nowhere, such as stolen cars without a workshop, it names places that could take that part. Put the fix in `.ruckus/rules.json` or tell the user what to build.
- `play` lets a made-up player try every crime and three ways out. `nobody gets away` and `no risk` need a change. `tune` sets the head start of each place by itself.

Show the user the few most interesting findings, not the whole table.

`.ruckus/rules.json` is for wishes of the user. Write it with Write or Edit:

```json
{ "off": ["pickpocket"], "money": 1.5, "set": { "minutesPerSecond": 0.5 },
  "places": { "corner-shop": { "kind": "pawn", "head": 6, "money": 2 }, "church": false, "museum": { "acts": ["burglary"] } } }
```

`head` is extra seconds before the police set off. `acts` replaces the choice for one place.

## 3a. three.js games

`install <source folder>` copies the modules to `ruckus/`, and `bake` writes `.ruckus/town.json`. Copy that file to where the game serves its assets. `addRuckus` does the rest. The game keeps its own player, camera, loop and renderer.

```js
import { addRuckus } from './ruckus/game.js'
const ruckus = addRuckus(THREE, {
  scene, camera, player, renderer,                    // player: the Object3D that walks
  town: await (await fetch('/town.json')).json(),
  clothes: { top: '#8a3b2a', bottom: '#2b3038' },     // colours the player really wears, witnesses describe them
  lang: 'en', hour: 14,
  on: { enter: (car, object) => {}, leave: spot => {}, move: spot => {} }
})
await ruckus.ready                                    // behind the loading screen

// every frame, after moving the player and before rendering
if (ruckus.car) ruckus.drive({ throttle, brake, steer, handbrake })   // instead of walking
else ruckus.pushOut(player.position)                  // keeps the player out of cars
ruckus.update(dt)
```

- **The game has no cobblecat map and its level exists only in three.js:** leave out `town`. The streets are then read from the scene: everything one can walk to from the player's place. Meshes or materials called road, street, asphalt, ulica or jezdnia are roads, or give `read: { roads: [{ line: [[x, z], ...], width: 7 }] }`. Objects called after what they are (`shop_1`, `Bank`, `petrol station`) or with `userData.place = 'shop'` are places. `read` also takes `radius` (220), `cell`, `bounds`, `skip` (things that move), `kind(mesh)` and `places`. Use `userData.ruckus = false` for what should be ignored. Check it: there must be roads that lead to the edge, and the places at the right doors. For `plan`, `links` and `play`, save `JSON.stringify(ruckus.town.file('Name'))` from the running game as `.ruckus/town.json`.
- **A player with a physics body or a character controller:** `move` is called when the town puts the player somewhere else (arrest, hospital, getting out). Move the body there too, or it jumps back.
- `front: '+z'` when the character model looks along +z, as many downloaded ones do. If the police look the wrong way past the player, this is why.
- **Cars of the game:** `ruckus.addCar(object, { model: 'Sedan', color })`. The town knows them, the game draws and drives them. `model` is Hatchback, Sedan, Van or Tiny.
- **With cobblecat:** pass `city` from `loadCity`. Its parked cars can then be stolen, and heights come from the map. A world that loads sectors around the player, such as `openWorld` of ferret, goes in as `city` too: its cars come and go with their sector, stolen ones stay. `bake` finds the `world.json` of `cobblecat build --sectors` by itself. Order in a frame: `play.update`, `ground.update(camera)`, `ruckus.update`, then the camera, `world.update`, `city.update`.
- **With kimpact:** pass `physics` and `kimpact: { ...kimpact, Look, PersonView }`, where `kimpact` is all of `kimpact/index.js`, and `look` if the game has one. The order in a frame is `physics.advance(dt)`, `map.update()`, `ruckus.update(dt)`. The player's car and the parked ones around it are then real, whoever is run over falls, blasts push. Put a cobblecat map into the physics with `addCity(physics, city, { cars: false })` from `kimpact/map.js`: the parked cars belong to ruckus.
- **The player is a person of kimpact:** `const me = play.person(...)`, `play.follow = me`, then `addRuckus(THREE, { ..., player: me, physics: play.physics, look: play.look })` and `play.city(city, { cars: false })`. Each frame set `me.want` on foot or call `ruckus.drive` in a car, then `play.update(dt)`, then `ruckus.update(dt)`. Getting in and out, falling, injuries, arrest and hospital are done, so leave out `play.enter`, `play.leave`, `on.move` and `pushOut`. Let the camera follow `ruckus.player.position` (the feet, in a car the car).
- **Prompts, police slip and map** come with it, E and 1 to 3 or a tap choose. `hud: { map: false, slip: false, purse: false, coin: v => '...' }` leaves parts out, colours are CSS variables (`--ruckus-light`, `--ruckus-crime`, `--ruckus-dark`, `--ruckus-font`). With `hud: false` draw your own from `ruckus.offers()` and call `ruckus.act(offer)`. `keys: false` if E is taken.
- **Models of the game:** `person(q)` and `car(c)` return `{ group, update(thing, spot, dt, distance), dispose() }`. They are used for the nearest ones only (`rich: { people: [24, 10], cars: [28, 4] }` is metres and how many), everybody else is drawn in about fifteen calls. Lower it for phones.
- `WebGPURenderer` works when you pass `renderer`.
- `ruckus.town` is the town below, `ruckus.me` the player in it, `ruckus.save()` and `ruckus.load(data)` the saved game, `ruckus.dispose()` removes all of it.

## 3b. Other JavaScript games

The same files without three.js. The game draws everything itself.

```js
import { Town, say } from './ruckus/index.js'
const file = await (await fetch('/town.json')).json()
const town = new Town({ ...file, hour: 14, seed: 7 })
town.parkCars(12)                                    // or town.addCar({ x, z, a, model, color }) for cars of your own
const me = town.addPlayer({ x: 0, z: 5, top: '#8a3b2a', bottom: '#2b3038' })   // the colours of the clothes matter

// every frame: your game moves the player, the town moves everybody else
me.x = player.x; me.z = player.z; me.a = player.yaw   // in a car: move town.car(me.car) instead
town.step(dt)
for (const q of town.people) { const s = town.shown(q); draw(q, s.x, s.y, s.z, s.a) }   // q.role, q.does, q.top, q.bottom
for (const c of town.cars) { const s = town.shown(c); drawCar(c, s) }                    // c.model, c.color, c.role, c.siren, c.wreck

const offers = town.offers(me)                        // [{ act, x, z, ready, why }], nearest first
showPrompt(say('en', 'acts', offers[0]?.act))         // when the key is pressed: town.begin(me, offers[0])
const job = town.doing(me)                            // job.at / job.takes for a progress bar, town.stop(me) to break off
```

- An angle of 0 looks along -z, `a` grows to the left, the same as in three.js.
- `town.heat(me)` is 0 to 5. `town.wantedBy(me)` holds what the police know: `looks`, `cars`, `last`, `state` (`sent`, `chase`, `search`, `wanted`). Showing that to the player is better than stars, because it tells them what to change.
- Listen with `town.on(name, e => {})` or `'*'`: `money loot clerk alarm noticed call report dispatch arrived spotted lost gone cold grab arrested patched hurt dressed entered left resprayed bill leak fire blast wreck fireout parcel struck`. After `arrested`, `patched` and `left`, put your player at `e.x, e.z`.
- What the game adds on its own is reported: `town.crime(me, { kind: 'shooting', level: 4, sight: 60, noise: 90 })`, `town.hurt(person, 30)`, `town.impact(x, z, kilonewtons, me)` for a crash, `town.ignite(x, z)`.
- What a person does is in `does`: `walk stand look freeze flee call cower down`. Give at least freeze (hands up), call (phone) and flee their own animation, or the player cannot see what is going on.
- `town.save()` is plain data, `town.load(data)` goes on exactly from there. Fixed steps and one seed make every run repeatable.
- In three.js, `TownView` from `ruckus/three.js` is the drawing part of `addRuckus` alone.

## 3c. Godot, Unity and other .NET engines

`install <project folder> --for godot` or `--for unity` copies the same engine with C# around it, `bake` writes the town file, copy it next to the script. It needs the NuGet package Jint 4. The node `RuckusTown` draws your scenes for people and cars and sends the event `Happened`. It works on a thread of its own. For other .NET programs use `Ruckus.LiveTown` from `Ruckus.cs`. For Unreal there is no version, say so.

## A mechanic of your own

Add an entry to `acts` in the installed `ruckus/acts.js`, before the town is made, in the form of its neighbours: `fits` says why a place suits it, `takes` how long it lasts, `makes` and `takes_up` what it leaves behind and uses up, `done` what happens. Add its name to `words.js`, then run `links` to see that it is not a dead end.

## Rules

- Schools, kindergartens, clinics, hospitals and churches carry no crime. Leave it so on real maps. Never use real business names or brands in a crime.
- Ideas of the genre are free, names, characters, texts, maps and sounds of GTA or other games are not.
- Places with `source: "guess"` are invented shop fronts. Do not call them real.
- Before you say that it works: run the game, commit a crime, watch a witness call and the police come, get away once and get caught once. Say what you did not try.
