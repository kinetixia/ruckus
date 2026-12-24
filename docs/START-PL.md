<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="images/banner-still.webp">
  <img src="images/banner.webp" width="100%" alt="Zamknięta roleta sklepu w nocy. Ktoś maluje na niej sprayem napis ruckus, farba spływa, a potem mokry chodnik oświetlają niebieskie i czerwone światła policji">
</picture>

# ruckus po polsku

Mechaniki miasta, które wiedzą, gdzie są. Sklep można napaść, na parkingu stoją auta do ukradzenia, uliczka chowa przed policją, stacja benzynowa płonie. ruckus czyta mapę, dobiera do miejsc to, co pasuje, i pilnuje, żeby wszystko się ze sobą łączyło.

## Instalacja

```
/plugin marketplace add kinetixia/ruckus
/plugin install ruckus@ruckus
```

Potem napisz do Claude Code na przykład „zrób, żeby sklepy w mojej grze dało się napaść”, „dodaj policję, która szuka gracza” albo „co mogłoby się dziać na tej mapie”. Potrzebny jest Node 20 lub nowszy.

## Policja wie to, co ktoś zobaczył

Nie ma gwiazdek, które rosną same z siebie. Sprawa zaczyna się, gdy zgłosi ją świadek, kamera, sprzedawca albo właściciel, i jest w niej tylko to, co widzieli.

| Widzieli | Więc możesz |
| --- | --- |
| kurtkę, spodnie, czapkę | wywrócić kurtkę w uliczce, kupić inne ubranie |
| auto, kolor, tablice | porzucić je albo przemalować w warsztacie |
| twarz | trzymać się z daleka, aż zapomną |
| nic | spokojnie odejść |

## Komendy

| Komenda | Co robi |
| --- | --- |
| `plan` | co gdzie pasuje i dlaczego |
| `map` | plan jako obrazek |
| `links` | co prowadzi donikąd |
| `play` | wymyślony gracz próbuje każdego przestępstwa |
| `tune` | ustawia, ile czasu ma gracz w każdym miejscu |
| `install` | kopiuje silnik do gry |
| `bake` | zapisuje gotowe miasto, żeby gra szybko startowała |

Dodaj `--lang pl`, a odpowiedzi będą po polsku.

## Gra na three.js

Jedno wywołanie dodaje miasto do gry, która już działa. Gracz, kamera i pętla gry zostają Twoje.

```js
import { addRuckus } from './ruckus/game.js'
const ruckus = addRuckus(THREE, { scene, camera, player, lang: 'pl' })

ruckus.update(dt)        // co klatkę
```

| Masz | Co się dzieje |
| --- | --- |
| tylko scenę | ulice, wysokości i miejsca są czytane prosto z niej |
| mapę z cobblecat | działają jej sklepy, drzwi i zaparkowane auta |
| kimpact | auta się gną, ludzie upadają, wybuchy odpychają |
| własne auta | można je ukraść i zgłosić |

Podpowiedzi, policyjna kartka i mapka są w zestawie. Claude podłączy to za Ciebie.

[cobblecat](https://github.com/kinetixia/cobblecat) · [kimpact](https://github.com/kinetixia/kimpact)

## Co sprawdzone

- three.js 0.188: sprawdzone na mapie Bochni razem z kimpact i na pustym poziomie testowym, w Chromium. `WebGPURenderer` tylko w trybie WebGL 2.
- Godot 4.4 z .NET: cały napad od alarmu do zatrzymania, bez okna.
- Unity: napisane, ale nieuruchomione. Wersji dla Unreal nie ma.
- Niesprawdzone: płynność na prawdziwych kartach graficznych i telefonach oraz miasta dużo większe niż pół kilometra.

[English](../README.md)
