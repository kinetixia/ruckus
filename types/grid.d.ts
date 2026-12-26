/** Houses are often only walls. What lies between them and cannot be reached is the inside, and counts as wall too. */
export function fillInside(kind: any, w: any, h: any): void;
export const WALL: 0;
export const FOOT: 1;
export const ROAD: 2;
export class Grid {
    /** `at(x, z)` answers what is there: 'wall', 'foot', 'road', or { kind, y } with the height. */
    static from({ bounds: [x0, z0, x1, z1], cell, at }: {
        bounds: [any, any, any, any];
        cell?: number;
        at: any;
    }): Grid;
    /** From the collision boxes of a cobblecat map: { name, tag, surface, box, position, rotation }. */
    static fromSolids(solids: any, { cell }?: {
        cell?: number;
    }): Grid;
    static load(o: any): Grid;
    constructor({ x0, z0, cell, w, h, kind, y }: {
        x0: any;
        z0: any;
        cell: any;
        w: any;
        h: any;
        kind: any;
        y?: any;
    });
    room: Uint8Array<ArrayBuffer>;
    busy: Uint8Array<ArrayBuffer>;
    cost: Float64Array<ArrayBuffer>;
    from: Int32Array<ArrayBuffer>;
    mark: Int32Array<ArrayBuffer>;
    round: number;
    heap: Heap;
    tolls: {};
    measureRoom(): Uint8Array<ArrayBuffer>;
    index(x: any, z: any): number;
    x(n: any): any;
    z(n: any): any;
    height(x: any, z: any): any;
    free(x: any, z: any): boolean;
    toll(n: any, mode: any): any;
    measureTolls(mode: any): Float32Array<any>;
    /** One bit for each of the eight neighbours that can be stepped to: no wall, no cut corner, no ledge. */
    get doors(): Uint8Array<ArrayBuffer>;
    open: Uint8Array<ArrayBuffer>;
    /** Squares joined by a way carry the same number. */
    zones(mode: any): any;
    zoned: any;
    pass(n: any, key: any): boolean;
    /** The nearest usable square within `far` metres, or -1. With `from`, only squares one can reach from there. */
    nearest(x: any, z: any, mode?: string, far?: number, from?: number): number;
    /** A way from a to b as points { x, z }, or null. */
    path(a: any, b: any, mode?: string, most?: number): {
        x: any;
        z: any;
    }[];
    smooth(line: any, mode: any): {
        x: any;
        z: any;
    }[];
    straight(a: any, b: any, mode: any): boolean;
    /** Metres of way from the nearest of `starts` (squares) to every square, up to `far`. Infinity where nobody gets. */
    spread(starts: any, mode?: string, far?: number): Float32Array<ArrayBuffer>;
    /** Is there a free line of sight? Walls block it. */
    sight(ax: any, az: any, bx: any, bz: any): boolean;
    /** Metres to the first wall in a direction, and whether a road lies on the way. */
    look(x: any, z: any, dx: any, dz: any, far: any): {
        d: any;
        road: boolean;
    };
    /**
     * Finds alleys and yards from the shape of the town alone: places few streets can see.
     * Each has the squares it covers, the number of ways out and `trap`, true when there is just one.
     */
    corners({ least, most }?: {
        least?: number;
        most?: number;
    }): {
        x: any;
        z: any;
        size: number;
        ways: number;
        trap: boolean;
        squares: number[];
    }[];
    /** Road squares where the map ends, the ways into town. */
    gates(): any[];
    /** Short text for a file. `Grid.load` reads it. */
    save(): {
        x0: any;
        z0: any;
        cell: any;
        w: any;
        h: any;
        kind: string;
    };
}
declare class Heap {
    constructor(n?: number);
    k: Float64Array<ArrayBuffer>;
    v: Int32Array<ArrayBuffer>;
    size: number;
    clear(): this;
    push(key: any, value: any): void;
    pop(): number;
}
export {};
