/**
 * start: where the player stands, the town is what can be reached from there. radius or bounds [x0, z0, x1, z1]: how far to look.
 * skip: objects that move, such as the player and cars. kind(mesh) may answer 'road', 'foot', 'wall' or 'skip' for a mesh.
 * roads: [{ line: [[x, z], ...], width }] for a game whose ground is one piece. places: more places, or false for none from the scene.
 */
/**
 * @param {any} THREE
 * @param {any} root
 * @param {{start?:object,radius?:number,bounds?:number[],cell?:number,skip?:any[],kind?:Function,roads?:object[],places?:object[]}} [options]
 */
export function readScene(THREE: any, root: any, { start, radius, bounds, cell, skip, kind, roads, places }?: {
    start?: object;
    radius?: number;
    bounds?: number[];
    cell?: number;
    skip?: any[];
    kind?: Function;
    roads?: object[];
    places?: object[];
}): {
    grid: Grid;
    places: any[];
};
import { Grid } from './grid.js';
