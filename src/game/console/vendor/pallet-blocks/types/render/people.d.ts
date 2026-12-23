export type Person = 'you' | 'blue';
/** Standing about, jumping for joy, or hanging his head. */
export type Pose = 'stand' | 'cheer' | 'mope';
/** What each letter of a person's picture is painted. A dot is left clear. */
export declare const PEOPLE_COLOURS: Readonly<Record<string, string>>;
export declare const PERSON_WIDTH = 16;
export declare const PERSON_HEIGHT = 23;
/** A person's picture, a letter to a pixel. */
export declare function personPicture(person: Person, pose: Pose): readonly string[];
