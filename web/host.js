// A small door into the town for engines that are not JavaScript. Numbers, texts and plain lists only.
import { Town } from './town.js'
import { say } from './words.js'

const does = (q) => (q.role === 'officer' ? 'officer' : q.does)
export class Host {
  constructor(town, options = '{}') {
    const o = JSON.parse(options),
      file = JSON.parse(town)
    this.lang = o.lang ?? 'en'
    this.heard = []
    this.town = new Town({ ...file, ...o, study: o.rules ? null : file.study, rules: { ...file.rules, ...o.rules } })
    this.town.on('*', (e) => {
      const { name, time, ...rest } = e
      this.heard.push({ name, time, x: e.x ?? 0, z: e.z ?? 0, data: JSON.stringify(rest) })
    })
    if (o.cars) this.town.parkCars(o.cars)
  }
  addPlayer(x, z) {
    return this.town.addPlayer({ x, z }).id
  }
  addCar(x, z, a, model, color) {
    return this.town.addCar({ x, z, a, model, color }).id
  }
  move(id, x, z, a) {
    const o = this.town.who(id),
      c = this.town.car(o?.car) ?? this.town.car(id) ?? o
    if (c) {
      c.x = x
      c.z = z
      c.a = a
    }
  }
  step(dt) {
    this.town.step(dt)
  }
  people() {
    const t = this.town
    return t.people.map((q) => {
      const s = t.shown(q)
      return {
        id: q.id,
        does: does(q),
        x: s.x,
        y: s.y,
        z: s.z,
        a: s.a,
        speed: q.speed,
        top: q.top,
        bottom: q.bottom,
        tall: q.tall ?? 1.75,
      }
    })
  }
  cars() {
    const t = this.town
    return t.cars.map((c) => {
      const s = t.shown(c)
      return {
        id: c.id,
        does: c.wreck ? 'wreck' : c.siren > t.time ? 'alarm' : c.role,
        x: s.x,
        y: s.y,
        z: s.z,
        a: s.a,
        speed: c.v,
        top: c.color,
        bottom: c.model,
        tall: 1.5,
      }
    })
  }
  fires() {
    return this.town.fires.map((f) => ({
      id: f.id,
      does: 'fire',
      x: f.x,
      y: this.town.grid.height(f.x, f.z),
      z: f.z,
      a: 0,
      speed: f.size,
      top: '',
      bottom: '',
      tall: f.size,
    }))
  }
  offers(id) {
    const t = this.town,
      me = t.who(id)
    return me
      ? t.offers(me).map((o) => ({
          id: o.id,
          text: say(this.lang, 'acts', o.act) + (o.ready ? '' : ` (${say(this.lang, 'why', o.why)})`),
          ready: o.ready,
          x: o.x,
          z: o.z,
        }))
      : []
  }
  begin(id, offer) {
    const me = this.town.who(id)
    return !!me && this.town.begin(me, offer)
  }
  stop(id) {
    const me = this.town.who(id)
    if (me) this.town.stop(me)
  }
  status(id) {
    const t = this.town,
      me = t.who(id),
      r = t.doing(me),
      c = t.wantedBy(me)
    return {
      x: me.x,
      z: me.z,
      money: me.money,
      health: me.health,
      heat: t.heat(me),
      search: c?.state ?? '',
      car: me.car ?? '',
      doing: r?.act ?? '',
      part: r ? r.at / r.takes : 0,
      hour: t.hour,
    }
  }
  crime(id, kind, level, sight, noise) {
    const me = this.town.who(id)
    if (me) this.town.crime(me, { kind, level, sight, noise })
  }
  impact(x, z, force, by) {
    this.town.impact(x, z, force, by || null)
  }
  events() {
    const e = this.heard
    this.heard = []
    return e
  }
  save() {
    return JSON.stringify(this.town.save())
  }
  load(text) {
    this.town.load(JSON.parse(text))
    this.heard.length = 0
  }
}
