// The mechanics. Each says where it fits, what it needs, how long it takes, and what it leaves behind for the others.
//   fits(place, ctx)  facts why it belongs there, or null       crime   what the police call it
//   makes, takes_up   what it leaves behind and what it uses up  spots   places or things near the player where it can start
//   needs             a reason from words.why, or true           done    what happens at the end
import { kinds, isOpen } from './places.js'

const has = (p, ...k) => k.includes(p.kind), prof = p => kinds[p.kind]
const round5 = v => Math.max(5, Math.round(v / 5) * 5)
const looted = (t, p) => (t.memory[p.id]?.takenAt ?? -1e9) > t.time - t.set.shopRest * 60

export const acts = {
  robbery: {
    crime: 'robbery', weight: 3, sight: 32, noise: 9, makes: ['money', 'description', 'search'], reach: 3.2, armed: true, room: 14, worth: p => prof(p).till,
    fits: (p, c) => (prof(p).till && prof(p).group !== 'garage' ? { till: prof(p).till } : null),
    takes: p => 5 + prof(p).nerve * 7,
    needs: (t, me, p) => (me.car ? 'oncar' : t.memory[p.id]?.scaredTill > t.time ? 'scared' : !t.openNow(p) ? 'closed' : true),
    begin(t, me, p, run) {
      const k = prof(p), m = t.recall(p.id), again = m.robbed ?? 0
      run.brave = t.rnd() < k.nerve * 0.35 + again * 0.12 // some staff press the button at once, some only when it is over
      run.guard = k.guard || again >= 2
      run.paid = 0
      t.tell('clerk', { place: p.id, does: 'handsup' })
    },
    tick(t, me, p, run) {
      if (!run.button && ((run.brave && run.at > 1.5) || (run.guard && run.at > 2.5))) { run.button = true; t.alarm(p, me, 'button') }
      const due = Math.floor((run.at / run.takes) * 4), all = prof(p).till * run.pay * (looted(t, p) ? 0.15 : 1) * (0.8 + 0.4 * run.luck)
      while (run.paid < Math.min(due, 4)) { run.paid++; t.earn(me, round5(all / 4), 'robbery') }
    },
    done(t, me, p, run) { t.robbed(p, me, run) }, broke(t, me, p, run) { t.robbed(p, me, run) }
  },
  vault: {
    crime: 'safe breaking', weight: 4, lead: 12, sight: 32, noise: 18, makes: ['money', 'loot', 'description', 'search'], reach: 3.2, armed: true, room: 90, worth: p => prof(p).safe,
    fits: p => (prof(p).safe ? { safe: prof(p).safe } : null), takes: p => 14 + prof(p).nerve * 14,
    needs: (t, me, p) => (me.car ? 'oncar' : t.memory[p.id]?.vaultAt > t.time - t.set.shopRest * 180 ? 'emptied' : t.memory[p.id]?.scaredTill > t.time ? 'scared' : !t.openNow(p) ? 'closed' : true),
    begin(t, me, p, run) { t.tell('clerk', { place: p.id, does: 'handsup' }) },
    tick(t, me, p, run) { if (!run.button && run.at > 3) { run.button = true; t.alarm(p, me, 'button') } },
    done(t, me, p, run) { t.recall(p.id).vaultAt = t.time; const v = prof(p).safe * run.pay * (0.8 + 0.4 * run.luck); t.earn(me, round5(v * 0.5), 'vault'); t.loot(me, 'valuables', round5(v), p); t.robbed(p, me, run) }, broke(t, me, p, run) { t.robbed(p, me, run) }
  },
  burglary: {
    crime: 'burglary', weight: 2, sight: 26, noise: 24, makes: ['loot', 'description', 'search'], reach: 3, room: 45, worth: (p, c) => prof(p).goods / (4 + Math.min(c.hide, 30)),
    fits: p => (prof(p).goods && !prof(p).flat && (prof(p).group === 'home' || p.hours || prof(p).open[1] - prof(p).open[0] < 24) ? { goods: prof(p).goods } : null),
    takes: p => 6 + (prof(p).quick ? 6 : 3),
    needs: (t, me, p) => (me.car ? 'oncar' : t.memory[p.id]?.scaredTill > t.time || looted(t, p) ? 'emptied' : prof(p).group === 'home' ? (t.hour > 8 && t.hour < 16 ? true : 'open') : t.openNow(p) ? 'open' : true),
    begin(t, me, p) { t.tell('sound', { what: 'glass', x: p.x, z: p.z }) },
    tick(t, me, p, run) { if (!run.button && prof(p).group !== 'home' && run.at > (prof(p).quick ? 1 : 4)) { run.button = true; t.alarm(p, me, 'siren') } },
    done(t, me, p, run) { t.loot(me, prof(p).group === 'home' ? 'valuables' : p.kind, round5(prof(p).goods * run.pay * (0.7 + 0.6 * run.luck)), p); t.robbed(p, me, run) }
  },
  cartheft: {
    crime: 'car theft', weight: 1, sight: 20, noise: 6, makes: ['hotcar', 'description', 'search'], reach: 2.8, thing: 'car',
    fits: (p, c) => (p.kind === 'parking' ? { cars: true } : null), takes: () => 4.5,
    spots: (t, me) => (me.car ? [] : t.cars.filter(c => c.locked && !c.wreck && c.role !== 'police')),
    begin(t, me, c, run) { run.takes = 3 + 3 * c.guarded; run.beeps = t.rnd() < 0.25 + c.guarded * 0.5 },
    tick(t, me, c, run) { if (run.beeps && !run.button && run.at > run.takes * 0.45) { run.button = true; c.siren = t.time + 14; t.tell('sound', { what: 'caralarm', car: c.id, x: c.x, z: c.z }); t.heard(c, 30, me); c.ownerAt = Math.min(c.ownerAt ?? Infinity, t.time + 9 + 12 * t.rnd()) } },
    done(t, me, c) { c.locked = false; c.stolen = true; c.lostAt = { x: c.x, z: c.z }; c.ownerAt ??= t.time + 40 + 150 * t.rnd(); t.enter(me, c) }
  },
  getin: { reach: 3, thing: 'car', takes: () => 0.7, spots: (t, me) => (me.car ? [] : t.cars.filter(c => !c.locked && !c.wreck && !c.driver && c.role !== 'police')), done(t, me, c) { t.enter(me, c) } },
  getout: { reach: 99, thing: 'car', takes: () => 0.5, spots: (t, me) => (me.car ? [t.car(me.car)] : []), needs: (t, me) => ((me.speed ?? 0) < 2 ? true : 'busy'), done(t, me) { t.leave(me) } },
  pickpocket: {
    crime: 'theft', weight: 1, sight: 14, noise: 0, makes: ['money', 'loot', 'description', 'search'], reach: 1.7, thing: 'person', room: 70, worth: (p, c) => c.crowd,
    fits: (p, c) => (c.crowd >= 2 && !prof(p).calm && !['alley', 'yard'].includes(p.kind) ? { crowd: +c.crowd.toFixed(1) } : null), takes: () => 2.2,
    spots: (t, me) => (me.car ? [] : t.people.filter(q => q.role === 'civil' && ['walk', 'stand'].includes(q.does) && !q.robbed && t.behind(me, q))),
    tick(t, me, q, run) { if (run.at > 0.8 && !t.behind(me, q)) { t.saw(q, me, 'theft', 1); t.react(q, me); return 'broke' } },
    done(t, me, q) { q.robbed = true; q.missedAt = t.time + 6 + 25 * t.rnd(); t.earn(me, round5(20 + 110 * t.rnd() ** 2), 'pickpocket'); if (t.rnd() < 0.35) t.loot(me, 'phone', round5(90 + 200 * t.rnd()), q) }
  },
  hush: {
    crime: 'threat', weight: 1, sight: 16, noise: 6, takes_up: ['call'], reach: 3.2, thing: 'person', takes: () => 1.2,
    spots: (t, me) => (me.car ? [] : t.people.filter(q => q.does === 'call' && q.role === 'civil')),
    done(t, me, q) { q.call = null; q.quiet = t.time + 90; q.does = 'cower'; q.until = t.time + 8; t.tell('hushed', { person: q.id }) }
  },
  turncoat: {
    takes_up: ['description'], reach: 2, thing: 'self', takes: () => 2.5, spots: (t, me) => (!me.car && !me.turned && t.quietAt(me) ? [me] : []), fits: p => (has(p, 'alley', 'yard') ? { ways: p.ways ?? 1, size: p.area } : null),
    done(t, me) { t.dress(me, { top: me.lining ?? '#6b6f73' }); me.turned = true }
  },
  newclothes: {
    takes_up: ['description', 'money'], reach: 3.2, price: 60, room: 60, takes: () => 4, hosts: ['shop', 'supermarket', 'laundry'], wants: 'clothes', fits: p => (prof(p).sells === 'clothes' ? { price: 60 } : null),
    needs: (t, me, p) => (me.car ? 'oncar' : t.memory[p.id]?.scaredTill > t.time ? 'scared' : !t.openNow(p) ? 'closed' : me.money < 60 ? 'broke' : t.knownHere(p, me) ? 'scared' : true),
    done(t, me, p) { me.money -= 60; t.dress(me, { top: t.pick(['#7a2f2a', '#2f4a63', '#d8d2c4', '#4f5b3c', '#c29a3b', '#1f2226']), bottom: t.pick(['#2a3140', '#5a4a3a', '#8a8778', '#1c1d20']), hat: t.rnd() < 0.4 ? t.pick(['#222222', '#9a3b2c', '#e0ddd2']) : null }); me.turned = false; me.mask = false }
  },
  respray: {
    takes_up: ['hotcar', 'money'], reach: 6, price: 250, takes: () => 6, hosts: ['parking', 'warehouse', 'fuel', 'hardware'], wants: 'garage', thing: 'place', drive: true, fits: (p, c) => (p.kind === 'garage' && c.road ? { price: 250 } : null),
    needs: (t, me, p) => (!me.car ? 'nocar' : me.money < t.price(250, p) ? 'broke' : t.contact(me) ? 'watched' : true),
    done(t, me, p) { const c = t.car(me.car); me.money -= t.price(250, p); c.color = t.pick(t.set.paints.filter(q => q !== c.color)); c.plate = t.plate(); c.hot = false; c.stolen = false; c.lostAt = null; t.forgetCar(c); t.tell('resprayed', { car: c.id, color: c.color, plate: c.plate }) }
  },
  sell: {
    takes_up: ['loot'], makes: ['money'], reach: 3.2, takes: () => 3, hosts: ['jeweller', 'bar', 'electronics', 'hardware', 'shop'], wants: 'pawn', fits: p => (prof(p).buys ? { when: prof(p).buys === 'night' ? 'night' : 'day' } : null),
    needs: (t, me, p) => (me.car ? 'oncar' : !me.loot.length ? 'nothing' : prof(p).buys === 'night' && t.hour < 20 && t.hour > 4 ? 'closed' : !t.openNow(p) ? 'closed' : t.contact(me) || t.knownHere(p, me) ? 'watched' : true),
    done(t, me, p) { const q = t.wantedBy(me) ? 0.25 : 0.4; let sum = 0; for (const g of me.loot) sum += g.value * (g.from === p.id ? 0 : q); me.loot = []; t.earn(me, round5(sum), 'sell') }
  },
  stash: { takes_up: ['loot'], makes: ['stash'], reach: 3, thing: 'self', takes: () => 1.5, spots: (t, me) => (!me.car && me.loot.length && t.quietAt(me) ? [me] : []), fits: p => (has(p, 'alley', 'yard') ? {} : null), done(t, me) { t.stashes.push({ id: t.name('stash'), x: me.x, z: me.z, loot: me.loot }); me.loot = []; t.tell('stashed', { x: me.x, z: me.z }) } },
  unstash: { takes_up: ['stash'], makes: ['loot'], reach: 2.5, thing: 'stash', takes: () => 1.5, spots: (t, me) => (me.car ? [] : t.stashes), done(t, me, s) { me.loot.push(...s.loot); t.stashes.splice(t.stashes.indexOf(s), 1) } },
  refuel: {
    makes: ['bill'], reach: 7, takes: () => 5, drive: true, fits: (p, c) => (p.kind === 'fuel' ? { pumps: true } : null),
    needs: (t, me, p) => (!me.car ? 'nocar' : t.car(me.car).fuel > 0.95 ? 'full' : t.memory[p.id]?.blastAt > t.time - 600 ? 'closed' : true),
    done(t, me, p) { const c = t.car(me.car), cost = round5((1 - c.fuel) * 90); c.fuel = 1; c.bill = { place: p.id, cost }; t.tell('bill', { place: p.id, cost }) }
  },
  pay: { takes_up: ['bill', 'money'], reach: 8, takes: () => 1.5, drive: true, fits: p => (p.kind === 'fuel' ? {} : null), needs: (t, me, p) => { const c = t.car(me.car ?? me.lastCar); return c?.bill?.place !== p.id ? null : me.money < c.bill.cost ? 'broke' : true }, done(t, me) { const c = t.car(me.car ?? me.lastCar); me.money -= c.bill.cost; c.bill = null; t.tell('paid', {}) } },
  courier: {
    makes: ['parcel'], reach: 3.2, room: 40, takes: () => 1.5, fits: p => (prof(p).sends ? { sends: true } : null), needs: (t, me, p) => (me.car ? 'oncar' : me.parcel ? 'busy' : !t.openNow(p) ? 'closed' : t.knownHere(p, me) ? 'scared' : true),
    done(t, me, p) {
      const far = t.places.filter(q => q.id !== p.id && !kinds[q.kind].flat && !kinds[q.kind].calm && q.kind !== 'police' && Math.hypot(q.x - p.x, q.z - p.z) > 45), gets = far.filter(q => kinds[q.kind].gets), to = t.pick(gets.length ? gets : far)
      if (!to) return
      const d = Math.hypot(to.x - p.x, to.z - p.z)
      me.parcel = { from: p.id, to: to.id, pay: round5(15 + d * 0.35), until: t.time + 25 + d / 1.9 }; t.tell('parcel', { ...me.parcel })
    }
  },
  handover: { takes_up: ['parcel'], makes: ['money'], reach: 3.2, takes: () => 1, needs: (t, me, p) => (me.parcel?.to !== p.id ? null : me.car ? 'oncar' : true), anywhere: true, done(t, me) { const late = t.time > me.parcel.until; t.earn(me, late ? round5(me.parcel.pay * 0.4) : me.parcel.pay, 'courier'); me.parcel = null } },
  heal: { takes_up: ['wounds', 'money'], reach: 3.2, takes: () => 3, fits: p => (prof(p).heals ? { price: 40 } : null), needs: (t, me, p) => (me.health > 95 ? null : me.car ? 'oncar' : !t.openNow(p) ? 'closed' : prof(p).group !== 'aid' && me.money < 40 ? 'broke' : true), done(t, me, p) { if (prof(p).group !== 'aid') me.money -= 40; me.health = 100 } }
}
export { isOpen }
