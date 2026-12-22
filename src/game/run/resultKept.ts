import type { SaveManager } from '../save/SaveManager';
import { carriesMarkup } from '../save/storedText';
import type { ExtractionReport } from './extractionReport';

/**
 * A raid's result, kept from the moment the raid is settled until the player
 * puts its card away, so a game closed on the ride home, on the way up from a
 * lost raid or on the card itself opens on that card and goes home from it.
 *
 * What a raid brought or cost was always written down as it ended, but the one
 * screen that says so was not: closed there, the game came back to the harbour
 * with the pack gone and nothing said of where, or the whole haul home and
 * nobody the wiser (`tools/playtest/closeEverywhere.mjs`, 22 Dec 2026).
 *
 * It is kept beside the save, and holds only for the raid the save's log has
 * last (`run/raidLog.ts`): a new game, or a raid ended in another window, and
 * it is nobody's. Reading it takes it away, and the card keeps it again once it
 * is drawn, so one that could not be drawn is not met at every CONTINUE.
 */
const RESULT_VERSION = 1;

/** Keeps a raid's result until `resultRead`. One that settled nothing here - storage refused it, another window's raid - has nothing to come back to. */
export function keepResult(saves: SaveManager, report: ExtractionReport): void {
  const raid = report.saved && !report.settledElsewhere ? lastRaid(saves) : undefined;
  if (raid === undefined) {
    return;
  }
  saves.writeRaidResult(JSON.stringify({ v: RESULT_VERSION, raid, report }));
}

/** The result nobody has put away, or null. Not while a raid is on, which is what the game is come back to for. */
export function unreadResult(saves: SaveManager): ExtractionReport | null {
  if (saves.raidInFlightId() !== null) {
    return null;
  }
  const text = saves.readRaidResult();
  if (text === null) {
    return null;
  }
  saves.clearRaidResult();
  try {
    const kept = JSON.parse(text) as { readonly v?: unknown; readonly raid?: unknown; readonly report?: unknown };
    return kept.v === RESULT_VERSION && kept.raid === lastRaid(saves) && isReport(kept.report) && !anyMarkup(kept.report) ? kept.report : null;
  } catch {
    return null;
  }
}

/** The card has been put away. */
export function resultRead(saves: SaveManager): void {
  saves.clearRaidResult();
}

/** When the save's last raid settled, which is its name here. */
function lastRaid(saves: SaveManager): string | undefined {
  return saves.load()?.raidProgress.raidLog?.at(-1)?.at;
}

/** Whether it is a whole report, as far as the screen reads one without asking. */
function isReport(value: unknown): value is ExtractionReport {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const report = value as Partial<Record<keyof ExtractionReport, unknown>>;
  const isGroup = (group: unknown): boolean =>
    typeof group === 'object' && group !== null && Array.isArray((group as { pokemon?: unknown }).pokemon) && Array.isArray((group as { items?: unknown }).items);
  return (
    (report.outcome === 'ESCAPED' || report.outcome === 'WIPED') &&
    [report.eyebrow, report.headline, report.summary, report.clockLabel].every((text) => typeof text === 'string') &&
    [report.ledger, report.ledgerPaid, report.ledgerFound, report.secured, report.risked].every(isGroup) &&
    [report.progress, report.gear, report.pressure, report.dropped].every(Array.isArray)
  );
}

/** Whether any of its words carry markup: storage is shared with every page on this address (`save/storedText.ts`), and the card is drawn as HTML. */
function anyMarkup(value: unknown): boolean {
  if (typeof value === 'string') {
    return carriesMarkup(value);
  }
  return typeof value === 'object' && value !== null && Object.entries(value).some(([key, item]) => carriesMarkup(key) || anyMarkup(item));
}
