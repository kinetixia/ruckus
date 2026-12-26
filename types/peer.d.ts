export function pair(): {
    tabs(): string;
    offer(): Promise<string>;
    accept(text: any): Promise<string>;
    send(p: any): void;
    guests(): any[];
    readonly transport: any;
    close(): void;
};
