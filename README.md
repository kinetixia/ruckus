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

## With your map

A map made by cobblecat works as it is. For any other game you describe the ground and the doors in a short file. Alleys and yards are found from the shape of the walls.

```js
import { Town } from './ruckus/index.js'
const town = new Town({ ...await (await fetch('/town.json')).json(), hour: 14 })
const me = town.addPlayer({ x: 0, z: 5 })

me.x = player.x; me.z = player.z        // every frame
town.step(dt)
const offers = town.offers(me)          // what can be done here and now
town.begin(me, offers[0])
```

The engine draws nothing and has no dependencies. For three.js there is a ready view with people, cars, fire, smoke and blue lights, and it takes the cars and people of kimpact if you have it. The whole town saves to plain data.

[cobblecat](https://github.com/kinetixia/cobblecat) · [kimpact](https://github.com/kinetixia/kimpact)

## What was tested

| | |
| --- | --- |
| Browser | played on a map of Bochnia, in Chromium |
| Godot 4.4 with .NET | a robbery from the alarm to the arrest, without a window |
| .NET 8 | the same engine in a console program |
| Unity | written, never run |
| Unreal | no version |

Not tested yet: the frame rate on real graphics cards and phones, and towns much larger than half a kilometre across.

The ideas come from the genre. There are no names, characters, maps or sounds from other games in here.

[Po polsku](docs/START-PL.md) · [Changes](CHANGELOG.md) · [Privacy](PRIVACY.md) · [Security](SECURITY.md) · [Sources and licences](NOTICE.md) · [MIT](LICENSE)
