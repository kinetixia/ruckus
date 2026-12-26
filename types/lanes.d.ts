export function solidTraffic(traffic: any, physics: any, { radius }?: {
    radius?: number;
}): {
    step(eye: any): void;
    dispose(): void;
};
