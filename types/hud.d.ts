export class Hud {
    /** coin(sum): how money is written. map, slip, purse: false leaves that part out. */
    constructor(game: any, { lang, keys, map, slip, purse, coin, parent }?: {
        lang?: string;
        keys?: boolean;
        map?: boolean;
        slip?: boolean;
        purse?: boolean;
        coin?: (v: any) => string;
        parent?: HTMLElement;
    });
    host: HTMLDivElement;
    $: {
        [k: string]: Element;
    };
    canvas: HTMLCanvasElement;
    say(group: any, key: any, o: any): any;
    take(n: any): void;
    /** A line of your own among the news. */
    tell(text: any, long?: number): void;
    hear(e: any): void;
    quiet: any;
    update(): void;
    wait: any;
    lines: any;
    was: any;
    shown: any;
    bar: any;
    offers: any;
    sheet: {
        x: any;
        z: any;
        x0: any;
        z0: any;
        size: number;
    };
    dispose(): void;
    #private;
}
