/** Opens a case or adds to the one that is already open for this player. */
export function openCase(t: any, me: any, { kind, level, at, delay }: {
    kind: any;
    level: any;
    at: any;
    delay?: number;
}): any;
export function know(t: any, c: any, look: any): void;
/** How well a description fits: 1 the same clothes, 0 nothing in common. */
export function knownLook(l: any, me: any): 0 | 1 | 0.45 | 0.7 | 0.3;
/** An officer saw it happen. */
export function caught(t: any, me: any, kind: any, level: any): void;
export function ground(t: any): any;
/** The cloud for a map or a debug view: [{ x, z, p }] with p from 0 to 1. */
export function huntMap(t: any, c: any): {
    x: any;
    z: any;
    p: number;
}[];
/** Sends a car into town, from the station or from the edge of the map, out of sight if possible. */
export function sendCar(t: any, role: any, to: any, extra?: {}): {
    id: any;
    role: any;
    car: any;
    case: any;
    does: string;
    crew: any[];
    way: any;
    goal: any;
    planAt: number;
    stuck: number;
    home: {
        x: any;
        z: any;
    };
};
/** Drives a car along its way. True when it has arrived. */
export function drive(t: any, u: any, goal: any, top: any, dt: any): boolean;
export function stepPolice(t: any, dt: any): void;
export function remove(t: any, u: any): void;
