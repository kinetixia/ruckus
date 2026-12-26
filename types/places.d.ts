/** The kind of place behind a map category, or null when it means nothing to a game. */
export function kindOf(text: any): string | RegExp;
/** Reads opening hours as OpenStreetMap writes them. Returns a list of { days, from, to } or null when it cannot. */
export function readHours(text: any): any[];
export function isOpen(place: any, day: any, hour: any): any;
/**
 * Makes a clean list of places from a cobblecat `-places.json`, from { places: [...] } or from a plain list.
 * `rules.places[id]` can change any field. Returns { places, skipped } where skipped says why something was left out.
 */
export function readPlaces(input: any, rules?: {}): {
    places: {
        id: string;
        kind: string | RegExp;
        x: number;
        y: any;
        z: number;
        face: number[];
        back: {
            x: number;
            y: any;
            z: number;
        };
        building: any;
        area: any;
        hours: any[];
        known: boolean;
        times: any;
        source: any;
        ring: any;
        acts: any;
        money: any;
        head: any;
    }[];
    skipped: any[];
};
export namespace kinds {
    export { shop };
    export namespace supermarket {
        let till: number;
        let safe: number;
        let goods: number;
        let crowd: number;
        let open: number[];
        let cam: boolean;
        let group: string;
        let nerve: number;
    }
    export namespace convenience {
        let till_1: number;
        export { till_1 as till };
        let goods_1: number;
        export { goods_1 as goods };
        let nerve_1: number;
        export { nerve_1 as nerve };
        let crowd_1: number;
        export { crowd_1 as crowd };
        let open_1: number[];
        export { open_1 as open };
        let cam_1: boolean;
        export { cam_1 as cam };
    }
    export namespace clothes {
        let till_2: number;
        export { till_2 as till };
        let goods_2: number;
        export { goods_2 as goods };
        export let sells: string;
        let crowd_2: number;
        export { crowd_2 as crowd };
        let open_2: number[];
        export { open_2 as open };
    }
    export namespace electronics {
        let till_3: number;
        export { till_3 as till };
        let goods_3: number;
        export { goods_3 as goods };
        let cam_2: boolean;
        export { cam_2 as cam };
    }
    export namespace jeweller {
        let till_4: number;
        export { till_4 as till };
        let safe_1: number;
        export { safe_1 as safe };
        let goods_4: number;
        export { goods_4 as goods };
        let nerve_2: number;
        export { nerve_2 as nerve };
        let cam_3: boolean;
        export { cam_3 as cam };
        export let quick: number;
    }
    export namespace pharmacy {
        let till_5: number;
        export { till_5 as till };
        let goods_5: number;
        export { goods_5 as goods };
        let open_3: number[];
        export { open_3 as open };
        export let heals: boolean;
    }
    export namespace bakery {
        let till_6: number;
        export { till_6 as till };
        let goods_6: number;
        export { goods_6 as goods };
        let open_4: number[];
        export { open_4 as open };
    }
    export namespace hardware {
        let till_7: number;
        export { till_7 as till };
        let goods_7: number;
        export { goods_7 as goods };
    }
    export namespace hairdresser {
        let till_8: number;
        export { till_8 as till };
        let goods_8: number;
        export { goods_8 as goods };
    }
    export namespace laundry {
        let till_9: number;
        export { till_9 as till };
        let goods_9: number;
        export { goods_9 as goods };
    }
    export namespace pawn {
        let till_10: number;
        export { till_10 as till };
        let goods_10: number;
        export { goods_10 as goods };
        let nerve_3: number;
        export { nerve_3 as nerve };
        export let buys: boolean;
        let open_5: number[];
        export { open_5 as open };
        let cam_4: boolean;
        export { cam_4 as cam };
    }
    export namespace bank {
        let group_1: string;
        export { group_1 as group };
        let till_11: number;
        export { till_11 as till };
        let safe_2: number;
        export { safe_2 as safe };
        let nerve_4: number;
        export { nerve_4 as nerve };
        let crowd_3: number;
        export { crowd_3 as crowd };
        let open_6: number[];
        export { open_6 as open };
        let cam_5: boolean;
        export { cam_5 as cam };
        export let guard: boolean;
        let quick_1: number;
        export { quick_1 as quick };
    }
    export namespace exchange {
        let group_2: string;
        export { group_2 as group };
        let till_12: number;
        export { till_12 as till };
        let nerve_5: number;
        export { nerve_5 as nerve };
        let crowd_4: number;
        export { crowd_4 as crowd };
        let open_7: number[];
        export { open_7 as open };
        let cam_6: boolean;
        export { cam_6 as cam };
        let quick_2: number;
        export { quick_2 as quick };
    }
    export namespace atm {
        let group_3: string;
        export { group_3 as group };
        let crowd_5: number;
        export { crowd_5 as crowd };
        let open_8: number[];
        export { open_8 as open };
        let cam_7: boolean;
        export { cam_7 as cam };
    }
    export namespace fuel {
        let group_4: string;
        export { group_4 as group };
        let till_13: number;
        export { till_13 as till };
        let goods_11: number;
        export { goods_11 as goods };
        let nerve_6: number;
        export { nerve_6 as nerve };
        let crowd_6: number;
        export { crowd_6 as crowd };
        let open_9: number[];
        export { open_9 as open };
        let cam_8: boolean;
        export { cam_8 as cam };
    }
    export namespace garage {
        let group_5: string;
        export { group_5 as group };
        let till_14: number;
        export { till_14 as till };
        let goods_12: number;
        export { goods_12 as goods };
        let nerve_7: number;
        export { nerve_7 as nerve };
        let crowd_7: number;
        export { crowd_7 as crowd };
        let open_10: number[];
        export { open_10 as open };
    }
    export namespace bar {
        let group_6: string;
        export { group_6 as group };
        let till_15: number;
        export { till_15 as till };
        let goods_13: number;
        export { goods_13 as goods };
        let nerve_8: number;
        export { nerve_8 as nerve };
        let crowd_8: number;
        export { crowd_8 as crowd };
        let open_11: number[];
        export { open_11 as open };
        export let loud: boolean;
        let buys_1: string;
        export { buys_1 as buys };
    }
    export namespace club {
        let group_7: string;
        export { group_7 as group };
        let till_16: number;
        export { till_16 as till };
        let nerve_9: number;
        export { nerve_9 as nerve };
        let crowd_9: number;
        export { crowd_9 as crowd };
        let open_12: number[];
        export { open_12 as open };
        let loud_1: boolean;
        export { loud_1 as loud };
        let guard_1: boolean;
        export { guard_1 as guard };
    }
    export namespace restaurant {
        let group_8: string;
        export { group_8 as group };
        let till_17: number;
        export { till_17 as till };
        let nerve_10: number;
        export { nerve_10 as nerve };
        let crowd_10: number;
        export { crowd_10 as crowd };
        let open_13: number[];
        export { open_13 as open };
        export let sends: boolean;
    }
    export namespace cafe {
        let group_9: string;
        export { group_9 as group };
        let till_18: number;
        export { till_18 as till };
        let nerve_11: number;
        export { nerve_11 as nerve };
        let crowd_11: number;
        export { crowd_11 as crowd };
        let open_14: number[];
        export { open_14 as open };
        let sends_1: boolean;
        export { sends_1 as sends };
    }
    export namespace hotel {
        let group_10: string;
        export { group_10 as group };
        let till_19: number;
        export { till_19 as till };
        let nerve_12: number;
        export { nerve_12 as nerve };
        let crowd_12: number;
        export { crowd_12 as crowd };
        let open_15: number[];
        export { open_15 as open };
        let cam_9: boolean;
        export { cam_9 as cam };
    }
    export namespace office {
        let group_11: string;
        export { group_11 as group };
        let goods_14: number;
        export { goods_14 as goods };
        let nerve_13: number;
        export { nerve_13 as nerve };
        let crowd_13: number;
        export { crowd_13 as crowd };
        let open_16: number[];
        export { open_16 as open };
        export let gets: boolean;
    }
    export namespace warehouse {
        let group_12: string;
        export { group_12 as group };
        let goods_15: number;
        export { goods_15 as goods };
        let nerve_14: number;
        export { nerve_14 as nerve };
        let crowd_14: number;
        export { crowd_14 as crowd };
        let open_17: number[];
        export { open_17 as open };
        let gets_1: boolean;
        export { gets_1 as gets };
    }
    export namespace home {
        let group_13: string;
        export { group_13 as group };
        let goods_16: number;
        export { goods_16 as goods };
        let nerve_15: number;
        export { nerve_15 as nerve };
        let crowd_15: number;
        export { crowd_15 as crowd };
        let open_18: number[];
        export { open_18 as open };
        let gets_2: boolean;
        export { gets_2 as gets };
    }
    export namespace police {
        let group_14: string;
        export { group_14 as group };
        let crowd_16: number;
        export { crowd_16 as crowd };
        let open_19: number[];
        export { open_19 as open };
        let cam_10: boolean;
        export { cam_10 as cam };
    }
    export namespace fire_station {
        let group_15: string;
        export { group_15 as group };
        let crowd_17: number;
        export { crowd_17 as crowd };
        let open_20: number[];
        export { open_20 as open };
    }
    export namespace hospital {
        let group_16: string;
        export { group_16 as group };
        let crowd_18: number;
        export { crowd_18 as crowd };
        let open_21: number[];
        export { open_21 as open };
        let heals_1: boolean;
        export { heals_1 as heals };
        export let calm: boolean;
    }
    export namespace clinic {
        let group_17: string;
        export { group_17 as group };
        let crowd_19: number;
        export { crowd_19 as crowd };
        let open_22: number[];
        export { open_22 as open };
        let heals_2: boolean;
        export { heals_2 as heals };
        let calm_1: boolean;
        export { calm_1 as calm };
    }
    export namespace school {
        let group_18: string;
        export { group_18 as group };
        let crowd_20: number;
        export { crowd_20 as crowd };
        let open_23: number[];
        export { open_23 as open };
        let calm_2: boolean;
        export { calm_2 as calm };
    }
    export namespace church {
        let group_19: string;
        export { group_19 as group };
        let crowd_21: number;
        export { crowd_21 as crowd };
        let open_24: number[];
        export { open_24 as open };
        let calm_3: boolean;
        export { calm_3 as calm };
    }
    export namespace culture {
        let group_20: string;
        export { group_20 as group };
        let crowd_22: number;
        export { crowd_22 as crowd };
        let open_25: number[];
        export { open_25 as open };
        let calm_4: boolean;
        export { calm_4 as calm };
    }
    export namespace townhall {
        let group_21: string;
        export { group_21 as group };
        let crowd_23: number;
        export { crowd_23 as crowd };
        let open_26: number[];
        export { open_26 as open };
        let cam_11: boolean;
        export { cam_11 as cam };
        let guard_2: boolean;
        export { guard_2 as guard };
    }
    export namespace parking {
        let group_22: string;
        export { group_22 as group };
        let crowd_24: number;
        export { crowd_24 as crowd };
        let open_27: number[];
        export { open_27 as open };
        export let flat: boolean;
    }
    export namespace station {
        let group_23: string;
        export { group_23 as group };
        let crowd_25: number;
        export { crowd_25 as crowd };
        let open_28: number[];
        export { open_28 as open };
        let cam_12: boolean;
        export { cam_12 as cam };
    }
    export namespace bus_stop {
        let group_24: string;
        export { group_24 as group };
        let crowd_26: number;
        export { crowd_26 as crowd };
        let open_29: number[];
        export { open_29 as open };
        let flat_1: boolean;
        export { flat_1 as flat };
    }
    export namespace square {
        let group_25: string;
        export { group_25 as group };
        let crowd_27: number;
        export { crowd_27 as crowd };
        let open_30: number[];
        export { open_30 as open };
        let flat_2: boolean;
        export { flat_2 as flat };
    }
    export namespace market {
        let group_26: string;
        export { group_26 as group };
        let till_20: number;
        export { till_20 as till };
        let goods_17: number;
        export { goods_17 as goods };
        let nerve_16: number;
        export { nerve_16 as nerve };
        let crowd_28: number;
        export { crowd_28 as crowd };
        let open_31: number[];
        export { open_31 as open };
        let flat_3: boolean;
        export { flat_3 as flat };
    }
    export namespace park {
        let group_27: string;
        export { group_27 as group };
        let crowd_29: number;
        export { crowd_29 as crowd };
        let open_32: number[];
        export { open_32 as open };
        let flat_4: boolean;
        export { flat_4 as flat };
    }
    export namespace alley {
        let group_28: string;
        export { group_28 as group };
        let crowd_30: number;
        export { crowd_30 as crowd };
        let open_33: number[];
        export { open_33 as open };
        let flat_5: boolean;
        export { flat_5 as flat };
    }
    export namespace yard {
        let group_29: string;
        export { group_29 as group };
        let crowd_31: number;
        export { crowd_31 as crowd };
        let open_34: number[];
        export { open_34 as open };
        let flat_6: boolean;
        export { flat_6 as flat };
    }
}
declare namespace shop {
    let till_21: number;
    export { till_21 as till };
    let goods_18: number;
    export { goods_18 as goods };
}
export function inside(ring: any, x: any, z: any): boolean;
export function middle(ring: any): any;
export function spot(p: any): {
    x: number;
    y: any;
    z: number;
};
export {};
