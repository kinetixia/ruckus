/** Adds alleys and yards found in the shape of the town to the list of places. */
export function quietPlaces(grid: any, places: any): any;
/**
 * The plan of a town: which mechanics fit which place. Each entry has `why`, a list of facts with numbers,
 * and `level`: easy, fair or hard, from the time you need to vanish against the time the police need to come.
 */
export function plan(grid: any, places: any, rules?: {}): {
    list: {
        place: any;
        kind: any;
        act: string;
        level: string;
        margin: number;
        pay: number;
        why: any;
    }[];
    none: {
        id: any;
        kind: any;
        why: string;
    }[];
    crowded: number;
    police: {
        station: any;
        gates: any;
    };
};
/**
 * Follows what each mechanic leaves behind (loot, a hot car, a description, a chase) to the mechanics that use it up.
 * Returns the chains and the loose ends, with places nearby that could take the missing part.
 */
export function links(found: any, places: any): {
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
