/** Keeps the streets around the players filled, and lets people go when nobody can see them. */
export function crowd(t: any, dt: any): void;
export function addPerson(t: any, o?: {}): {
    id: any;
    role: string;
    x: number;
    z: number;
    a: number;
    speed: number;
    pace: number;
    nerve: any;
    honest: boolean;
    does: string;
    until: number;
    way: any;
    tall: number;
    long: boolean;
    build: number;
    skin: any;
    top: any;
    bottom: any;
    health: number;
    saw: any;
    call: any;
};
/** What this person knows: what the player wore, whether a mask hid the face, and the car if they watched them get in. */
export function saw(t: any, q: any, me: any, kind: any, level: any): void;
/** Fear, flight, a phone call or nothing at all, depending on who it is and how close they stand. */
export function react(t: any, q: any, me: any): void;
/** Lets everyone near a crime notice it. Seeing takes a moment, longer from far away or from behind. */
export function notice(t: any, me: any, { kind, level, sight, noise, x, z, quiet, all }: {
    kind: any;
    level: any;
    sight: any;
    noise?: number;
    x: any;
    z: any;
    quiet: any;
    all: any;
}): void;
/** Walks along `way`. Returns true at its end. */
export function follow(t: any, q: any, speed: any, dt: any): boolean;
export function stepPeople(t: any, dt: any): void;
export function smoke(t: any, a: any, b: any): any;
