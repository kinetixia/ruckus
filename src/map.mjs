// Draws the plan as a picture: walls, streets, quiet corners and what can happen at each door.
import { kinds } from '../web/places.js'
import { say } from '../web/words.js'

const tint = { shop: '#ffb000', bank: '#e23b2e', food: '#ff7a3d', fuel: '#d6246e', garage: '#2f8f83', cars: '#3b6fd1', police: '#1b3a8a', aid: '#3f9e4d', quiet: '#6b5b95', calm: '#9a9488', home: '#a58f6f', work: '#8a7f6d', street: '#c98a2b', green: '#5f9a55', stay: '#b0703c' }
const esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`)
export function mapSvg(town, { lang = 'en', title = '' } = {}) {
  const g = town.grid, W = g.w * g.cell, H = g.h * g.cell, runs = { 1: [], 2: [] }, by = new Map()
  for (let j = 0; j < g.h; j++) for (let i = 0; i < g.w;) { const k = g.kind[j * g.w + i]; let e = i; while (e < g.w && g.kind[j * g.w + e] === k) e++; if (k) runs[k].push(`M${i} ${j}h${e - i}v1h${i - e}z`); i = e }
  for (const f of town.plan.list) by.set(f.place, [...(by.get(f.place) ?? []), f])
  const px = p => ((p.x - g.x0) / W) * g.w, pz = p => ((p.z - g.z0) / H) * g.h, r = Math.max(1.6, g.w / 130)
  const quiet = town.places.filter(p => p.squares).map(p => `<path d="${p.squares.map(n => `M${n % g.w} ${Math.floor(n / g.w)}h1v1h-1z`).join('')}" fill="${p.ways > 1 ? '#8d79c4' : '#54477a'}"><title>${esc(say(lang, 'kinds', p.kind))}, ${p.ways}</title></path>`).join('')
  const dots = town.places.filter(p => !p.squares).map(p => `<circle cx="${px(p).toFixed(1)}" cy="${pz(p).toFixed(1)}" r="${(by.has(p.id) ? r : r * 0.55).toFixed(1)}" fill="${tint[kinds[p.kind].group] ?? '#888'}" stroke="#1d1a17" stroke-width="${(r / 5).toFixed(2)}"><title>${esc(say(lang, 'kinds', p.kind))}: ${esc((by.get(p.id) ?? []).map(f => say(lang, 'acts', f.act)).join(', ') || '-')}</title></circle>`).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${g.w} ${g.h}" role="img" aria-label="${esc(title)}"><rect width="${g.w}" height="${g.h}" fill="#2a2622"/><path d="${runs[1].join('')}" fill="#d9cfbf"/><path d="${runs[2].join('')}" fill="#8b857c"/>${quiet}${dots}</svg>\n`
}
