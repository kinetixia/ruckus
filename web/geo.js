const TAU = Math.PI * 2
export const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
export const angleTo = (a, b) => Math.atan2(a.x - b.x, a.z - b.z)
/** Turns angle `a` towards `to` by at most `most`. */
export const turnTo = (a, to, most) => { const d = ((((to - a + Math.PI) % TAU) + TAU) % TAU) - Math.PI; return a + Math.max(-most, Math.min(most, d)) }
