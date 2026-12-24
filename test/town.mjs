// A small made-up town for the tests: blocks of 50 m, streets of 8 m, a yard behind a passage in every block.
import { Grid } from '../web/index.js'
export const at = (x, z) => {
  const a = ((x % 50) + 50) % 50, b = ((z % 50) + 50) % 50
  if (a < 8 || b < 8) return 'road'
  if (a < 11 || a >= 47 || b < 11 || b >= 47) return 'foot'
  if ((Math.abs(a - 29) < 1.5 && b < 36) || (a > 24 && a < 36 && b > 26 && b < 36)) return 'foot'
  return 'wall'
}
export const bounds = [-150, -150, 150, 150]
export const grid = Grid.from({ bounds, at })
export const places = [
  { id: 'market', kind: 'supermarket', at: [15, 0, 10.5], facing: [0, -1] }, { id: 'corner', kind: 'convenience', at: [-35, 0, 10.5] }, { id: 'bank', kind: 'bank', at: [60, 0, 10.5] },
  { id: 'coats', kind: 'clothes', at: [-20, 0, -39.5] }, { id: 'pumps', kind: 'fuel', at: [60, 0, -39.5] }, { id: 'workshop', kind: 'garage', at: [10.5, 0, 60] }, { id: 'used', kind: 'pawn', at: [-39.5, 0, 20] },
  { id: 'kitchen', kind: 'restaurant', at: [20, 0, -39.5] }, { id: 'lawyers', category: 'attorney_or_law_firm', at: [70, 0, 60.5] }, { id: 'primary', category: 'elementary_school', at: [-85, 0, 10.5] }, { id: 'peak', category: 'mountain', at: [0, 0, 0] }
]
export default { name: 'Test town', grid, places }
