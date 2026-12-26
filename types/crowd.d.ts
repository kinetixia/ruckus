export class Crowd {
    constructor(T: any, root: any, { people, cars }?: {
        people?: number;
        cars?: number;
    });
    T: any;
    root: any;
    sets: any[];
    phase: Map<any, any>;
    time: number;
    torso: {
        m: any;
        most: any;
        n: number;
    };
    hips: {
        m: any;
        most: any;
        n: number;
    };
    leg: {
        m: any;
        most: any;
        n: number;
    };
    arm: {
        m: any;
        most: any;
        n: number;
    };
    head: {
        m: any;
        most: any;
        n: number;
    };
    hair: {
        m: any;
        most: any;
        n: number;
    };
    cars: Map<string, {
        paint: {
            m: any;
            most: any;
            n: number;
        };
        dark: {
            m: any;
            most: any;
            n: number;
        };
    }>;
    lamp: {
        m: any;
        most: any;
        n: number;
    };
    A: any;
    B: any;
    C: any;
    E: any;
    Q: any;
    P: any;
    S: any;
    begin(dt: any): void;
    dt: any;
    person(q: any, s: any): void;
    car(c: any, s: any): void;
    end(): void;
    dispose(): void;
    #private;
}
