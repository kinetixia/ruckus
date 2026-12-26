export class Town {
    /** @param {{grid?:object,places?:object[]|object,rules?:object,seed?:number,hour?:number,day?:number,set?:object,like?:Town,study?:object}} [options] */
    constructor({ grid, places, rules, seed, hour, day, set, like, study }?: {
        grid?: object;
        places?: object[] | object;
        rules?: object;
        seed?: number;
        hour?: number;
        day?: number;
        set?: object;
        like?: Town;
        study?: object;
    });
    grid: Grid;
    rules: any;
    set: any;
    off: Set<any>;
    ears: Map<any, any>;
    seed: number;
    time: number;
    rest: number;
    hour: number;
    day: number;
    last: number;
    players: any[];
    people: any[];
    cars: any[];
    units: any[];
    cases: any[];
    fires: any[];
    spills: any[];
    pumps: any[];
    stashes: any[];
    memory: {};
    running: any[];
    plans: any[];
    patrolAt: number;
    crowdAt: number;
    fireCall: any;
    study(places: any): void;
    places: any;
    skipped: any[];
    plan: any;
    gates: any;
    /** Works out while the game loads what would otherwise make the first chase stutter. */
    warm(): void;
    around({ x, z }: {
        x: any;
        z: any;
    }, r: any): any[];
    index(): void;
    squares: Map<any, any>;
    byId: Map<any, any>;
    fits: Map<any, any>;
    quiet: Set<any>;
    stations: any;
    /** The whole town as plain data for a file. `new Town(file)` and all commands read it. */
    file(name?: string): {
        format: string;
        version: number;
        name: string;
        grid: {
            x0: any;
            z0: any;
            cell: any;
            w: any;
            h: any;
            kind: string;
        };
        places: any;
        rules: any;
        study: {
            places: any;
            plan: any;
            gates: any;
        };
    };
    /** What `study` found out, for a file, so that a game does not work it out again at every start. */
    notes(): {
        places: any;
        plan: any;
        gates: any;
    };
    known(s: any): void;
    on(name: any, fn: any): () => any;
    tell(name: any, data?: {}): void;
    rnd(): number;
    pick(list: any): any;
    name(kind: any): string;
    plate(): string;
    addPlayer(o?: {}): {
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
    addCar(o?: {}): {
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
    addPumps(p: any, spots: any): void;
    besideRoad(p: any): {
        x: any;
        z: any;
    };
    /** Fills car parks and kerbs with parked cars. Give your own cars with addCar instead if the map has them. */
    parkCars(count?: number): void;
    /** The direction in which a road runs at a point. */
    along(x: any, z: any): number;
    stands(c: any, by: any): void;
    car(id: any): any;
    who(id: any): any;
    recall(id: any): any;
    openNow(p: any): any;
    quietAt(o: any): boolean;
    price(v: any, p: any): any;
    behind(me: any, q: any): boolean;
    contact(me: any): boolean;
    wantedBy(me: any): any;
    /** 0 to 5, what most games show as stars. It falls to 0 once nobody looks for the player any more. */
    heat(me: any): any;
    knownHere(p: any, me: any): boolean;
    earn(me: any, sum: any, from: any): void;
    loot(me: any, what: any, value: any, from: any): void;
    dress(me: any, look: any): void;
    enter(me: any, c: any): void;
    leave(me: any): void;
    forgetCar(c: any): void;
    heard(at: any, radius: any, by: any): void;
    alarm(p: any, me: any, how: any): void;
    robbed(p: any, me: any, run: any): void;
    later(after: any, what: any, data: any): void;
    /** Tell the town about a crime your own game made up: town.crime(me, { kind: 'shooting', level: 4, sight: 60, noise: 90 }). */
    /**
     * @param {any} me
     * @param {{kind?:string,level?:number,sight?:number,noise?:number,x?:number,z?:number}} [options]
     */
    crime(me: any, { kind, level, sight, noise, x, z }?: {
        kind?: string;
        level?: number;
        sight?: number;
        noise?: number;
        x?: number;
        z?: number;
    }): void;
    /** Tell the town about a hard hit, for example from a crash in kimpact. `force` in kilonewtons. */
    impact(x: any, z: any, force: any, by: any): void;
    ignite(x: any, z: any): void;
    hurt(who: any, amount: any, why: any): void;
    saw(q: any, me: any, kind: any, level: any): void;
    react(q: any, me: any): void;
    lost(me: any, where: any): void;
    /** Lets hours go by at once. */
    pass(hours: any): void;
    /**
     * What the player can do here and now, nearest first. `ready` is false when something is missing, then `why` holds the code
     * (texts for all codes are in words.js). Draw the first few as prompts and call begin with the one that was chosen.
     */
    offers(me: any): any[];
    doing(me: any): any;
    begin(me: any, offer: any): boolean;
    target(o: any): any;
    stop(me: any): void;
    stepActs(dt: any): void;
    /** Moves the town on. Call it every frame with the frame time in seconds. It works in fixed steps, so the frame rate changes nothing. */
    step(dt: any): void;
    tick(dt: any): void;
    witness(person: any, event: any, delay?: number): boolean;
    happen({ what, data }: {
        what: any;
        data: any;
    }): void;
    /** Whoever stands in front of a moving car goes down. The event `struck` tells your game to throw a body. */
    runOver(me: any, c: any): void;
    unpaid(me: any, c: any): void;
    owners(): void;
    /** Position between two steps, for smooth drawing: people and cars move ten times a second. */
    shown(o: any): {
        x: any;
        z: any;
        a: any;
        y: any;
    };
    links(): {
        chains: {
            thing: any;
            from: any;
            to: any;
        }[];
        loose: {
            thing: any;
            from: any;
            idea: any[];
        }[];
    };
    isIn(p: any, o: any): boolean;
    /** Everything needed to go on later, as plain data. The map and the rules are not in it. */
    save(): any;
    load(o: any): this;
}
import { Grid } from './grid.js';
