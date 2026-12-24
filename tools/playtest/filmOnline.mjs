// Films the game on a machine of GitHub's instead of this one
// (`.github/workflows/film.yml`), and puts the pictures in the folder asked for.
//
//   node tools/playtest/filmOnline.mjs <driver .mjs or .sh> <out dir> [--before[=<commit>]] [--plain]
//
// Films the commit this checkout stands on, which must be pushed: <out dir>/after.
// `--before` films an older one too, with the same driver and tools, into
// <out dir>/before: where the branch left main, or the commit named. `--plain`
// films the game as it ships rather than a test-mode build in its real colours.
//
// An .mjs driver is run as `node driver.mjs <url> <out dir> <after|before>`. An
// .sh one runs in the repository's root and finds FILM_URL, FILM_BUILD (the
// build's folder), FILM_OUT and FILM_NAME waiting, which is how to run a driver
// that is already here, or several. A driver kept outside the repository imports
// the tools by their full path, as it would to run here.
//
// It needs nothing but Node and `gh`, so a branch from before it was written
// runs main's: git show origin/main:tools/playtest/filmOnline.mjs > <scratch>/filmOnline.mjs
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, renameSync } from 'node:fs';
import { basename, isAbsolute, join, relative, resolve } from 'node:path';

const WORKFLOW = 'film.yml';
const LOOK_EVERY_MS = 15_000;
const GIVE_UP_MS = 45 * 60_000;
const LOG_LINES = 40;

const run = (command, args, options = {}) =>
  execFileSync(command, args, { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, stdio: ['pipe', 'pipe', 'pipe'], ...options }).trim();
const api = (path) => JSON.parse(run('gh', ['api', `repos/{owner}/{repo}/${path}`]));
/** Whether what was asked never left this computer, so asking again cannot ask twice. */
const neverSent = (error) => /TLS handshake timeout|dial tcp|connection refused/i.test(String(error?.stderr ?? error));
/** GitHub answered, and has no such thing. */
const notThere = (error) => /HTTP 4(04|22)/.test(String(error?.stderr ?? error));
/** Asked again when the connection goes for a moment: one lost answer threw away a film that was made, and one lost question a film never begun (24 Dec 2026). */
const patiently = async (ask, worthAnother = () => true) => {
  for (let left = 5; ; left -= 1) {
    try {
      return ask();
    } catch (error) {
      if (left === 0 || !worthAnother(error)) throw error;
      await new Promise((wake) => setTimeout(wake, LOOK_EVERY_MS));
    }
  }
};
const stop = (why) => {
  console.error(why);
  process.exit(1);
};

const args = process.argv.slice(2);
const [driver, out] = args.filter((arg) => !arg.startsWith('--'));
const before = args.find((arg) => /^--before(=|$)/.test(arg));
if (!driver || !out) {
  stop('usage: filmOnline.mjs <driver .mjs or .sh> <out dir> [--before[=<commit>]] [--plain]');
}

const root = run('git', ['rev-parse', '--show-toplevel']);
const commit = run('git', ['rev-parse', 'HEAD']);
const older = before && run('git', before.includes('=') ? ['rev-parse', `${before.split('=')[1]}^{commit}`] : ['merge-base', 'HEAD', 'origin/main']);
const names = older ? ['after', 'before'] : ['after'];
for (const name of names) {
  const folder = join(out, name);
  if (existsSync(folder) && readdirSync(folder).length > 0) {
    stop(`${folder} has something in it already. Name an empty folder, so two films cannot be mixed.`);
  }
}
for (const each of older ? [commit, older] : [commit]) {
  try {
    await patiently(() => api(`commits/${each}`), (error) => !notThere(error));
  } catch (error) {
    if (!notThere(error)) throw error;
    stop(`GitHub does not have ${each}. Push it first.`);
  }
}
if (run('git', ['status', '--porcelain', '--untracked-files=no'])) {
  console.warn('Some changes here are not committed, and the film will not have them.');
}

// Where the driver sits decides what its imports mean, so it sits in the same
// place there. This computer's own path is taken out: the machine's log is public.
const inside = relative(root, resolve(driver));
const script = readFileSync(driver, 'utf8').replaceAll(root, '@repository@');
const inputs = {
  script,
  path: inside.startsWith('..') || isAbsolute(inside) ? `.film/${basename(driver)}` : inside,
  commit,
  ...(older ? { before: older } : {}),
  mode: args.includes('--plain') ? 'plain' : 'pixels',
};
// GitHub answers with the run it started, so nobody else's can be taken for it.
const { workflow_run_id: id, html_url: page } = JSON.parse(
  await patiently(
    () =>
      run('gh', ['api', `repos/{owner}/{repo}/actions/workflows/${WORKFLOW}/dispatches`, '--method', 'POST', '--input', '-'], {
        input: JSON.stringify({ ref: 'main', return_run_details: true, inputs }),
      }),
    neverSent,
  ),
);
console.log(`Filming ${names.join(' and ')}: ${page}`);

const started = Date.now();
for (let finished = false; !finished; ) {
  await new Promise((wake) => setTimeout(wake, LOOK_EVERY_MS));
  if (Date.now() - started > GIVE_UP_MS) {
    stop(`Still not finished after ${GIVE_UP_MS / 60_000} minutes: ${page}`);
  }
  try {
    finished = api(`actions/runs/${id}`).status === 'completed';
  } catch {
    // The connection went for a moment. The film has not.
  }
}

const { artifacts } = await patiently(() => api(`actions/runs/${id}/artifacts`));
const kept = new Set(artifacts.map(({ name }) => name));
for (const name of names.filter((each) => kept.has(each))) {
  let tries = 0;
  await patiently(() => {
    const half = join(out, name);
    // What a broken download left is put aside: `gh` will not write over it.
    if (tries > 0 && existsSync(half)) renameSync(half, `${half}.broken-${id}-${tries}`);
    tries += 1;
    run('gh', ['run', 'download', String(id), '--name', name, '--dir', half]);
  });
  console.log(`${readdirSync(join(out, name), { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile()).length} files in ${join(out, name)}`);
}
const { jobs } = await patiently(() => api(`actions/runs/${id}/jobs`));
for (const job of jobs.filter(({ conclusion }) => conclusion !== 'success')) {
  const step = job.steps.find(({ conclusion }) => conclusion !== 'success' && conclusion !== 'skipped');
  // Every line comes as job, step, then its time and what was said.
  const said = (await patiently(() => run('gh', ['run', 'view', '--job', String(job.id), '--log-failed'])))
    .split('\n')
    .map((line) => line.split('\t').slice(2).join('\t').replace(/^\S+Z /, ''));
  console.error(`\n${job.name} failed at "${step?.name}". The last it said:\n${said.slice(-LOG_LINES).join('\n')}`);
  process.exitCode = 1;
}
console.log(`${process.exitCode ? 'Failed' : 'Done'} after ${Math.round((Date.now() - started) / 1000)} seconds.`);
