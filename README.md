<p align="center">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/images/banner-still.webp">
    <img src="docs/images/banner.webp" width="100%" alt="The six letters of ruckus stand masked in a police line-up. The letter c is red. When the searchlight comes, it turns round and is white like the others. Once the light is gone, it turns red again">
  </picture>
</p>

<h1 align="center">City mechanics that know where they are</h1>

A shop can be robbed, a car park has cars to steal, an alley hides you, a petrol station burns. ruckus reads the map, decides what fits where, and makes sure the parts work together. For browser games, Godot, Unity and anything else that runs JavaScript or .NET.

<p align="center">
  <a href="#install"><strong>Install</strong></a> &nbsp;&nbsp;
  <a href="#what-fits-where">What fits where</a> &nbsp;&nbsp;
  <a href="#what-was-tested">Tested</a> &nbsp;&nbsp;
  <a href="PRIVACY.md">Privacy</a> &nbsp;&nbsp;
  <a href="docs/START-PL.md" lang="pl">Po&nbsp;polsku</a>
</p>

![At night in Bochnia: a patrol car round the corner lights up the houses in blue](docs/images/night.jpg)

Taken in a test town. The town comes from cobblecat, cars and people from kimpact.

## Install

```
/plugin marketplace add kinetixia/ruckus
/plugin install ruckus@ruckus
```

Then ask Claude Code, for example "make the shops in my game robbable", "add police that search for the player" or "what could happen on this map". Node 20 or newer is needed.

## The police know what somebody saw

There is no star meter that fills up by magic. A crime becomes a case when a witness, a camera, the staff or an owner reports it, and the case holds only what they saw.

| They saw | So you can |
| --- | --- |
| jacket, trousers, hat | turn the jacket inside out in an alley, buy other clothes |
| car, colour, plate | leave it, or get new paint and plates in a workshop |
| your face | keep your distance until they forget |
| nothing | walk away slowly |

![The slip in the corner shows what the police know: a red jacket and dark trousers](docs/images/slip.jpg)

Officers search where you could have gone in that time, look into alleys, and lose you in a crowd. At night you are the only one on the street, so a crowd is no help.

## What fits where

| Place | What can happen there |
| --- | --- |
| Shop, supermarket, restaurant | robbery, by night a break-in |
| Bank, large shop | the safe, with a silent alarm |
| Car park, kerb | car theft, with alarms and owners who come back |
| Busy street | pickpocketing |
| Alley, yard | turn the jacket, hide the loot |
| Clothes shop | a new look |
| Workshop | new paint and plates |
| Pawn shop, bar | sell the loot |
| Petrol station | fuel, driving off without paying, leaks, fire, explosions |
| Restaurant, café | deliveries |

Schools, clinics, hospitals and churches stay out of it.

![A petrol station explodes](docs/images/fuel.jpg)

Every mechanic leaves something for another one: loot needs a buyer, a stolen car needs a workshop. `links` finds the loose ends and says which place could close them.

## Tried before you play

A made-up player tries every crime with three ways out and reports where nobody gets away and where there is no risk at all. `tune` then sets how long the police need for each place.

| Command | What it does |
| --- | --- |
| `plan` | what fits where, and why |
| `map` | the plan as a picture |
| `links` | what leads nowhere |
| `play` | tries every crime |
| `tune` | sets the head start of each place |
| `install` | copies the engine into your game |
| `bake` | saves the finished town for a fast start |

Run them with `node src/cli.mjs`, or let Claude do it.

## In a three.js game

One call adds the town to a game that already runs. The game keeps its player, camera and loop.

```js
import { addRuckus } from './ruckus/game.js'
const ruckus = addRuckus(THREE, { scene, camera, player })

ruckus.update(dt)        // every frame
```

| You have | What happens |
| --- | --- |
| only a scene | streets, heights and places are read from it |
| a cobblecat map | its shops, doors and parked cars are used |
| kimpact | cars crumple, people fall, blasts push |
| cars of your own | they can be stolen and reported |

Prompts, the police slip and a small map come with it, in English and Polish. People and cars in the distance are drawn all at once, in about fifteen draw calls. Claude connects it for you, and other engines and renderers work too.

[cobblecat](https://github.com/kinetixia/cobblecat) · [kimpact](https://github.com/kinetixia/kimpact)

## What was tested

| | |
| --- | --- |
| three.js 0.188 | played on a map of Bochnia with kimpact, and in a bare test level, in Chromium |
| `WebGPURenderer` | drawn through its WebGL 2 mode, not on a real WebGPU device |
| Godot 4.4 with .NET | a robbery from the alarm to the arrest, without a window |
| .NET 8 | the same engine in a console program |
| Unity | written, never run |
| Unreal | no version |

Not tested yet: the frame rate on real graphics cards and phones, and towns much larger than half a kilometre across.

The ideas come from the genre. There are no names, characters, maps or sounds from other games in here.

[Po polsku](docs/START-PL.md) · [Changes](CHANGELOG.md) · [Privacy](PRIVACY.md) · [Security](SECURITY.md) · [Sources and licences](NOTICE.md) · [MIT](LICENSE)
