export function kimpactModels(THREE: any, { look, PersonView, stride, place, cars, deriveSpec, newCar, detail, where }: {
    look: any;
    PersonView: any;
    stride: any;
    place: any;
    cars: any;
    deriveSpec: any;
    newCar: any;
    detail?: number;
    where?: (p: any) => {
        position: any;
        rotation: any;
    };
}): {
    person: (q: any) => {
        group: any;
        view: any;
        wear(o: any): void;
        update(o: any, s: any, dt: any, far?: number, pose?: any): void;
        dispose(): void;
    };
    car: (c: any, physical: any) => {
        group: any;
        view: any;
        spec: any;
        update(c: any, s: any, dt: any, far: any): void;
    };
    prepare: (() => void)[];
};
