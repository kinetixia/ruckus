import * as T from 'three'
import R from '@dimforge/rapier3d-compat'
import { loadCity } from 'city'
import { Kimpact } from 'kimpact/rapier.js'
import { Look, PersonView } from 'kimpact/three.js'
import * as kimpact from 'kimpact/index.js'
import { CarSound } from 'kimpact/sound.js'
import { Town, say, knownLook, huntMap } from '../web/index.js'
import { TownView } from '../web/three.js'
import { kimpactModels } from '../web/kimpact.js'

const $ = id => document.getElementById(id), wait = () => new Promise(r => setTimeout(r, 0)), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), { cars, V } = kimpact
const show = (text, share) => { $('load').textContent = text; $('bar').firstChild.style.width = share * 100 + '%' }
const touch = matchMedia('(pointer:coarse)').matches, pln = v => `${Math.round(v).toLocaleString('pl')} zł`
if (touch) $('keys').textContent = 'Lewy kciuk chodzi, wychylony do końca biegnie. Palec po ekranie obraca kamerę.'

async function start() {
  const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!window.TEST })
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap; renderer.toneMapping = T.ACESFilmicToneMapping; $('view').append(renderer.domElement)
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(58, 1, 0.1, 3500)
  const file = await (await fetch('town.json')).json()
  const city = await loadCity('city.glb', { renderer, scene, camera, hour: 17.4, detail: touch ? 45 : 70, shadow: touch ? 2048 : 4096, lamps: touch ? 5 : 8, onProgress: e => show('Wczytuję miasto', e.total ? (e.loaded / e.total) * 0.6 : 0.3) })
  $('credit').textContent = city.info.credit
  show('Uruchamiam fizykę', 0.65); await wait(); await R.init()
  const ground = (x, z) => city.groundAt(x, z)?.y ?? town.grid.height(x, z)
  const world = new R.World({ x: 0, y: -9.81, z: 0 }), physics = new Kimpact(R, world, { on: (n, e) => hear(n, e) })
  for (const s of city.solids) { const [x, y, z] = s.position, [a, b, c, w] = s.rotation; physics.describe(world.createCollider(R.ColliderDesc.cuboid(s.box[0] / 2, s.box[1] / 2, s.box[2] / 2).setTranslation(x, y, z).setRotation({ x: a, y: b, z: c, w })), { surface: { asphalt: 'Asphalt', grass: 'Grass' }[s.surface] ?? 'Concrete' }) }

  // The town, with everything ruckus found out about it beforehand.
  const town = new Town({ ...file, seed: window.TEST ?? (Date.now() % 1e6) + 1, hour: 17.4, day: 5 }); town.parkCars(18)
  const near = town.grid.nearest(8, -30, 'foot', 60), me = town.addPlayer({ x: town.grid.x(near), z: town.grid.z(near), a: 0.4, top: '#8f3328', bottom: '#2a3444', lining: '#5f6b52' })
  show('Ubieram ludzi', 0.75); await wait()
  const look = new Look(T, { detail: 0.5 }), models = kimpactModels(T, { look, PersonView, ...kimpact, detail: touch ? 0.4 : 0.5 }), phys = new Map(), bodies = new Map()
  for (const m of ['Hatchback', 'Sedan', 'Van', 'Tiny']) { look.model(kimpact.deriveSpec(cars[m]), touch ? 0.4 : 0.5); show('Tłoczę blachy', 0.8); await wait() }
  const view = new TownView(T, scene, town, { groundAt: ground, person: q => { const v = models.person(q), plain = v.update; v.update = (o, s, dt, far) => { const b = bodies.get(q.id); if (!b) return plain.call(v, o, s, dt, far); v.wear(o); v.view.from(far); v.group.position.set(0, 0, 0); v.group.rotation.set(0, 0, 0); v.view.update(b.p, dt) }; return v }, car: c => models.car(c, o => phys.get(o.id)) })
  const mine = models.person({ ...me, id: 'gracz', tall: 1.78 }); scene.add(mine.group)
  show('Gotowe', 1)

  let sound = null, extra = null, orbit = { x: 0, y: 0.12, t: 9 }, drive = null, high = !touch, hourShown = 17.4, stagger = 0
  const keys = new Set(), stick = { x: 0, y: 0 }, pedals = { gas: 0, brake: 0 }, front = { a: me.a, v: 0 }
  Object.assign(orbit, { x: me.a })

  // Cars. The one the player drives, and those close to it, move in the physics world. The rest belongs to the town.
  const solid = c => { if (phys.has(c.id)) return phys.get(c.id); const p = physics.addCar(cars[c.model], { position: V(c.x, ground(c.x, c.z) + 0.03, c.z), angle: c.a, driver: false }); p.town = c; phys.set(c.id, p); const k = moving.get(c.id); if (k) { world.removeRigidBody(k); moving.delete(c.id) } return p }
  const soft = id => { const p = phys.get(id); if (p) { physics.remove(p); phys.delete(id) } }, moving = new Map()
  const enter = c => { drive = solid(c); drive.input.handbrake = 0; if (!drive.state.occupants.driver) drive.state.occupants.driver = kimpact.newOccupant({ belted: true, airbag: drive.card.airbag !== false, door: -1 }); mine.group.visible = false; orbit.t = 9; document.body.classList.add('drive') }
  const leave = e => { if (drive) { drive.input = { throttle: 0, brake: 0, steer: 0, handbrake: 1 }; delete drive.state.occupants.driver; drive = null } mine.group.visible = true; document.body.classList.remove('drive'); if (e) { me.x = e.x; me.z = e.z } }
  function hear(n, e) {
    if (n === 'crash') { const v = Math.hypot(e.at.x - camera.position.x, e.at.z - camera.position.z); sound?.crash(clamp(e.g / 25, 0.15, 1) * clamp(9 / Math.max(v, 1), 0.1, 1)); town.impact(e.at.x, e.at.z, e.g * 15, me) }
    if (n === 'hurt' && e.car === drive && drive && e.harm?.damage) town.hurt(me, Math.min(70, e.harm.damage * 0.8), 'crash')
  }
  const together = () => {
    for (const c of town.cars) {
      const far = drive ? Math.hypot(c.x - me.x, c.z - me.z) : 1e9, p = phys.get(c.id)
      if (c.role === 'civil' && !c.wreck && !c.driver && far < 13 && !p && phys.size < 5) solid(c)
      if (p && p !== drive && far > 45 && Math.hypot(c.x - me.x, c.z - me.z) > 45) { soft(c.id); continue }
      if (phys.has(c.id)) { const b = physics.frame(phys.get(c.id)); c.x = b.p.x; c.z = b.p.z; c.a = Math.atan2(b.z.x, b.z.z); if (c.id !== me.car) { c.px = c.x; c.pz = c.z; c.pa = c.a } continue }
      if (far < 30) { let k = moving.get(c.id); const s = town.shown(c), y = ground(s.x, s.z), card = cars[c.model]; if (!k) { k = world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(s.x, y + card.height / 2 + 0.1, s.z)); world.createCollider(R.ColliderDesc.cuboid(card.width / 2, card.height / 2 - 0.1, card.length / 2), k); moving.set(c.id, k) } k.setNextKinematicTranslation({ x: s.x, y: y + card.height / 2 + 0.1, z: s.z }); k.setNextKinematicRotation({ x: 0, y: Math.sin(s.a / 2), z: 0, w: Math.cos(s.a / 2) }) } else if (moving.has(c.id)) { world.removeRigidBody(moving.get(c.id)); moving.delete(c.id) }
    }
    for (const id of [...phys.keys(), ...moving.keys()]) if (!town.car(id)) { soft(id); if (moving.has(id)) { world.removeRigidBody(moving.get(id)); moving.delete(id) } }
  }
  town.on('struck', e => { const q = town.who(e.person), c = town.car(e.car); if (!q || bodies.size > 4) return; const p = physics.addPerson({ position: V(q.x, ground(q.x, q.z) + 0.03, q.z), angle: q.a }), v = Math.min(e.speed, 16) * 0.85; physics.fall(p, { velocity: V(-Math.sin(c.a) * v, 1 + v * 0.16, -Math.cos(c.a) * v), stunned: 60 }); bodies.set(q.id, { p, t: 0 }); sound?.crash(0.3) })
  town.on('blast', e => { sound?.blast(e.power * 3, Math.hypot(e.x - me.x, e.z - me.z)); if (phys.size) physics.blast({ x: e.x, y: ground(e.x, e.z) + 0.6, z: e.z }, e.power * 1.5) })
  town.on('entered', e => { if (e.who === me.id) enter(town.car(e.car)) }); town.on('left', e => { if (e.who === me.id) leave(e) }); town.on('wreck', e => { if (e.car === me.car) { town.leave(me); town.hurt(me, 60, 'fire') } })
  for (const n of ['arrested', 'patched']) town.on(n, e => { leave(); me.x = e.x; me.z = e.z; me.px = me.x; me.pz = me.z; orbit.x = me.a; $('view').animate([{ opacity: 0 }, { opacity: 1 }], 1200) })

  // What just happened, in one sentence each.
  const kindOf = id => say('pl', 'kinds', town.byId.get(id)?.kind ?? 'shop'), feed = []
  const tell = (text, long = 4.5) => { if (feed.at(-1)?.text === text) { feed.at(-1).till = town.time + long; return } feed.push({ text, till: town.time + long }); if (feed.length > 3) feed.shift(); paintFeed() }
  const paintFeed = () => { $('feed').replaceChildren(...feed.map(f => Object.assign(document.createElement('span'), { textContent: f.text }))) }
  const lines = {
    alarm: e => (e.how === 'button' ? 'Sprzedawca wcisnął cichy alarm' : 'Wyje alarm'), noticed: () => 'Ktoś to widział', call: () => 'Świadek dzwoni na policję', hushed: () => 'Świadek odłożył telefon',
    dispatch: e => (e.role === 'fire' ? 'Jedzie straż pożarna' : 'Wyjechał patrol'), spotted: () => 'Policja cię widzi', lost: () => 'Zgubili cię. Teraz szukają', gone: () => 'Przestali szukać, ale rysopis został', cold: () => 'Sprawa ucichła',
    arrested: e => `Zatrzymany. Grzywna ${pln(e.fine)}${e.taken ? ', łup przepadł' : ''}`, patched: e => `Szpital. Rachunek ${pln(e.fine)}`, resprayed: () => 'Nowy lakier, nowe tablice', bill: e => `Do zapłaty ${pln(e.cost)}. Albo gaz do dechy`,
    leak: () => 'Z dystrybutora leje się paliwo', fire: () => 'Pali się', blast: () => null, fireout: () => 'Strażacy ugasili ogień', missed: () => 'Ktoś zauważył brak portfela', stashed: () => 'Łup schowany', robbed: () => null, struck: () => 'Potrącony człowiek leży na ulicy',
    parcel: e => `Zanieś paczkę: ${kindOf(e.to)}, zapłata ${pln(e.pay)}`, dressed: e => (e.seen ? 'Widzieli, jak się przebierasz' : 'Wyglądasz inaczej'), report: e => ({ owner: 'Właściciel zgłosił kradzież auta', camera: 'Kamera zapisała tablice', staff: 'Sprzedawca podał twój rysopis' })[e.by] ?? null
  }
  town.on('*', e => { if (e.who && e.who !== me.id) return; if (e.name === 'noticed') { if (town.time < quietTill) return; quietTill = town.time + 9 } const t = lines[e.name]?.(e); if (t) tell(t) }); let quietTill = 0

  // The slip: what the police know about you.
  const mark = (id, color) => { const p = $(id); p.setAttribute('class', color ? 'known' : 'none'); p.style.fill = color || '' }
  let was = ''
  const slip = () => {
    const c = town.wantedBy(me), l = c?.looks.at(-1), k = c?.cars.at(-1), car = town.car(me.car), best = c ? Math.max(0, ...c.looks.map(q => knownLook(q, me))) : 0
    $('state').textContent = !c ? 'Policja nic nie wie' : { sent: 'Patrol jedzie', chase: 'Widzą cię', search: 'Szukają cię', wanted: 'Mają rysopis' }[c.state]
    mark('s-top', l?.top); mark('s-low', l?.bottom); mark('s-hat', l?.hat); mark('s-face', c?.face ? '#c99a7c' : null)
    const fits = !c ? '' : car ? (c.cars.some(q => q.plate ? q.plate === car.plate : q.color === car.color && q.model === car.model) ? 'Znają to auto' : 'Nie znają tego auta') : c.looks.length ? (best >= 0.99 ? 'Wyglądasz tak samo' : best > 0.3 ? 'Trochę podobnie' : 'Wyglądasz inaczej') : 'Bez rysopisu'
    $('fit').textContent = fits; $('sum').textContent = !c ? 'Czysta kartka.' : c.state === 'search' ? `Jeszcze ${Math.max(0, Math.ceil(c.until - town.time))} s` : c.state === 'chase' ? 'Zniknij im z oczu' : c.state === 'sent' ? 'Odejdź stąd' : 'Zmień ubranie albo auto'
    $('ride').replaceChildren(...(k ? [Object.assign(document.createElement('i'), { style: `background:${k.color}` }), k.plate ?? 'bez tablic'] : []))
    const now = JSON.stringify([c?.looks.length, c?.cars.length, c?.face]), s = $('slip'); s.classList.toggle('hot', c?.state === 'chase'); if (now !== was) { was = now; s.classList.remove('new'); void s.offsetWidth; s.classList.add('new') }
    $('purse').textContent = pln(me.money); $('loot').textContent = me.loot.length ? `łup za ${pln(me.loot.reduce((a, g) => a + g.value, 0))}` : ''; $('clock').textContent = `${Math.floor(town.hour)}:${String(Math.floor((town.hour % 1) * 60)).padStart(2, '0')}`
    while (feed.length && feed[0].till < town.time) { feed.shift(); paintFeed() }
  }

  // Prompts. The first one is on E, tapping works for all.
  let offers = [], shownOffers = ''
  const prompts = () => {
    const run = town.doing(me), box = $('do')
    if (run) { if (shownOffers !== run.act + run.target) { shownOffers = run.act + run.target; const b = document.createElement('button'); b.className = 'run'; b.innerHTML = '<i></i><span></span><small>Przerwij</small>'; b.children[1].textContent = say('pl', 'acts', run.act); b.onclick = () => town.stop(me); box.replaceChildren(b) } box.firstChild.firstChild.style.width = Math.min(100, (run.at / run.takes) * 100) + '%'; return }
    const seen = new Set(); offers = me.car && me.speed > 7 ? [] : town.offers(me).filter(o => (o.ready || (o.d < 2.6 && o.why !== 'busy')) && !seen.has(o.act) && seen.add(o.act)).slice(0, 3)
    const key = JSON.stringify(offers.map(o => [o.id, o.ready, o.why])); if (key === shownOffers) return; shownOffers = key
    box.replaceChildren(...offers.map((o, i) => { const b = document.createElement('button'), p = town.byId.get(o.target); b.disabled = !o.ready; b.className = o.crime ? 'crime' : ''; b.append(Object.assign(document.createElement('kbd'), { textContent: i ? i + 1 : 'E' }), say('pl', 'acts', o.act), Object.assign(document.createElement('small'), { textContent: o.ready ? (p ? say('pl', 'kinds', p.kind) : '') : say('pl', 'why', o.why) })); b.onclick = () => take(i); return b }))
  }
  const take = i => { const o = offers[i]; if (town.doing(me)) town.stop(me); else if (o?.ready) town.begin(me, o) }

  // Map: the ground of the town, where useful places are, and only those officers you could see or hear.
  const g = town.grid, base = Object.assign(document.createElement('canvas'), { width: g.w, height: g.h }), art = base.getContext('2d'), px = art.createImageData(g.w, g.h)
  g.kind.forEach((k, n) => { const c = k === 0 ? [27, 37, 49] : town.quiet.has(n) ? [58, 92, 84] : k === 2 ? [131, 147, 160] : [74, 90, 104]; px.data.set([...c, 255], n * 4) }); art.putImageData(px, 0, 0)
  const goods = { pawn: ['#ffb648', 'K'], garage: ['#ffb648', 'W'], clothes: ['#ffb648', 'U'], fuel: ['#ff8a3c', 'S'], bank: ['#fff', 'B'], hospital: ['#fff', 'H'], police: ['#6f93ff', 'P'] }, pins = town.places.filter(p => goods[p.kind] && (p.kind !== 'clothes' || town.fits.has(p.id + '/newclothes')))
  const ctx = $('map').getContext('2d')
  const chart = () => {
    const S = 296, k = me.car ? 1.5 : 2.2, at = (x, z) => [S / 2 + (x - me.x) * k, S / 2 + (z - me.z) * k]; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#1b2531'; ctx.fillRect(0, 0, S, S)
    ctx.imageSmoothingEnabled = true; const [x0, y0] = at(g.x0, g.z0); ctx.drawImage(base, x0, y0, g.w * g.cell * k, g.h * g.cell * k)
    const c = town.wantedBy(me); if (c?.hunt && c.state !== 'wanted') { const h = huntMap(town, c), top = Math.max(...h.map(q => q.p ?? q.v ?? 1), 1e-9); for (const q of h) { const [x, y] = at(q.x, q.z); if (x < 0 || y < 0 || x > S || y > S) continue; ctx.fillStyle = `rgba(229,50,45,${0.12 + 0.5 * ((q.p ?? q.v ?? 1) / top)})`; ctx.fillRect(x - 3 * k, y - 3 * k, 6 * k, 6 * k) } }
    ctx.font = '700 21px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    const dot = (x, y, color, text) => { const d = Math.hypot(x - S / 2, y - S / 2), e = S / 2 - 18, m = d > e ? e / d : 1; x = S / 2 + (x - S / 2) * m; y = S / 2 + (y - S / 2) * m; ctx.globalAlpha = m < 1 ? 0.65 : 1; ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, 14, 0, 7); ctx.fill(); ctx.fillStyle = '#131b26'; ctx.fillText(text, x, y + 1); ctx.globalAlpha = 1 }
    const best = {}; for (const p of pins) { const d = Math.hypot(p.x - me.x, p.z - me.z); if (!best[p.kind] || d < best[p.kind].d) best[p.kind] = { p, d } } for (const { p } of Object.values(best)) dot(...at(p.x, p.z), ...goods[p.kind])
    if (me.parcel) { const p = town.byId.get(me.parcel.to); dot(...at(p.x, p.z), '#7fe0a8', '✓') }
    for (const u of town.units) { const q = town.car(u.car); if (!q || u.role !== 'police') continue; for (const o of [q, ...town.people.filter(p => u.crew?.includes(p.id) && p.does !== 'in')]) { if (Math.hypot(o.x - me.x, o.z - me.z) > 75) continue; const [x, y] = at(o.x, o.z); ctx.fillStyle = town.time % 0.6 < 0.3 ? '#2f62ff' : '#e5322d'; ctx.beginPath(); ctx.arc(x, y, o === q ? 9 : 6, 0, 7); ctx.fill() } }
    ctx.translate(S / 2, S / 2); ctx.rotate(-me.a); ctx.fillStyle = '#fff'; ctx.strokeStyle = '#131b26'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, -15); ctx.lineTo(10, 11); ctx.lineTo(0, 5); ctx.lineTo(-10, 11); ctx.closePath(); ctx.stroke(); ctx.fill()
  }

  // Input.
  addEventListener('keydown', e => { if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); if (e.repeat) return; keys.add(e.code); if (e.code === 'KeyE' || e.code === 'Digit1' || e.code === 'Enter') take(0); if (e.code === 'Digit2') take(1); if (e.code === 'Digit3') take(2); if (e.code === 'KeyF') { const i = offers.findIndex(o => ['getin', 'getout', 'cartheft'].includes(o.act)); if (i >= 0) take(i) } })
  addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear())
  for (const b of document.querySelectorAll('[data-hold]')) { const set = v => e => { e.preventDefault(); pedals[b.dataset.hold] = v }; b.onpointerdown = set(1); b.onpointerup = b.onpointercancel = b.onpointerleave = set(0) }
  { const s = $('stick'), move = e => { const r = s.getBoundingClientRect(), x = (e.clientX - r.left - 59) / 42, y = (e.clientY - r.top - 59) / 42, l = Math.max(1, Math.hypot(x, y)); stick.x = x / l; stick.y = y / l; s.firstChild.style.transform = `translate(${stick.x * 34}px,${stick.y * 34}px)` }, off = () => { stick.x = stick.y = 0; s.firstChild.style.transform = '' }; s.onpointerdown = e => { s.setPointerCapture(e.pointerId); move(e) }; s.onpointermove = e => e.buttons && move(e); s.onpointerup = s.onpointercancel = off }
  { const c = renderer.domElement; let last = null; c.onpointerdown = e => { last = [e.clientX, e.clientY]; c.setPointerCapture(e.pointerId) }; c.onpointermove = e => { if (!last || !e.buttons) return; orbit.x -= (e.clientX - last[0]) * 0.006; orbit.y = clamp(orbit.y + (e.clientY - last[1]) * 0.004, -0.2, 0.9); last = [e.clientX, e.clientY]; orbit.t = 0 }; c.onpointerup = c.onpointercancel = () => (last = null) }

  const on = (...k) => (k.some(x => keys.has(x)) ? 1 : 0)
  const walk = dt => {
    const ahead = on('KeyW', 'ArrowUp') - on('KeyS', 'ArrowDown') - stick.y, side = on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft') + stick.x, push = Math.min(1, Math.hypot(ahead, side)), run = on('ShiftLeft', 'ShiftRight') || Math.hypot(stick.x, stick.y) > 0.93, held = me.held > 0 || (town.doing(me) && !['hush'].includes(town.doing(me).act) && push < 0.1)
    const want = held || push < 0.12 ? 0 : run ? 5.4 : 1.9 * push; front.v += clamp(want - front.v, -dt * 16, dt * 11)
    if (want) { const a = orbit.x + Math.atan2(-side, ahead), d = Math.atan2(Math.sin(a - front.a), Math.cos(a - front.a)); front.a += clamp(d, -dt * 9, dt * 9) }
    const p = { x: me.x - Math.sin(front.a) * front.v * dt, z: me.z - Math.cos(front.a) * front.v * dt }; city.pushOut(p, 0.3)
    for (const c of town.cars) { const x = p.x - c.x, z = p.z - c.z; if (Math.abs(x) > 5 || Math.abs(z) > 5) continue; const s = Math.sin(c.a), k = Math.cos(c.a), card = cars[c.model], u = x * k - z * s, w = x * s + z * k, U = card.width / 2 + 0.28, W = card.length / 2 + 0.28; if (Math.abs(u) >= U || Math.abs(w) >= W) continue; const fu = U - Math.abs(u), fw = W - Math.abs(w), du = fu < fw ? Math.sign(u || 1) * fu : 0, dw = fu < fw ? 0 : Math.sign(w || 1) * fw; p.x += du * k + dw * s; p.z += -du * s + dw * k }
    if (city.groundAt(p.x, p.z)) { me.x = p.x; me.z = p.z } else front.v = 0
    me.a = front.a
    // The camera falls in behind you when you leave it alone.
    if (orbit.t > 1.6 && want && Math.abs(ahead) + 0.01 > Math.abs(side)) { const d = Math.atan2(Math.sin(front.a - orbit.x), Math.cos(front.a - orbit.x)); if (Math.abs(d) < 2.2) orbit.x += d * Math.min(1, dt * 1.6) }
  }
  const steer = dt => {
    const s = drive.input, b = physics.frame(drive), v = -(b.v.x * b.z.x + b.v.z * b.z.z), up = on('KeyW', 'ArrowUp') || pedals.gas, down = on('KeyS', 'ArrowDown') || pedals.brake, side = clamp(on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft') + stick.x, -1, 1) / (1 + Math.max(0, Math.abs(v) - 12) * 0.03)
    s.steer += clamp(side - s.steer, -dt * 4, dt * 4); s.throttle += clamp(up - s.throttle, -dt * 9, dt * 5); s.brake += clamp(down - s.brake, -dt * 12, dt * 7); s.handbrake = on('Space'); if (town.car(me.car).fuel <= 0) s.throttle = 0
    front.a = me.a; me.shown = Math.abs(v)
  }
  const spot = new T.Vector3(), aim = new T.Vector3(), eye = new T.Vector3(), poseOf = { robbery: 'aim', vault: 'aim', hush: 'aim', burglary: 'work', cartheft: 'work', pickpocket: 'work', respray: 'work', stash: 'work' }
  const film = (dt, jump) => {
    orbit.t += dt; const b = drive && physics.frame(drive), at = b ? b.p : { x: me.x, y: ground(me.x, me.z) + 1.35, z: me.z }
    if (b && orbit.t > 1.5) { const v = Math.hypot(b.v.x, b.v.z), a = v > 3 && b.v.x * b.z.x + b.v.z * b.z.z < 0 ? Math.atan2(-b.v.x, -b.v.z) : me.a, d = Math.atan2(Math.sin(a - orbit.x), Math.cos(a - orbit.x)); orbit.x += d * Math.min(1, dt * 3.2); orbit.y += (0.16 - orbit.y) * Math.min(1, dt * 2) }
    const long = b ? 6.6 : 3.5, up = b ? 1.1 : 0.35, dx = Math.sin(orbit.x), dz = Math.cos(orbit.x), rx = b ? 0 : Math.cos(orbit.x) * 0.42, rz = b ? 0 : -Math.sin(orbit.x) * 0.42
    // Walls stop the camera.
    let far = 0.4; for (; far < long; far += 0.25) { const q = { x: at.x + rx + dx * (far + 0.25) * Math.cos(orbit.y), z: at.z + rz + dz * (far + 0.25) * Math.cos(orbit.y) }, x = q.x, z = q.z; city.pushOut(q, 0.22); if (Math.hypot(q.x - x, q.z - z) > 0.01 || (!b && town.cars.some(c => { const u = x - c.x, w = z - c.z, s = Math.sin(c.a), k = Math.cos(c.a); return Math.abs(u) < 5 && Math.abs(w) < 5 && Math.abs(u * k - w * s) < 1.15 && Math.abs(u * s + w * k) < cars[c.model].length / 2 + 0.25 && at.y + up + Math.sin(orbit.y) * far < ground(c.x, c.z) + cars[c.model].height + 0.25 }))) break }
    film.far = jump ? far : far < film.far ? far : film.far + (far - film.far) * Math.min(1, dt * 4)
    const c = Math.cos(orbit.y) * film.far; spot.set(at.x + rx + dx * c, at.y + up + Math.sin(orbit.y) * film.far, at.z + rz + dz * c); spot.y = Math.max(spot.y, ground(spot.x, spot.z) + 0.3)
    if (jump || !b) camera.position.copy(spot); else camera.position.lerp(spot, 1 - Math.exp(-dt * 14)); aim.set(at.x + rx - dx * 3, at.y + up * 0.6 - Math.sin(orbit.y) * 2.2, at.z + rz - dz * 3); camera.lookAt(aim)
  }
  const dry = [me.x, me.z] // the last spot on the map, for whoever drives over its edge
  const step = dt => {
    if (drive) steer(dt); else walk(dt)
    together()
    if (phys.size || bodies.size) { const n = Math.max(1, Math.round(dt * 60)); for (let i = 0; i < n; i++) { world.timestep = dt / n; physics.step(dt / n); world.step() } }
    for (const [id, b] of bodies) { const q = town.who(id); b.t += dt; if (q && q.does === 'down' && b.p.down) { const p = b.p.down.parts.LowerTorso.body.translation(); q.x = q.px = p.x; q.z = q.pz = p.z } else if (!q || b.t > 1) { physics.remove(b.p); bodies.delete(id) } }
    if (drive) { const b = physics.frame(drive), c = town.car(me.car); if (city.groundAt(b.p.x, b.p.z)) { if (b.y.y > 0.8) dry.splice(0, 9, b.p.x, b.p.z) } else if (b.p.y < ground(dry[0], dry[1]) - 1.5) { drive.body.setTranslation({ x: dry[0], y: ground(...dry) + 0.8, z: dry[1] }, true); drive.body.setLinvel({ x: 0, y: 0, z: 0 }, true) } if (c) { c.x = b.p.x; c.z = b.p.z; c.a = Math.atan2(b.z.x, b.z.z) } }
    town.step(dt)
  }
  const draw = (dt, jump) => {
    film(dt, jump); const run = town.doing(me)
    if (!drive) mine.update({ ...me, id: 'gracz', speed: front.v, does: 'walk' }, { x: me.x, y: ground(me.x, me.z), z: me.z, a: me.a }, dt, 3, me.held > 0 ? 'freeze' : run ? poseOf[run.act] ?? null : null)
    adapt(); view.update(camera, dt); if (Math.abs(town.hour - hourShown) > 0.34) { hourShown = town.hour; city.setHour(town.hour) }
    city.update(); if (high || (stagger = (stagger + 1) % 3) === 0) city.light.shadow.needsUpdate = true
    if (draw.at !== (draw.at = Math.floor(town.time * 10))) { slip(); prompts(); chart() }
    $('speed').hidden = !drive; if (drive) $('speed').innerHTML = `${Math.round((me.shown ?? 0) * 3.6)} <small>km/h</small>`
    if (sound) { if (drive) sound.update(drive.state, me.shown ?? 0); else sound.update({ rpm: 300, throttle: 0, alive: false, skid: 0 }, 0); const a = sound.context, close = Math.min(...town.units.filter(u => ['go', 'chase', 'search', 'foot', 'drive'].includes(u.does) || u.case || u.role === 'fire').map(u => town.car(u.car)).filter(Boolean).map(c => Math.hypot(c.x - me.x, c.z - me.z)), 1e9), bell = town.cars.some(c => c.siren > town.time && Math.hypot(c.x - me.x, c.z - me.z) < 50); extra.f.frequency.setTargetAtTime(town.time % 1.2 < 0.6 ? 435 : 580, a.currentTime, 0.01); extra.g.gain.setTargetAtTime(close > 160 ? 0 : 0.05 / (1 + close / 14), a.currentTime, 0.2); extra.b.gain.setTargetAtTime(bell && town.time % 0.8 < 0.4 ? 0.03 : 0, a.currentTime, 0.02) }
    renderer.render(scene, camera)
  }
  // The eye gets used to the evening.
  const adapt = () => { const h = town.hour, dusk = clamp(Math.max((h - 15.5) / 4.5, (7.5 - h) / 3), 0, 1); renderer.toneMappingExposure = 0.75 + 1.35 * dusk }
  const fit = () => { renderer.setPixelRatio(Math.min(devicePixelRatio, touch ? 1.4 : 1.75) * fit.k); renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.fov = camera.aspect < 0.8 ? 68 : 56; camera.updateProjectionMatrix() }
  fit.k = 1; addEventListener('resize', fit); fit(); film(0.016, true); slip(); chart()
  if (window.TEST) { window.game = { T, town, me, step, draw, camera, orbit, keys, phys, bodies, physics, renderer, scene, city, view, film, get drive() { return drive } }; $('cover').remove(); return }
  $('load').textContent = ''; $('bar').remove(); $('go').hidden = false; $('go').focus()
  $('go').onclick = () => {
    $('cover').remove()
    try { sound = new CarSound(); const a = sound.context, f = a.createOscillator(), n = a.createGain(), h = a.createOscillator(), b = a.createGain(), low = a.createBiquadFilter(); f.type = 'sawtooth'; low.frequency.value = 1500; n.gain.value = b.gain.value = 0; h.type = 'square'; h.frequency.value = 920; f.connect(low).connect(n).connect(a.destination); h.connect(b).connect(a.destination); f.start(); h.start(); extra = { f, g: n, b } } catch { sound = null }
    tell('Rozejrzyj się. Na mapie: K komis, W warsztat, U ubrania', 8)
    let last = performance.now(), slow = 0, frames = 0
    const loop = now => { const real = (now - last) / 1000, dt = Math.min(real, 0.1); last = now; if (dt > 0) { step(dt); draw(dt); frames++; slow += real; if (slow > 3) { const fps = frames / slow; if (fps < 38 && fit.k > 0.5) { if (high) high = false; else { fit.k -= 0.2; fit() } } frames = slow = 0 } } requestAnimationFrame(loop) }
    requestAnimationFrame(loop)
  }
}
start().catch(e => { $('load').textContent = 'Nie udało się uruchomić: ' + e.message; console.error(e) })
