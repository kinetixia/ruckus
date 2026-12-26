export class Host {
    constructor(town: any, options?: string);
    lang: any;
    heard: any[];
    town: Town;
    addPlayer(x: any, z: any): any;
    addCar(x: any, z: any, a: any, model: any, color: any): any;
    move(id: any, x: any, z: any, a: any): void;
    step(dt: any): void;
    people(): {
        id: any;
        does: any;
        x: any;
        y: any;
        z: any;
        a: any;
        speed: any;
        top: any;
        bottom: any;
        tall: any;
    }[];
    cars(): {
        id: any;
        does: any;
        x: any;
        y: any;
        z: any;
        a: any;
        speed: any;
        top: any;
        bottom: any;
        tall: number;
    }[];
    fires(): {
        id: any;
        does: string;
        x: any;
        y: any;
        z: any;
        a: number;
        speed: any;
        top: string;
        bottom: string;
        tall: any;
    }[];
    offers(id: any): {
        id: any;
        text: string;
        ready: any;
        x: any;
        z: any;
    }[];
    begin(id: any, offer: any): boolean;
    stop(id: any): void;
    status(id: any): {
        x: any;
        z: any;
        money: any;
        health: any;
        heat: any;
        search: any;
        car: any;
        doing: any;
        part: number;
        hour: number;
    };
    crime(id: any, kind: any, level: any, sight: any, noise: any): void;
    impact(x: any, z: any, force: any, by: any): void;
    events(): any[];
    save(): string;
    load(text: any): void;
}
import { Town } from './town.js';
