/**
 * A text box nobody sees, laid over the name on the picture, so that tapping
 * it brings up the phone's own keyboard. What is typed goes to `onType`.
 */
export declare class NameField {
    readonly element: HTMLInputElement;
    constructor(name: string, onType: (raw: string) => void);
    /** Puts it over a place on the page, `box` being from the corner of the element it is in. */
    place(box: {
        readonly x: number;
        readonly y: number;
        readonly width: number;
        readonly height: number;
    }): void;
    remove(): void;
}
