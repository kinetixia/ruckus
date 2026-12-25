# Changes

## 0.2.6

- Reads the fences, walls and hedges of cobblecat 0.8. They stop people and the police, a garden behind them stays a garden, and nothing is planned where nobody can get in.

## 0.2.5

- `bake` reads a map in sectors from cobblecat 0.7 (`build --sectors`).
- Tried with the real `openWorld` of ferret 0.2: parked cars come and go with their sector there too. In 0.2.4 they stayed in the town forever.
- A whole city costs no more than a street: with 11 650 places the prompts take 0.06 ms a frame instead of 2.3. The small map no longer keeps a picture of the whole town, and a chase in a big city no longer stops the game with an error.

## 0.2.4

- Tried with cobblecat 0.6 and its wet winter evening. A car that is taken from the map updates only itself there, not every lamp and tree.

## 0.2.3

- `player` may be a person from kimpact's `play.person(...)`. ruckus hides them in cars, takes them along, puts them back on their feet and shares their health with the town.
- Badly hurt in a crash, the player now wakes up at the hospital. Until now they could be left standing at the car.
- Crashes and injuries from the physics reach the town between two steps, not in the middle of one.
- With your own models for people and cars, those of kimpact are no longer prepared for nothing.

## 0.2.2

- Takes an open world that loads sectors around the player, such as ferret's `openWorld`, as `city`. Parked cars come and go with their sector, keep their plates, and stay in the town once somebody has touched them.
- A saved game remembers which parked cars of the map are gone.
- A removed car no longer blocks its parking place for the traffic.

## 0.2.1

- Fits kimpact 0.4: its events, smoothed movement and lighter distant cars. kimpact 0.3 still works.
- Town cars push others evenly at any frame rate.
- Somebody who is run over twice no longer leaves a body behind in the physics.

## 0.2.0

- `addRuckus` puts the whole town into a three.js game that already runs, with prompts, the police slip and a small map. It takes a cobblecat map and kimpact physics, and works without them.
- Without a map file the streets, heights and places are read from the three.js scene.
- Cars of the game can be made known to the town. Without physics, cars of the town can be driven with a simple one.
- People and cars in the distance are drawn all at once: the town needs about fifteen draw calls however many are out.
- No more stutter when the police set off or start to search. The longest step fell from 59 to 6 ms on a map of 340 by 340 m.
- Works with `WebGPURenderer`.

## 0.1.0

- Finds out what fits where on a map: 19 mechanics, 41 kinds of places, alleys and yards from the shape of the walls.
- Witnesses, cameras, staff and owners who report what they saw. Police with patrol cars and officers on foot who search by description.
- Fuel leaks, fire that spreads, explosions, a fire crew.
- Commands `plan`, `map`, `links`, `play`, `tune`, `install`, `bake`.
- Engine for browser games, a view for three.js, models from kimpact, components for Godot and Unity.
- Reads maps made by cobblecat and makes their parked cars real.
