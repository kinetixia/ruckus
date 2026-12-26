// Contracts are authored as ordered stops. A repeated action cannot pay twice.
export const jobs = {
  courier: ['Odbierz paczkę', 'Doręcz przesyłkę'],
  taxi: ['Zabierz pasażera', 'Dowieź pasażera'],
  tow: ['Odbierz zgłoszenie', 'Odstaw auto do warsztatu'],
  bus: ['Początek kursu', 'Przystanek', 'Pętla'],
  wash: ['Odbierz klucze', 'Umyj auto', 'Oddaj klucze'],
  market: ['Odbierz towar', 'Rozstaw stoisko'],
  pitch: ['Odbierz sprzęt', 'Dostarcz piłki'],
  garden: ['Odbierz sadzonki', 'Posadź drzewa'],
}
export class Shift {
  constructor(town) {
    this.town = town
    this.done = 0
    this.active = null
  }
  begin(kind, from, stops) {
    if (this.active || !Object.hasOwn(jobs, kind) || jobs[kind].length !== stops.length) return false
    const points = []
    for (const target of stops) {
      const p = this.town.places.find((p) => p.id === target && !p.squares)
      if (!p || !this.town.grid.path(from, p, 'walk', 30000)?.length) return false
      points.push({ id: p.id, x: p.x, z: p.z })
      from = p
    }
    this.active = { kind, points, index: 0 }
    return true
  }
  target() {
    const a = this.active
    if (!a) return null
    return { ...a.points[a.index], label: jobs[a.kind][a.index] }
  }
  act(player) {
    const t = this.target()
    if (!t || Math.hypot(player.x - t.x, player.z - t.z) > 3 || !this.town.grid.sight(player.x, player.z, t.x, t.z))
      return false
    const a = this.active
    if (++a.index === a.points.length) {
      this.active = null
      this.done++
      this.town.earn(player, 15 + 5 * a.points.length, a.kind)
      this.town.tell('delivery', { who: player.id, kind: a.kind, place: t.id })
    }
    return true
  }
  save() {
    return structuredClone({ active: this.active, done: this.done })
  }
  load(data) {
    this.active = structuredClone(data.active)
    this.done = data.done
  }
}
