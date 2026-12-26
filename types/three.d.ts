export function pumpModel(T: any): any;
export class TownView {
    /**
     * @param {any} THREE
     * @param {any} scene
     * @param {any} town
     * @param {{person?:Function,car?:Function,groundAt?:Function,pumps?:boolean,lights?:boolean,own?:Function,renderer?:object,rich?:object}} [options]
     */
    constructor(THREE: any, scene: any, town: any, { person, car, groundAt, pumps, lights, own, renderer, rich }?: {
        person?: Function;
        car?: Function;
        groundAt?: Function;
        pumps?: boolean;
        lights?: boolean;
        own?: Function;
        renderer?: object;
        rich?: object;
    });
    makePerson: Function;
    makeCar: Function;
    rich: any;
    drawn: Map<any, any>;
    time: number;
    root: any;
    crowd: Crowd;
    flames: {
        mesh: any;
        add(x: any, y: any, z: any, vx: any, vy: any, vz: any, life: any, size: any): void;
        step(dt: any, camera: any): void;
    };
    smoke: {
        mesh: any;
        add(x: any, y: any, z: any, vx: any, vy: any, vz: any, life: any, size: any): void;
        step(dt: any, camera: any): void;
    };
    pools: Map<any, any>;
    pool: any;
    disc: any;
    glow: any;
    flash: number;
    water: any;
    beacons: any[];
    posts: Map<any, any>;
    off: any;
    blast(e: any): void;
    flashAt: {
        x: any;
        y: any;
        z: any;
        k: any;
    };
    sync(list: any, make: any, [near, most]: [any, any], plain: any, dt: any, eye: any, seen: any): void;
    update(camera: any, dt: any): void;
    dispose(): void;
}
import { Crowd } from './crowd.js';
