// Every driver in this folder played again on GitHub's machines, and a table of
// which still pass: each is something the game was once put right about, and one
// nobody runs goes stale without a word (24 Dec 2026).
//
//   node tools/playtest/everyDriver.mjs <out dir> [--only=a,b] [--parts=9] [--at-once=4]
//
// It plays the commit this checkout stands on, which has to be on GitHub
// (`filmOnline.mjs`), and only the drivers that need nothing but a page and a
// folder: one that wants a save, a recording, a second address or a dev server is
// named and left out. Each has three minutes, which a few of the long ones run past.
//
// Each line of <out dir>/table.txt is a driver, what it ended with and how long
// it took; what one that failed said last, and its last picture, stand beside
// it. The live service cannot be reached from there: a driver that needs it
// fails, and that is not a fault.
import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));

/** What a driver's own usage line says it cannot do without: `<...>`, outside any `[...]`. */
export function needsOf(name, source) {
  const usage = new RegExp(`${name}\\.mjs((?: +(?:<[^>]+>|\\[[^\\]]+\\]|--[\\w=<>-]+))+)`).exec(source);
  return usage ? [...usage[1].replace(/\[[^\]]*\]/g, '').matchAll(/<([^>]+)>/g)].map(([, need]) => need.toLowerCase()) : undefined;
}

/** How it is started from its needs: at the page, or on the build's folder, with a name for its pictures or without; nothing when it wants more. */
export function startOf(needs) {
  if (!needs || needs.length === 0 || needs.length > 3) return undefined;
  const [where, out, name] = needs;
  const page = /\b(url|dev-url)\b/.test(where) || /^url of /.test(where);
  const folder = /\bbuild dir\b/.test(where);
  if (!page && !folder) return undefined;
  if (out !== undefined && !/^(out[ -]?dir|dir)$/.test(out)) return undefined;
  if (name !== undefined && name !== 'name') return undefined;
  return { where: folder ? 'build' : 'page', named: name !== undefined };
}

/** Whether it reads the game's own source off the page, which only a dev server hands out and a build has no more of. */
export const wantsSource = (source) => /import\(\s*['"`]\/src\//.test(source);

/** One machine's share, as the script it runs. */
export function shareScript(drivers) {
  return `#!/bin/bash
# Old drivers played again, a share of them (tools/playtest/everyDriver.mjs).
set +e
mkdir -p "$FILM_OUT" /tmp/raw /tmp/claim
host=$(grep -rhoE "[a-z0-9]+\\.supabase\\.co" src --include='*.ts' | sort -u | head -1)
echo "0.0.0.0 $host" | sudo tee -a /etc/hosts > /dev/null
if [ -z "$host" ] || curl -s -m 8 -o /dev/null "https://$host/"; then echo "the live service can be reached: nothing is played" | tee "$FILM_OUT/table.txt"; exit 0; fi
export EPTW_PALE_WORDS=1
cat > /tmp/list <<'LIST'
${drivers.map(({ driver, where, named }) => `${driver}:${where}:${named ? 'named' : ''}`).join('\n')}
LIST
began=$SECONDS
lane() {
  while IFS=: read -r driver where named; do
    [ $((SECONDS - began)) -gt 780 ] && break
    mkdir "/tmp/claim/$driver" 2> /dev/null || continue
    at="$FILM_URL"; [ "$where" = build ] && at="$FILM_BUILD"
    more=(); [ -n "$named" ] && more=(after)
    from=$SECONDS
    timeout -k 10 180 node "tools/playtest/$driver.mjs" "$at" "/tmp/raw/$driver" "\${more[@]}" > "/tmp/raw/$driver.txt" 2>&1 < /dev/null
    code=$?
    said=passed; [ $code -ne 0 ] && said=failed; [ $code -eq 124 ] && said="ran out of time"
    echo "$driver: $said, $((SECONDS - from)) seconds" >> "$FILM_OUT/table.txt"
    [ $code -eq 0 ] && continue
    { head -n 6 "/tmp/raw/$driver.txt"; echo ...; tail -n 45 "/tmp/raw/$driver.txt"; } | cut -c1-600 > "$FILM_OUT/$driver.txt"
    last=$(ls -t "/tmp/raw/$driver"/*.png 2> /dev/null | head -1)
    [ -n "$last" ] && [ "$(stat -c %s "$last")" -lt 900000 ] && cp "$last" "$FILM_OUT/$driver.png"
  done < /tmp/list
}
lane & lane & lane &
wait
while IFS=: read -r driver _; do [ -d "/tmp/claim/$driver" ] || echo "$driver: not played, no time left" >> "$FILM_OUT/table.txt"; done < /tmp/list
sort "$FILM_OUT/table.txt"
true
`;
}

async function main() {
  const args = process.argv.slice(2);
  const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
  const [out] = args.filter((arg) => !arg.startsWith('--'));
  if (!out) throw new Error('usage: everyDriver.mjs <out dir> [--only=a,b] [--parts=9] [--at-once=4]');
  const only = option('only')?.split(',');
  const drivers = [];
  const leftOut = [];
  for (const file of readdirSync(here).filter((each) => each.endsWith('.mjs') && !each.endsWith('.test.mjs')).sort()) {
    const driver = file.slice(0, -4);
    const source = readFileSync(join(here, file), 'utf8');
    if (driver === 'browser' || !source.includes('launchBrowser(') || (only && !only.includes(driver))) continue;
    const start = wantsSource(source) ? undefined : startOf(needsOf(driver, source));
    if (start) drivers.push({ driver, ...start });
    else leftOut.push(driver);
  }
  for (const name of only ?? []) if (!drivers.some(({ driver }) => driver === name)) throw new Error(`${name} is no driver this can start`);
  const parts = Math.min(Number(option('parts') ?? 9), Math.ceil(drivers.length / 3));
  console.log(`${drivers.length} drivers in ${parts} parts; left out, for wanting more than a page of the build: ${leftOut.join(', ') || 'none'}`);
  mkdirSync(out, { recursive: true });
  const waiting = Array.from({ length: parts }, (_, part) => part);
  const table = [];
  const machine = async () => {
    for (let part = waiting.shift(); part !== undefined; part = waiting.shift()) {
      const script = resolve(out, `part-${part + 1}.sh`);
      const folder = resolve(out, `part-${part + 1}`);
      writeFileSync(script, shareScript(drivers.filter((_, index) => index % parts === part)));
      await new Promise((done) => execFile('node', [join(here, 'filmOnline.mjs'), script, folder], { maxBuffer: 64 * 1024 * 1024 }, done));
      const said = join(folder, 'after', 'table.txt');
      table.push(...(existsSync(said) ? readFileSync(said, 'utf8').trim().split('\n') : [`part ${part + 1}: no answer came back`]));
      writeFileSync(join(out, 'table.txt'), `${[...table].sort().join('\n')}\n`);
      console.log(`part ${part + 1} is back: ${table.filter((line) => line.includes(': passed')).length} passed of ${table.length} so far`);
    }
  };
  await Promise.all(Array.from({ length: Number(option('at-once') ?? 4) }, machine));
  for (const line of table.filter((each) => !each.includes(': passed')).sort()) console.log(line);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) await main();
