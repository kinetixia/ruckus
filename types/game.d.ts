/**
 * player: the Object3D that walks, or a person of kimpact (`play.person(...)`), who is then hidden in cars, carried along and moved by itself. front: '-z' or '+z', the side its face is on (many downloaded characters look along +z).
 * town: the baked file, or left out to read the streets from the scene (`read` holds the options of readScene).
 * kimpact: { ...everything from kimpact/index.js, Look, PersonView } for its cars and people.
 * clothes: { top, bottom, hat } colours of the player. parked: how many cars to park when the map has none.
 * on: { enter(car, object), leave(spot), move(spot) }. `move` is called when the town puts the player somewhere else. A game whose player has a physics body moves that body there.
 */
export function addRuckus(THREE: any, options: any): Ruckus;
export class Ruckus {
    /**
     * @param {object} THREE
     * @param {{scene:object,camera:object,player:object,town?:object,kimpact?:object,lang?:string,[key:string]:any}} options
     */
    constructor(THREE: object, { scene, camera, player, front, town, read, city, physics, kimpact, look, detail, clothes, parked, lang, money, hud, keys, on, groundAt, person, car, rich, renderer, solid, ...rest }: {
        scene: object;
        camera: object;
        player: object;
        town?: object;
        kimpact?: object;
        lang?: string;
        [key: string]: any;
    });
    town: Town;
    ground: any;
    yaw: any;
    me: {
        id: any;
        role: string;
        x: any;
        z: any;
        a: any;
        top: any;
        bottom: any;
        hat: any;
        lining: any;
        mask: boolean;
        turned: boolean;
        money: any;
        loot: any[];
        parcel: any;
        health: number;
        car: any;
        lastCar: any;
        speed: number;
        held: number;
        does: string;
    };
    parked: {
        own: (c: any) => any;
        update({ x, z }: {
            x: any;
            z: any;
        }): void;
        save: () => any[];
        load(gone?: any[]): void;
        dispose(): void;
    };
    kimpact: any;
    jobs: (() => void)[];
    view: TownView;
    ready: Promise<this>;
    car: any;
    hud: Hud;
    /** What the player can do right now, best first, at most `most`. Draw your own prompts from it if you pass hud: false. */
    offers(most?: number): any[];
    /** Does the first offer, or the one you give. While something is going on it stops that instead. */
    act(offer?: any): boolean;
    /** Steering of the car the player sits in: throttle, brake, handbrake 0 to 1, steer -1 (left) to 1. Cars of your own you steer yourself. */
    drive(input: any): void;
    /** Makes a car of your own game real for the town: it can be stolen, seen, reported and burnt. You keep drawing and moving it. */
    addCar(object: any, { model, color, front, ...rest }?: {
        model?: string;
        color?: string;
        front?: string;
    }): {
        id: any;
        role: any;
        model: any;
        color: any;
        plate: any;
        x: any;
        z: any;
        a: any;
        v: number;
        locked: any;
        guarded: any;
        fuel: any;
        driver: any;
        hot: boolean;
        stolen: boolean;
        health: number;
        heat: number;
        wreck: boolean;
    };
    removeCar(c: any): void;
    /** Keeps a walking player out of the cars and people of the town. Changes and returns the point. */
    pushOut(p: any, r?: number): any;
    /** Call once per frame after your own movement and physics, before you render. */
    update(dt: any): void;
    speed: any;
    rides: any;
    save(): any;
    /** Goes on from a saved game. The player is put where they stood. */
    load(data: any): void;
    dispose(): void;
    gone: boolean;
    #private;
}
import { Town } from './town.js';
import { TownView } from './three.js';
import { Hud } from './hud.js';
