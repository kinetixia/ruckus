export namespace acts {
    namespace robbery {
        let crime: string;
        let weight: number;
        let sight: number;
        let noise: number;
        let makes: string[];
        let reach: number;
        let armed: boolean;
        let room: number;
        function worth(p: any): any;
        function fits(p: any, c: any): {
            till: any;
        };
        function takes(p: any): number;
        function needs(t: any, me: any, p: any): true | "closed" | "oncar" | "scared";
        function begin(t: any, me: any, p: any, run: any): void;
        function tick(t: any, me: any, p: any, run: any): void;
        function done(t: any, me: any, p: any, run: any): void;
        function broke(t: any, me: any, p: any, run: any): void;
    }
    namespace vault {
        let crime_1: string;
        export { crime_1 as crime };
        let weight_1: number;
        export { weight_1 as weight };
        export let lead: number;
        let sight_1: number;
        export { sight_1 as sight };
        let noise_1: number;
        export { noise_1 as noise };
        let makes_1: string[];
        export { makes_1 as makes };
        let reach_1: number;
        export { reach_1 as reach };
        let armed_1: boolean;
        export { armed_1 as armed };
        let room_1: number;
        export { room_1 as room };
        export function worth_1(p: any): any;
        export { worth_1 as worth };
        export function fits_1(p: any): {
            safe: any;
        };
        export { fits_1 as fits };
        export function takes_1(p: any): number;
        export { takes_1 as takes };
        export function needs_1(t: any, me: any, p: any): true | "closed" | "oncar" | "scared" | "emptied";
        export { needs_1 as needs };
        export function begin(t: any, me: any, p: any, run: any): void;
        export function tick(t: any, me: any, p: any, run: any): void;
        export function done(t: any, me: any, p: any, run: any): void;
        export function broke(t: any, me: any, p: any, run: any): void;
    }
    namespace burglary {
        let crime_2: string;
        export { crime_2 as crime };
        let weight_2: number;
        export { weight_2 as weight };
        let sight_2: number;
        export { sight_2 as sight };
        let noise_2: number;
        export { noise_2 as noise };
        let makes_2: string[];
        export { makes_2 as makes };
        let reach_2: number;
        export { reach_2 as reach };
        let room_2: number;
        export { room_2 as room };
        export function worth_2(p: any, c: any): number;
        export { worth_2 as worth };
        export function fits_2(p: any): {
            goods: any;
        };
        export { fits_2 as fits };
        export function takes_2(p: any): number;
        export { takes_2 as takes };
        export function needs_2(t: any, me: any, p: any): true | "open" | "oncar" | "emptied";
        export { needs_2 as needs };
        export function begin(t: any, me: any, p: any): void;
        export function tick(t: any, me: any, p: any, run: any): void;
        export function done(t: any, me: any, p: any, run: any): void;
    }
    namespace cartheft {
        let crime_3: string;
        export { crime_3 as crime };
        let weight_3: number;
        export { weight_3 as weight };
        let sight_3: number;
        export { sight_3 as sight };
        let noise_3: number;
        export { noise_3 as noise };
        let makes_3: string[];
        export { makes_3 as makes };
        let reach_3: number;
        export { reach_3 as reach };
        export let thing: string;
        export function fits_3(p: any, c: any): {
            cars: boolean;
        };
        export { fits_3 as fits };
        export function takes_3(): number;
        export { takes_3 as takes };
        export function spots(t: any, me: any): any;
        export function begin(t: any, me: any, c: any, run: any): void;
        export function tick(t: any, me: any, c: any, run: any): void;
        export function done(t: any, me: any, c: any): void;
    }
    namespace getin {
        let reach_4: number;
        export { reach_4 as reach };
        let thing_1: string;
        export { thing_1 as thing };
        export function takes_4(): number;
        export { takes_4 as takes };
        export function spots_1(t: any, me: any): any;
        export { spots_1 as spots };
        export function done(t: any, me: any, c: any): void;
    }
    namespace getout {
        let reach_5: number;
        export { reach_5 as reach };
        let thing_2: string;
        export { thing_2 as thing };
        export function takes_5(): number;
        export { takes_5 as takes };
        export function spots_2(t: any, me: any): any[];
        export { spots_2 as spots };
        export function needs_3(t: any, me: any): true | "busy";
        export { needs_3 as needs };
        export function done(t: any, me: any): void;
    }
    namespace pickpocket {
        let crime_4: string;
        export { crime_4 as crime };
        let weight_4: number;
        export { weight_4 as weight };
        let sight_4: number;
        export { sight_4 as sight };
        let noise_4: number;
        export { noise_4 as noise };
        let makes_4: string[];
        export { makes_4 as makes };
        let reach_6: number;
        export { reach_6 as reach };
        let thing_3: string;
        export { thing_3 as thing };
        let room_3: number;
        export { room_3 as room };
        export function worth_3(p: any, c: any): any;
        export { worth_3 as worth };
        export function fits_4(p: any, c: any): {
            crowd: number;
        };
        export { fits_4 as fits };
        export function takes_6(): number;
        export { takes_6 as takes };
        export function spots_3(t: any, me: any): any;
        export { spots_3 as spots };
        export function tick(t: any, me: any, q: any, run: any): string;
        export function done(t: any, me: any, q: any): void;
    }
    namespace hush {
        let crime_5: string;
        export { crime_5 as crime };
        let weight_5: number;
        export { weight_5 as weight };
        let sight_5: number;
        export { sight_5 as sight };
        let noise_5: number;
        export { noise_5 as noise };
        export let takes_up: string[];
        let reach_7: number;
        export { reach_7 as reach };
        let thing_4: string;
        export { thing_4 as thing };
        export function takes_7(): number;
        export { takes_7 as takes };
        export function spots_4(t: any, me: any): any;
        export { spots_4 as spots };
        export function done(t: any, me: any, q: any): void;
    }
    namespace turncoat {
        let takes_up_1: string[];
        export { takes_up_1 as takes_up };
        let reach_8: number;
        export { reach_8 as reach };
        let thing_5: string;
        export { thing_5 as thing };
        export function takes_8(): number;
        export { takes_8 as takes };
        export function spots_5(t: any, me: any): any[];
        export { spots_5 as spots };
        export function fits_5(p: any): {
            ways: any;
            size: any;
        };
        export { fits_5 as fits };
        export function done(t: any, me: any): void;
    }
    namespace newclothes {
        let takes_up_2: string[];
        export { takes_up_2 as takes_up };
        let reach_9: number;
        export { reach_9 as reach };
        export let price: number;
        let room_4: number;
        export { room_4 as room };
        export function takes_9(): number;
        export { takes_9 as takes };
        export let hosts: string[];
        export let wants: string;
        export function fits_6(p: any): {
            price: number;
        };
        export { fits_6 as fits };
        export function needs_4(t: any, me: any, p: any): true | "closed" | "oncar" | "scared" | "broke";
        export { needs_4 as needs };
        export function done(t: any, me: any, p: any): void;
    }
    namespace respray {
        let takes_up_3: string[];
        export { takes_up_3 as takes_up };
        let reach_10: number;
        export { reach_10 as reach };
        let price_1: number;
        export { price_1 as price };
        export function takes_10(): number;
        export { takes_10 as takes };
        let hosts_1: string[];
        export { hosts_1 as hosts };
        let wants_1: string;
        export { wants_1 as wants };
        let thing_6: string;
        export { thing_6 as thing };
        export let drive: boolean;
        export function fits_7(p: any, c: any): {
            price: number;
        };
        export { fits_7 as fits };
        export function needs_5(t: any, me: any, p: any): true | "broke" | "nocar" | "watched";
        export { needs_5 as needs };
        export function done(t: any, me: any, p: any): void;
    }
    namespace sell {
        let takes_up_4: string[];
        export { takes_up_4 as takes_up };
        let makes_5: string[];
        export { makes_5 as makes };
        let reach_11: number;
        export { reach_11 as reach };
        export function takes_11(): number;
        export { takes_11 as takes };
        let hosts_2: string[];
        export { hosts_2 as hosts };
        let wants_2: string;
        export { wants_2 as wants };
        export function fits_8(p: any): {
            when: string;
        };
        export { fits_8 as fits };
        export function needs_6(t: any, me: any, p: any): true | "closed" | "oncar" | "watched" | "nothing";
        export { needs_6 as needs };
        export function done(t: any, me: any, p: any): void;
    }
    namespace stash {
        let takes_up_5: string[];
        export { takes_up_5 as takes_up };
        let makes_6: string[];
        export { makes_6 as makes };
        let reach_12: number;
        export { reach_12 as reach };
        let thing_7: string;
        export { thing_7 as thing };
        export function takes_12(): number;
        export { takes_12 as takes };
        export function spots_6(t: any, me: any): any[];
        export { spots_6 as spots };
        export function fits_9(p: any): {};
        export { fits_9 as fits };
        export function done(t: any, me: any): void;
    }
    namespace unstash {
        let takes_up_6: string[];
        export { takes_up_6 as takes_up };
        let makes_7: string[];
        export { makes_7 as makes };
        let reach_13: number;
        export { reach_13 as reach };
        let thing_8: string;
        export { thing_8 as thing };
        export function takes_13(): number;
        export { takes_13 as takes };
        export function spots_7(t: any, me: any): any;
        export { spots_7 as spots };
        export function done(t: any, me: any, s: any): void;
    }
    namespace refuel {
        let makes_8: string[];
        export { makes_8 as makes };
        let reach_14: number;
        export { reach_14 as reach };
        export function takes_14(): number;
        export { takes_14 as takes };
        let drive_1: boolean;
        export { drive_1 as drive };
        export function fits_10(p: any, c: any): {
            pumps: boolean;
        };
        export { fits_10 as fits };
        export function needs_7(t: any, me: any, p: any): true | "closed" | "full" | "nocar";
        export { needs_7 as needs };
        export function done(t: any, me: any, p: any): void;
    }
    namespace pay {
        let takes_up_7: string[];
        export { takes_up_7 as takes_up };
        let reach_15: number;
        export { reach_15 as reach };
        export function takes_15(): number;
        export { takes_15 as takes };
        let drive_2: boolean;
        export { drive_2 as drive };
        export function fits_11(p: any): {};
        export { fits_11 as fits };
        export function needs_8(t: any, me: any, p: any): true | "broke";
        export { needs_8 as needs };
        export function done(t: any, me: any): void;
    }
    namespace courier {
        let makes_9: string[];
        export { makes_9 as makes };
        let reach_16: number;
        export { reach_16 as reach };
        let room_5: number;
        export { room_5 as room };
        export function takes_16(): number;
        export { takes_16 as takes };
        export function fits_12(p: any): {
            sends: boolean;
        };
        export { fits_12 as fits };
        export function needs_9(t: any, me: any, p: any): true | "closed" | "oncar" | "scared" | "busy";
        export { needs_9 as needs };
        export function done(t: any, me: any, p: any): void;
    }
    namespace handover {
        let takes_up_8: string[];
        export { takes_up_8 as takes_up };
        let makes_10: string[];
        export { makes_10 as makes };
        let reach_17: number;
        export { reach_17 as reach };
        export function takes_17(): number;
        export { takes_17 as takes };
        export function needs_10(t: any, me: any, p: any): true | "oncar";
        export { needs_10 as needs };
        export let anywhere: boolean;
        export function done(t: any, me: any): void;
    }
    namespace heal {
        let takes_up_9: string[];
        export { takes_up_9 as takes_up };
        let reach_18: number;
        export { reach_18 as reach };
        export function takes_18(): number;
        export { takes_18 as takes };
        export function fits_13(p: any): {
            price: number;
        };
        export { fits_13 as fits };
        export function needs_11(t: any, me: any, p: any): true | "closed" | "oncar" | "broke";
        export { needs_11 as needs };
        export function done(t: any, me: any, p: any): void;
    }
}
export { isOpen };
import { isOpen } from './places.js';
