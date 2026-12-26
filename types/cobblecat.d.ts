export function adoptCars(city: any, town: any, { near }?: {
    near?: number;
}): {
    own: (c: any) => any;
    update({ x, z }: {
        x: any;
        z: any;
    }): void;
    /** Cars of the map that are gone for good, for a saved game. */
    save: () => any[];
    /** After `town.load`: the sectors around the player may be other ones than when the game was saved. */
    load(gone?: any[]): void;
    dispose(): void;
};
