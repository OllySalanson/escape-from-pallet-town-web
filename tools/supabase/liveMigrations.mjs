// Which migrations the live project has, and which are only in the repository.
//
//   node tools/supabase/liveMigrations.mjs
//
// `supabase/live-migrations.json` is the written list: `live` is every
// migration the live project has, in the order it took them, and `waiting` is
// every one it does not have, with the day it was written and what a player
// goes without until it does. This holds the list to the folder and names
// whatever is waiting, as a warning on every run of the checks. It reads two
// places in the repository and never asks the live project anything.
//
// Written because `visits_until_you_leave` sat in the repository for six weeks
// with the game calling functions the live project never had, and nothing said so.
//
// Exit code 1 is a migration on neither list, or a list that names one wrongly.
import { readdirSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const MIGRATIONS = new URL('../../supabase/migrations/', import.meta.url);
const LIST = new URL('../../supabase/live-migrations.json', import.meta.url);

/** The written list. */
export function readLiveList() {
  return JSON.parse(readFileSync(LIST, 'utf8'));
}

/** Every migration in the repository, by file name. */
export function migrationsInRepository() {
  return readdirSync(MIGRATIONS)
    .filter((name) => name.endsWith('.sql'))
    .sort();
}

/** What is wrong between the folder and the list, a plain sentence each; none when they agree. */
export function listFaults(files, { live, waiting }) {
  const listed = [...live, ...Object.keys(waiting)];
  return [
    ...files
      .filter((name) => !listed.includes(name))
      .map((name) => `${name} is on neither list in supabase/live-migrations.json: put it under "live" if the live project has it, and under "waiting" if it does not.`),
    ...listed.filter((name) => !files.includes(name)).map((name) => `${name} is listed and there is no such migration: once applied, a file is renamed to the version the live project gave it, here too.`),
    ...listed.filter((name, index) => listed.indexOf(name) !== index).map((name) => `${name} is listed twice.`),
    ...live.filter((name, index) => index > 0 && name < live[index - 1]).map((name) => `${name} is out of order: the live project numbers each migration as it takes it.`),
    ...Object.entries(waiting)
      .filter(([, { since, without }]) => !/^\d{4}-\d\d-\d\d$/.test(since ?? '') || !without?.trim())
      .map(([name]) => `${name} is waiting and does not say since when, or what a player goes without.`),
  ];
}

/** Each migration the live project does not have, with how long it has waited. */
export function waitingLines({ waiting }, today = new Date()) {
  return Object.entries(waiting).map(([name, { since, without }]) => {
    const days = Math.max(0, Math.floor((today.getTime() - Date.parse(since)) / 86_400_000));
    return `${name} is not live, ${days} day${days === 1 ? '' : 's'} on. ${without}`;
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const list = readLiveList();
  const faults = listFaults(migrationsInRepository(), list);
  // On GitHub each line is pinned to the top of the run, where it is seen without opening a log.
  const say = (kind, line) => console.log(process.env.GITHUB_ACTIONS ? `::${kind} title=Live database::${line}` : line);
  faults.forEach((line) => say('error', line));
  waitingLines(list).forEach((line) => say('warning', line));
  if (faults.length === 0) {
    console.log(`${list.live.length} migrations live, ${Object.keys(list.waiting).length} waiting.`);
  }
  process.exitCode = faults.length > 0 ? 1 : 0;
}
