// Prompts, news, the police slip and a small map on top of a game. Lives in its own shadow root, so it and the page leave each other's styles alone.
// Colours: --ruckus-light, --ruckus-crime, --ruckus-dark, --ruckus-font on any parent element.
import { say, words } from './words.js'
import { knownLook, huntMap } from './police.js'

const CSS = `:host{all:initial;position:fixed;inset:0;z-index:20;pointer-events:none;font:500 16px/1.35 var(--ruckus-font,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif);color:#f2f5f7;--light:var(--ruckus-light,#ffb648);--crime:var(--ruckus-crime,#e5322d);--dark:var(--ruckus-dark,#131b26);-webkit-user-select:none;user-select:none}
*{box-sizing:border-box}[hidden]{display:none!important}
#slip{position:absolute;left:max(12px,env(safe-area-inset-left));top:max(12px,env(safe-area-inset-top));width:212px;background:#dde6ea;color:#1a2532;padding:9px 12px 11px;display:grid;grid-template-columns:58px 1fr;gap:2px 11px;border-top:6px solid #9fb0ba;box-shadow:0 5px 16px #0007;transform-origin:20% 0}
#slip.new{animation:drop .5s}@keyframes drop{0%{transform:translateY(-14px) rotate(-2.4deg)}60%{transform:rotate(.9deg)}}#slip.hot{border-color:#2f62ff;animation:blink 1s steps(1) infinite}@keyframes blink{50%{border-color:#e5322d}}
#slip b{grid-column:1/-1;font-weight:700}#slip svg{grid-row:span 3;width:58px;height:104px}#slip p{margin:0;font-size:14px;line-height:1.3}#fit{font-weight:700}#ride{display:flex;align-items:center;gap:7px}#ride i{width:26px;height:13px;border-radius:6px 8px 2px 2px;box-shadow:inset 0 0 0 1.5px #1a2532}
#slip.clean{width:auto;display:block;padding:7px 12px 8px}#slip.clean :not(b){display:none}path{fill:none;stroke:#8496a1;stroke-width:1.6;stroke-dasharray:3 3}path.known{stroke:#1a2532;stroke-dasharray:none}
#right{position:absolute;right:max(12px,env(safe-area-inset-right));top:max(12px,env(safe-area-inset-top));display:grid;justify-items:end;gap:7px;text-shadow:0 1px 3px #000c}canvas{width:148px;height:148px;border-radius:50%;box-shadow:0 0 0 3px #0c121a,0 5px 16px #0007;display:block}#purse{font-size:23px;font-weight:700;font-variant-numeric:tabular-nums;line-height:1.1}#loot{font-size:15px}
#news{position:absolute;left:50%;transform:translateX(-50%);bottom:calc(max(18px,env(safe-area-inset-bottom)) + 168px);width:min(440px,calc(100vw - 32px));display:grid;gap:3px;justify-items:center;text-align:center;text-shadow:0 1px 4px #000,0 0 12px #000a;font-size:18px;font-weight:600}
#do{position:absolute;left:50%;transform:translateX(-50%);bottom:max(18px,env(safe-area-inset-bottom));display:grid;gap:6px;width:min(330px,calc(100vw - 32px))}
button{all:unset;box-sizing:border-box;pointer-events:auto;cursor:pointer;touch-action:manipulation;display:flex;align-items:center;gap:10px;min-height:46px;padding:6px 14px;background:color-mix(in srgb,var(--dark) 90%,transparent);border-radius:4px;position:relative;overflow:hidden}button:focus-visible{outline:3px solid var(--light);outline-offset:2px}
button:first-child{background:var(--light);color:#1d1406;font-weight:700}button.crime:first-child{background:var(--crime);color:#fff}button[disabled]:nth-child(n){background:color-mix(in srgb,var(--dark) 72%,transparent);color:#a9b7c3;font-weight:500;cursor:default}button.run:first-child{background:color-mix(in srgb,var(--dark) 90%,transparent);color:#fff}
kbd{font:inherit;font-weight:700;min-width:1.1em;text-align:center}small{margin-left:auto;font-size:14px;font-weight:500;position:relative}button span{position:relative}.run i{position:absolute;inset:0 auto 0 0;background:var(--crime);width:0;opacity:.8}
@media(min-width:900px){#news{bottom:auto;top:20px;font-size:20px}}@media(pointer:coarse){kbd{display:none}}
@media(max-width:560px){#slip{width:186px;padding:7px 9px 8px;gap:1px 8px;grid-template-columns:46px 1fr}#slip svg{width:46px;height:84px}#slip b{font-size:15px}canvas{width:112px;height:112px}#do{bottom:160px}#news{bottom:320px;font-size:17px}}
@media(max-height:480px){#do{width:250px}button{min-height:44px}#news{font-size:16px}canvas{width:104px;height:104px}}@media(prefers-reduced-motion:reduce){#slip.hot,#slip.new{animation:none}}`
const BODY = `<div id="slip"><b id="state"></b><svg viewBox="0 0 58 104" aria-hidden="true"><path id="hat" d="M19 13a10 10 0 0 1 20 0h5v3H19z"/><path id="face" d="M21 16h16v5a8 8 0 0 1-16 0z"/><path id="top" d="M23 32h12l11 4 4 25-7 1-3-14v16H18V48l-3 14-7-1 4-25z"/><path id="low" d="M18 65h22l-1 35h-8l-2-24-2 24h-8z"/></svg><p id="fit"></p><p id="sum"></p><p id="ride"></p></div><div id="right"><canvas width="296" height="296" hidden></canvas><div id="purse"></div><div id="loot"></div></div><div id="news" aria-live="polite"></div><div id="do"></div>`
const goods = { pawn: ['#ffb648', 'P', 'K'], garage: ['#ffb648', 'W', 'W'], clothes: ['#ffb648', 'C', 'U'], fuel: ['#ff8a3c', 'F', 'S'], bank: ['#fff', 'B', 'B'], hospital: ['#fff', 'H', 'H'] }

export class Hud {
  /** coin(sum): how money is written. map, slip, purse: false leaves that part out. */
  constructor(game, { lang = 'en', keys = true, map = true, slip = true, purse = true, coin = v => (lang === 'pl' ? `${Math.round(v).toLocaleString('pl')} zł` : `$${Math.round(v).toLocaleString('en')}`), parent = document.body } = {}) {
    Object.assign(this, { game, lang, coin, map, slip, purse, keys, lines: [], shown: '', quiet: 0, was: '', wait: 0, off: [] })
    this.host = document.createElement('div'); this.host.className = 'ruckus-hud'; const root = this.host.attachShadow({ mode: 'open' }); root.innerHTML = `<style>${CSS}</style>${BODY}`; parent.append(this.host)
    this.$ = Object.fromEntries([...root.querySelectorAll('[id]')].map(e => [e.id, e])); this.canvas = root.querySelector('canvas'); this.canvas.hidden = !map; this.$.slip.hidden = !slip; this.$.purse.hidden = this.$.loot.hidden = !purse
    const t = game.town; this.off.push(t.on('*', e => this.hear(e)))
    if (keys) { const press = e => { if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName) || e.target?.isContentEditable) return; const n = e.code === 'KeyE' ? 0 : ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code); if (n >= 0) this.take(n) }; addEventListener('keydown', press); this.off.push(() => removeEventListener('keydown', press)) }
  }
  say(group, key, o) { let s = say(this.lang, group, key); for (const k in o) s = s.replace(`{${k}}`, o[k]); return s }
  take(n) { const { town, me } = this.game; if (town.doing(me)) this.game.act(); else if (this.offers?.[n]) this.game.act(this.offers[n]) }
  /** A line of your own among the news. */
  tell(text, long = 4.5) { const now = this.game.town.time, last = this.lines.at(-1); if (last?.text === text) { last.till = now + long; return } this.lines.push({ text, till: now + long }); if (this.lines.length > 3) this.lines.shift(); this.#news() }
  #news() { this.$.news.replaceChildren(...this.lines.map(l => Object.assign(document.createElement('span'), { textContent: l.text }))) }
  hear(e) {
    const { town: t, me } = this.game; if (e.who && e.who !== me.id) return
    if (e.name === 'noticed') { if (t.time < this.quiet) return; this.quiet = t.time + 9 }
    const key = { alarm: e.how === 'button' ? 'button' : 'alarm', dispatch: e.role === 'fire' ? 'fire' : 'dispatch', fire: 'burning', dressed: e.seen ? 'watched' : 'dressed', report: ['owner', 'camera', 'staff'].includes(e.by) ? e.by : null, arrested: 'arrested', patched: 'patched' }[e.name] ?? (Object.hasOwn(words.en.news, e.name) ? e.name : null)
    if (key) this.tell(this.say('news', key, { sum: this.coin(e.fine ?? e.cost ?? e.pay ?? 0), place: e.name === 'parcel' ? this.say('kinds', t.byId.get(e.to)?.kind ?? 'shop') : '' }))
  }
  update() {
    const { town: t, me } = this.game, run = t.doing(me); if (run && this.bar) this.bar.style.width = `${Math.min(100, (run.at / run.takes) * 100)}%`
    const now = Math.floor(t.time * 8); if (now === this.wait) return
    this.wait = now; if (this.slip) this.#slip(t, me); this.#prompts(t, me, run); if (this.map) this.#chart(t, me)
    if (this.purse) { set(this.$.purse, this.coin(me.money)); set(this.$.loot, me.loot.length ? this.say('slip', 'loot', { sum: this.coin(me.loot.reduce((a, g) => a + g.value, 0)) }) : '') }
    if (this.lines[0]?.till < t.time) { this.lines = this.lines.filter(l => l.till >= t.time); this.#news() }
  }
  // Only what the police really know is coloured in.
  #slip(t, me) {
    const c = t.wantedBy(me), l = c?.looks.at(-1), k = c?.cars.at(-1), car = t.car(me.car), best = c ? Math.max(0, ...c.looks.map(q => knownLook(q, me))) : 0, w = (key, o) => this.say('slip', key, o), mark = (id, color) => { const p = this.$[id]; p.setAttribute('class', color ? 'known' : ''); p.style.fill = color || '' }
    set(this.$.state, w(c ? c.state : 'clean')); mark('top', l?.top); mark('low', l?.bottom); mark('hat', l?.hat); mark('face', c?.face ? '#c99a7c' : null)
    set(this.$.fit, !c ? '' : w(car ? (c.cars.some(q => (q.plate ? q.plate === car.plate : q.color === car.color && q.model === car.model)) ? 'carknown' : 'carnew') : !c.looks.length ? 'nolook' : best >= 0.99 ? 'same' : best > 0.3 ? 'alike' : 'other'))
    set(this.$.sum, !c || c.state === 'wanted' ? '' : c.state === 'search' ? w('left', { s: Math.max(0, Math.ceil(c.until - t.time)) }) : w(c.state === 'chase' ? 'hide' : 'away'))
    const now = JSON.stringify([c?.looks.length, c?.cars.length, c?.face, k?.color, k?.plate]), s = this.$.slip; s.classList.toggle('hot', c?.state === 'chase'); s.classList.toggle('clean', !c); if (now === this.was) return
    this.$.ride.replaceChildren(...(k ? [Object.assign(document.createElement('i'), { style: `background:${k.color}` }), k.plate ?? w('noplate')] : [])); if (this.was) { s.classList.remove('new'); void s.offsetWidth; s.classList.add('new') } this.was = now
  }
  #prompts(t, me, run) {
    const box = this.$.do, make = (cls, ...kids) => { const b = document.createElement('button'); b.className = cls; b.append(...kids); return b }, el = (tag, text = '') => Object.assign(document.createElement(tag), { textContent: text })
    if (run) { const key = run.act + run.target; if (this.shown === key) return; this.shown = key; this.bar = el('i'); const b = make('run', this.bar, el('span', this.say('acts', run.act)), el('small', this.say('slip', 'stop'))); b.onclick = () => this.take(0); box.replaceChildren(b); return }
    this.bar = null; this.offers = this.game.offers(3); const key = JSON.stringify(this.offers.map(o => [o.id, o.ready, o.why])); if (key === this.shown) return
    this.shown = key; box.replaceChildren(...this.offers.map((o, i) => { const p = t.byId.get(o.target), b = make(o.crime ? 'crime' : '', ...(this.keys ? [el('kbd', i ? String(i + 1) : 'E')] : []), el('span', this.say('acts', o.act)), el('small', o.ready ? (p ? this.say('kinds', p.kind) : '') : this.say('why', o.why))); b.toggleAttribute('disabled', !o.ready); b.onclick = () => o.ready && this.take(i); return b }))
  }
  // The ground of the town, useful places nearby, and only those police cars you could see or hear.
  // The part of the town around the player, painted again after some thirty metres. A whole city would not fit into a picture on a phone.
  #paper({ x, z }) {
    const { town: t } = this.game, g = t.grid, n = Math.ceil(264 / g.cell), c = (this.base ??= Object.assign(document.createElement('canvas'), { width: n, height: n })), a = c.getContext('2d'), px = a.createImageData(n, n), d = new Uint32Array(px.data.buffer)
    const i0 = Math.round((x - g.x0) / g.cell - n / 2), j0 = Math.round((z - g.z0) / g.cell - n / 2); this.sheet = { x, z, x0: g.x0 + i0 * g.cell, z0: g.z0 + j0 * g.cell, size: n * g.cell }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const u = i0 + i, v = j0 + j; if (u < 0 || v < 0 || u >= g.w || v >= g.h) continue; const m = v * g.w + u, k = g.kind[m]; d[j * n + i] = k === 0 ? 0xff31251b : t.quiet.has(m) ? 0xff545c3a : k === 2 ? 0xffa09383 : 0xff685a4a }
    a.putImageData(px, 0, 0); this.pins ??= t.places.filter(p => goods[p.kind])
  }
  #chart(t, me) {
    const x = (this.ctx ??= this.canvas.getContext('2d')), g = t.grid, S = 296, k = me.car ? 1.5 : 2.2, at = (a, b) => [S / 2 + (a - me.x) * k, S / 2 + (b - me.z) * k], pl = this.lang === 'pl' ? 2 : 1
    x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#1b2531'; x.fillRect(0, 0, S, S); if (!this.sheet || Math.hypot(me.x - this.sheet.x, me.z - this.sheet.z) > 30) this.#paper(me); x.drawImage(this.base, ...at(this.sheet.x0, this.sheet.z0), this.sheet.size * k, this.sheet.size * k)
    const c = t.wantedBy(me); if (c?.hunt && c.state !== 'wanted') for (const q of huntMap(t, c)) { const [a, b] = at(q.x, q.z); if (a < 0 || b < 0 || a > S || b > S) continue; x.fillStyle = `rgba(80,130,255,${0.12 + 0.5 * q.p})`; x.fillRect(a - 2 * k, b - 2 * k, 4 * k, 4 * k) }
    x.font = '700 21px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'
    const dot = (a, b, color, text, r = 15) => { const d = Math.hypot(a - S / 2, b - S / 2), e = S / 2 - 18, m = d > e ? e / d : 1; a = S / 2 + (a - S / 2) * m; b = S / 2 + (b - S / 2) * m; x.globalAlpha = m < 1 ? 0.65 : 1; x.fillStyle = color; x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); if (text) { x.fillStyle = '#131b26'; x.fillText(text, a, b + 1) } x.globalAlpha = 1 }
    const best = {}; for (const p of this.pins) { const d = Math.hypot(p.x - me.x, p.z - me.z); if (!best[p.kind] || d < best[p.kind].d) best[p.kind] = { p, d } } for (const { p } of Object.values(best)) dot(...at(p.x, p.z), goods[p.kind][0], goods[p.kind][pl])
    if (me.parcel) { const p = t.byId.get(me.parcel.to); if (p) dot(...at(p.x, p.z), '#7fe0a8', '✓') }
    for (const u of t.units) { const q = u.role === 'police' && t.car(u.car); if (!q) continue; for (const o of [q, ...t.people.filter(p => u.crew?.includes(p.id) && p.does !== 'in')]) { const d = Math.hypot(o.x - me.x, o.z - me.z); if (d < 75 && (d < 30 || o === q || g.sight(me.x, me.z, o.x, o.z))) dot(...at(o.x, o.z), Math.floor(t.time * 3) % 2 ? '#5f8bff' : '#ff5a52', '', o === q ? 11 : 7) } }
    x.translate(S / 2, S / 2); x.rotate(-me.a); x.fillStyle = '#fff'; x.strokeStyle = '#131b26'; x.lineWidth = 3; x.beginPath(); x.moveTo(0, -15); x.lineTo(10, 11); x.lineTo(0, 5); x.lineTo(-10, 11); x.closePath(); x.stroke(); x.fill()
  }
  dispose() { for (const f of this.off) f(); this.host.remove() }
}
const set = (e, text) => { if (e.textContent !== text) e.textContent = text }
