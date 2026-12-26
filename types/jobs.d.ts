export namespace jobs {
    let courier: string[];
    let taxi: string[];
    let tow: string[];
    let bus: string[];
    let wash: string[];
    let market: string[];
    let pitch: string[];
    let garden: string[];
}
export class Shift {
    constructor(town: any);
    town: any;
    done: number;
    active: any;
    begin(kind: any, from: any, stops: any): boolean;
    target(): any;
    act(player: any): boolean;
    save(): {
        active: any;
        done: number;
    };
    load(data: any): void;
}
