/**
 * A job Oak has just given, in his own words, and how many raids had gone down
 * by then: what the next raid is out for until the player picks something else.
 * He said "Touch each one, then come home. That's THREE POSTS!" and the pit went
 * on offering the TACKLE BOX, so the job looked lost (playtest, 23 Dec 2026). By
 * the raid after it is one of the choices again and the mission leads.
 */
export interface JobGiven {
  readonly id: string;
  readonly raids: number;
}

/** What a save says of it, or undefined for anything it could not have written. */
export function readJobGiven(value: unknown): JobGiven | undefined {
  const { id, raids } = (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>;
  return typeof id === 'string' && id !== '' && Number.isInteger(raids) && (raids as number) >= 0 ? { id, raids: raids as number } : undefined;
}
