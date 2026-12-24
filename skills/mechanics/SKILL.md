---
name: mechanics
description: "Open-world city mechanics chosen by what each place is: robbery, burglary, car theft, witnesses who call, police that search, hiding, changing clothes, respray, fuel, fire, deliveries. For browser games (three.js, JS), Godot, Unity and other engines. Use for a wanted system, police AI, crime, heists, shops that can be robbed, NPC crowds that react, mechaniki jak w GTA, napad na sklep, policja, pościg, świadkowie, poziom poszukiwania, kradzież auta, stacja benzynowa, co można robić w mieście."
---

# Mechanics for a city

Command: `node "${CLAUDE_PLUGIN_ROOT}/src/cli.mjs"`. Run it in the user's project folder. It writes only to `.ruckus/`. Do not write a police or witness system by hand. Install this one, connect it, and add what is missing.

## 1. Give it the town

It needs the ground (walls, footways, roads) and a list of places.

- **A cobblecat map in the project:** nothing to do. The newest `<name>-places.json` with its `-solid.glb` is found by itself.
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

## 3a. JavaScript games

`install <source folder>` copies the modules to `ruckus/`, and `bake` writes `.ruckus/town.json`, which the game loads. Copy that file to where the game serves its assets.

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
- In three.js, `new TownView(THREE, scene, town)` from `ruckus/three.js` draws everybody, fire, smoke, pumps and blue lights: call `view.update(camera, dt)` after `town.step(dt)`. Your own models go in as `person(q)` and `car(c)`. With kimpact installed, `kimpactModels` from `ruckus/kimpact.js` gives you both, with hands up, phone and cowering.
- With a cobblecat map, `adoptCars(city, town)` from `ruckus/cobblecat.js` turns its parked cars into real ones that can be stolen. Its first lines show how. Leave out `parkCars` then.
- With kimpact: `on: (name, e) => name === 'crash' && town.impact(e.at.x, e.at.z, e.g * 15, me)`, and on `blast` throw things with `physics.blast`.

## 3b. Godot, Unity and other .NET engines

`install <project folder> --for godot` or `--for unity` copies the same engine with C# around it, `bake` writes the town file, copy it next to the script. It needs the NuGet package Jint 4. The node `RuckusTown` draws your scenes for people and cars and sends the event `Happened`. It works on a thread of its own. For other .NET programs use `Ruckus.LiveTown` from `Ruckus.cs`. For Unreal there is no version, say so.

## A mechanic of your own

Add an entry to `acts` in the installed `ruckus/acts.js`, before the town is made, in the form of its neighbours: `fits` says why a place suits it, `takes` how long it lasts, `makes` and `takes_up` what it leaves behind and uses up, `done` what happens. Add its name to `words.js`, then run `links` to see that it is not a dead end.

## Rules

- Schools, kindergartens, clinics, hospitals and churches carry no crime. Leave it so on real maps. Never use real business names or brands in a crime.
- Ideas of the genre are free, names, characters, texts, maps and sounds of GTA or other games are not.
- Places with `source: "guess"` are invented shop fronts. Do not call them real.
- Before you say that it works: run the game, commit a crime, watch a witness call and the police come, get away once and get caught once. Say what you did not try.
