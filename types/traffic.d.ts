export class Traffic {
    constructor(roads: any, { spacing, max }?: {
        spacing?: number;
        max?: number;
    });
    time: number;
    lanes: {
        parts: {
            x: any;
            y: any;
            z: any;
            at: number;
            dx: number;
            dy: number;
            dz: number;
        }[];
        length: number;
        limit: number;
        offset: number;
        stops: any[];
        lights: any[];
    }[];
    cars: {
        lane: number;
        at: number;
        speed: number;
        waiting: number;
        stop: number;
        type: any;
    }[];
    step(dt: any, walkers?: any[]): void;
    save(): {
        time: number;
        cars: {
            lane: number;
            at: number;
            speed: number;
            waiting: number;
            stop: number;
            type: any;
        }[];
    };
    load(data: any): void;
}
