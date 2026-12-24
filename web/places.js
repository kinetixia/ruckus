// What stands where. Reads cobblecat maps, plain lists and raw map categories, and knows what each kind of place is like.

// till, safe: money in the desk and in the back. goods: worth of what can be carried off. nerve: how steady the staff are (0 to 1).
// crowd: people it draws. open: usual hours. cam: has a camera. guard: has a guard. quick: seconds until its alarm is answered.
const shop = { group: 'shop', till: 260, goods: 220, nerve: 0.45, crowd: 1, open: [9, 18] }
export const kinds = {
  shop, supermarket: { ...shop, till: 900, safe: 1800, goods: 260, crowd: 3, open: [7, 22], cam: true }, convenience: { ...shop, till: 420, goods: 160, nerve: 0.6, crowd: 2, open: [6, 23], cam: true },
  clothes: { ...shop, till: 320, goods: 420, sells: 'clothes' }, electronics: { ...shop, till: 480, goods: 1500, cam: true }, jeweller: { ...shop, till: 700, safe: 3500, goods: 4200, nerve: 0.7, cam: true, quick: 8 },
  pharmacy: { ...shop, till: 420, goods: 380, open: [8, 21], heals: true }, bakery: { ...shop, till: 180, goods: 40, open: [6, 17] }, hardware: { ...shop, till: 380, goods: 520 }, hairdresser: { ...shop, till: 160, goods: 60 }, laundry: { ...shop, till: 110, goods: 90 },
  pawn: { ...shop, till: 600, goods: 1200, nerve: 0.8, buys: true, open: [10, 19], cam: true }, bank: { group: 'bank', till: 2400, safe: 24000, nerve: 0.7, crowd: 2, open: [9, 17], cam: true, guard: true, quick: 5 }, exchange: { group: 'bank', till: 2600, nerve: 0.6, crowd: 1, open: [9, 18], cam: true, quick: 8 },
  atm: { group: 'street', crowd: 1, open: [0, 24], cam: true }, fuel: { group: 'fuel', till: 650, goods: 180, nerve: 0.55, crowd: 2, open: [0, 24], cam: true }, garage: { group: 'garage', till: 340, goods: 700, nerve: 0.7, crowd: 0.5, open: [8, 18] },
  bar: { group: 'food', till: 480, goods: 120, nerve: 0.75, crowd: 3, open: [15, 26], loud: true, buys: 'night' }, club: { group: 'food', till: 1400, nerve: 0.8, crowd: 4, open: [20, 28], loud: true, guard: true }, restaurant: { group: 'food', till: 520, nerve: 0.5, crowd: 2, open: [11, 23], sends: true }, cafe: { group: 'food', till: 240, nerve: 0.4, crowd: 2, open: [8, 20], sends: true },
  hotel: { group: 'stay', till: 420, nerve: 0.6, crowd: 1, open: [0, 24], cam: true }, office: { group: 'work', goods: 480, nerve: 0.5, crowd: 1, open: [8, 17], gets: true }, warehouse: { group: 'work', goods: 1600, nerve: 0.6, crowd: 0.3, open: [7, 17], gets: true }, home: { group: 'home', goods: 340, nerve: 0.5, crowd: 0.4, open: [0, 24], gets: true },
  police: { group: 'police', crowd: 0.5, open: [0, 24], cam: true }, fire_station: { group: 'aid', crowd: 0.3, open: [0, 24] }, hospital: { group: 'aid', crowd: 2, open: [0, 24], heals: true, calm: true }, clinic: { group: 'aid', crowd: 1, open: [8, 18], heals: true, calm: true },
  school: { group: 'calm', crowd: 1, open: [8, 16], calm: true }, church: { group: 'calm', crowd: 1, open: [7, 19], calm: true }, culture: { group: 'calm', crowd: 1.5, open: [10, 18], calm: true }, townhall: { group: 'work', crowd: 1, open: [8, 16], cam: true, guard: true },
  parking: { group: 'cars', crowd: 0.6, open: [0, 24], flat: true }, station: { group: 'street', crowd: 4, open: [0, 24], cam: true }, bus_stop: { group: 'street', crowd: 2, open: [5, 24], flat: true }, square: { group: 'street', crowd: 4, open: [0, 24], flat: true }, market: { group: 'street', till: 160, goods: 120, nerve: 0.5, crowd: 5, open: [7, 16], flat: true }, park: { group: 'green', crowd: 2, open: [0, 24], flat: true },
  alley: { group: 'quiet', crowd: 0, open: [0, 24], flat: true }, yard: { group: 'quiet', crowd: 0, open: [0, 24], flat: true }
}

// Map words (Overture, OpenStreetMap, plain English) to a kind. The first match wins, so the narrow ones come first.
const words = [
  ['atm', /\batm\b/], ['fuel', /gas_station|fuel|petrol|filling_station/], ['fire_station', /fire_station|fire_department/], ['bus_stop', /bus_stop|tram_stop|platform/], ['police', /police/],
  ['school', /school|kindergarten|preschool|university|college|place_of_learning|education|child|youth|playground/], ['church', /worship|church|mosque|synagogue|temple|religio|cemetery|monument|memorial/], ['clinic', /clinic|dental|dentist|doctor|health|medical|rehabilit|diagnostic|veterin|senior_living|nursing|social_facility|care_facility/], ['hospital', /hospital|emergency_room/],
  ['pharmacy', /pharmacy|chemist|drug_?store|drugstore/], ['exchange', /currency|bureau_de_change|exchange/], ['pawn', /pawn|second_hand|used_goods|thrift|antique/], ['bank', /bank|credit_union/], ['jeweller', /jewel|watch_store|goldsmith/], ['electronics', /electronic|computer|mobile_phone|telecom|camera|games_store|video_game/],
  ['garage', /car_repair|auto_repair|automotive|vehicle_service|vehicle_parts|car_wash|tyres|tire_|body_shop|mechanic/], ['parking', /parking|car_park/], ['supermarket', /supermarket|grocery|warehouse_club|department_store|shopping_mall|\bmall\b|hypermarket/], ['convenience', /convenience|kiosk|newsagent|tobacco|alcohol|liquor|discount_store|food_and_beverage_store/], ['bakery', /bakery|pastry|confection|butcher|deli\b/],
  ['clothes', /cloth|fashion|apparel|shoe|boutique|tailor/], ['hardware', /hardware|home_and_garden|doityourself|furniture|garden_cent|paint/], ['laundry', /laundry|dry_clean/], ['hairdresser', /hairdress|beauty|barber|wellness|salon|tattoo|massage/], ['club', /night_?club|dance_club|music_venue|casino|gaming_venue|gambling/], ['bar', /\bbar\b|pub\b|brewery|lounge|biergarten/],
  ['cafe', /cafe|coffee|ice_cream|non_alcoholic|tea_room|dessert/], ['restaurant', /restaurant|eatery|fast_food|food_court|food_truck|pizza|diner|catering|food_and_drink/], ['hotel', /hotel|hostel|motel|lodging|guest_house|bed_and_breakfast/], ['culture', /museum|theat|library|cinema|gallery|arts_centre|cultural|historic|stadium|sport|gym|fitness|recreation|swimming|arcade|skating/],
  ['townhall', /town_?hall|government|courthouse|embassy|civic|community_and/], ['station', /train_station|railway_station|bus_station|station\b|airport/], ['market', /market/], ['square', /square|plaza|pedestrian_area/], ['park', /park\b|garden\b|recreation_ground|village_green/], ['warehouse', /warehouse|storage|industrial|manufactur|wholesal|depot|factory|logistic|shipping/],
  ['shop', /shop|store|retail|florist|flower|gift|book|toy|optic|pet_/], ['office', /office|service|attorney|legal|agency|insurance|company|business|organi[sz]ation|coworking|studio|professional/], ['home', /home|house|residential|apartment|condominium|dwelling/]
]
/** The kind of place behind a map category, or null when it means nothing to a game. */
export function kindOf(text) {
  if (!text) return null
  const t = String(text).toLowerCase().trim().replace(/[\s:/.=-]+/g, '_')
  if (Object.hasOwn(kinds, t)) return t
  const spaced = t.replace(/_/g, ' ')
  for (const [k, r] of words) if (r.test(t) || r.test(spaced)) return k
  return null
}

const days = { mo: 0, tu: 1, we: 2, th: 3, fr: 4, sa: 5, su: 6 }
/** Reads opening hours as OpenStreetMap writes them. Returns a list of { days, from, to } or null when it cannot. */
export function readHours(text) {
  if (Array.isArray(text)) return text.length === 2 && text.every(Number.isFinite) ? [{ days: [0, 1, 2, 3, 4, 5, 6], from: text[0], to: text[1] <= text[0] ? text[1] + 24 : text[1] }] : null
  if (typeof text !== 'string' || !text.trim()) return null
  if (/^\s*24\/7\s*$/.test(text)) return [{ days: [0, 1, 2, 3, 4, 5, 6], from: 0, to: 24 }]
  let out = []
  for (const rule of text.toLowerCase().split(';')) {
    const list = [], r = rule.trim()
    if (!r || /^(ph|sh)\b/.test(r)) continue
    const m = r.match(/^((?:(?:mo|tu|we|th|fr|sa|su)(?:\s*-\s*(?:mo|tu|we|th|fr|sa|su))?\s*,?\s*)*)(?:,?\s*ph)?\s*(.*)$/)
    for (const part of m[1].split(',').map(s => s.trim()).filter(Boolean)) { const [a, b = a] = part.split('-').map(s => days[s.trim()]); for (let d = a; ; d = (d + 1) % 7) { list.push(d); if (d === b) break } }
    const on = list.length ? list : [0, 1, 2, 3, 4, 5, 6], times = [...m[2].matchAll(/(\d{1,2}):(\d\d)\s*-\s*(\d{1,2}):(\d\d)/g)]
    if (!times.length && !/off|closed/.test(m[2])) return null
    out = out.map(o => ({ ...o, days: o.days.filter(d => !on.includes(d)) })).filter(o => o.days.length) // a later rule replaces an earlier one
    for (const [, a, b, c, d] of times) { const from = +a + b / 60, to = +c + d / 60; out.push({ days: on, from, to: to <= from ? to + 24 : to }) }
  }
  return out
}
export function isOpen(place, day, hour) {
  const list = place.hours ?? [{ days: [0, 1, 2, 3, 4, 5, 6], from: kinds[place.kind].open[0], to: kinds[place.kind].open[1] }], before = (day + 6) % 7
  return list.some(o => (o.days.includes(day) && hour >= o.from && hour < o.to) || (o.days.includes(before) && hour + 24 < o.to))
}

const num = v => (Number.isFinite(v) ? v : 0)
const spot = p => (Array.isArray(p) ? (p.length > 2 ? { x: +p[0], y: num(+p[1]), z: +p[2] } : { x: +p[0], y: 0, z: +p[1] }) : { x: +p.x, y: num(+p.y), z: +p.z })
const middle = ring => { const n = ring.length; return ring.reduce((s, p) => { const q = spot(p); return { x: s.x + q.x / n, y: 0, z: s.z + q.z / n } }, { x: 0, y: 0, z: 0 }) }
const inside = (ring, x, z) => { let hit = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const a = spot(ring[i]), b = spot(ring[j]); if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) hit = !hit } return hit }

/**
 * Makes a clean list of places from a cobblecat `-places.json`, from { places: [...] } or from a plain list.
 * `rules.places[id]` can change any field. Returns { places, skipped } where skipped says why something was left out.
 */
export function readPlaces(input, rules = {}) {
  const list = Array.isArray(input) ? input : [...(input?.places ?? []), ...(input?.areas ?? []).map((a, i) => ({ id: a.id ?? `${a.kind}-${i + 1}`, ...a, area: a.area, at: a.at ?? (a.ring?.length ? middle(a.ring) : null) }))]
  const places = [], skipped = [], used = new Set(), own = rules.places ?? {}
  for (const [i, raw] of [...list, ...Object.entries(own).filter(([id, o]) => o && (o.at || o.ring) && !list.some(p => String(p.id) === id)).map(([id, o]) => ({ id, source: 'rules', ...o }))].entries()) {
    const p = { ...raw, ...(own[raw.id] ?? {}) }, id = String(p.id ?? `place-${i + 1}`), say = why => skipped.push({ id, category: p.category ?? p.kind ?? null, why })
    if (own[raw.id] === false || p.off === true) { say('rules'); continue }
    const kind = kindOf(own[raw.id]?.kind) ?? kindOf(p.kind) ?? kindOf(p.category)
    if (!kind) { say('unknown'); continue }
    const door = p.entrances?.find(e => e.kind !== 'back') ?? p.entrances?.[0], at = door?.at ?? p.door ?? p.at ?? (p.ring?.length ? middle(p.ring) : null), here = at && spot(at)
    if (!here || !Number.isFinite(here.x) || !Number.isFinite(here.z)) { say('nowhere'); continue }
    if (used.has(id)) { say('twice'); continue }
    used.add(id)
    const f = door?.facing ?? p.facing, dir = Array.isArray(f) ? (f.length > 2 ? [f[0], f[2]] : f) : Number.isFinite(f) ? [-Math.sin(f), -Math.cos(f)] : null, l = dir ? Math.hypot(...dir) : 0, back = p.entrances?.find(e => e.kind === 'back')
    places.push({ id, kind, x: here.x, y: here.y, z: here.z, face: l ? [dir[0] / l, dir[1] / l] : null, back: back ? spot(back.at) : null, building: p.building ?? null, area: num(p.area) || null, hours: readHours(p.hours), known: !!p.hours, times: p.hours ?? null, source: p.source ?? 'given', ring: p.ring ?? null, acts: p.acts ?? null, money: Number.isFinite(p.money) ? p.money : 1, head: num(p.head) })
  }
  return { places, skipped }
}
export { inside, middle, spot }
