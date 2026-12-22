import { mkdirSync, writeFileSync } from 'node:fs';
import { barSeconds, loopSeconds, partGains, type Tune } from '../../src/game/audio/music/score';
import { mixdown, wavOf } from './mixdown';
import { brightness, clashes, highestNote, join, loudness, mostVoices, peak, repeats, sour } from './measure';
import { ALL } from './tunes';

const [, , out, ...wanted] = process.argv;
mkdirSync(out, { recursive: true });
for (const { id, make, melody, state } of ALL) {
  if (wanted.length && !wanted.some((word) => id === word)) continue;
  report(id, make(), melody, state);
}
function report(id: string, tune: Tune, melody: readonly string[], state: Record<string, number>): void {
  const mix = mixdown(tune, { state, tailSeconds: 1.5, rate: process.env.FULL ? 44100 : 22050 });
  const loud = loudness(mix);
  const bright = brightness(mix);
  const again = repeats(tune, melody);
  const joined = join(tune, state);
  const rubs = clashes(tune, state);
  console.log(`\n${id}: ${loopSeconds(tune).toFixed(1)}s loop, bar ${barSeconds(tune).toFixed(2)}s, ${tune.notes.length} notes, ${mostVoices(tune, state)} voices`);
  console.log(`  loud ${loud.whole.toFixed(1)} LUFS (3s ${loud.quietest.toFixed(1)}..${loud.loudest.toFixed(1)}), peak ${peak(mix).db.toFixed(1)}dB, clipped ${peak(mix).clipped}`);
  console.log(`  2-5k ${(bright.sharp * 100).toFixed(1)}%  >5k ${(bright.hiss * 100).toFixed(1)}%  middle ${bright.middle.toFixed(0)}Hz  top ${highestNote(tune, state).note} ${highestNote(tune, state).hz}Hz`);
  console.log(`  band again after ${again.band.toFixed(1)}s, melody after ${again.tune.toFixed(1)}s (${again.phrases} phrases), silent melody bars ${again.rests}/${tune.bars}`);
  console.log(`  join step ${joined.atJoin.toFixed(4)} vs ${joined.elsewhere.toFixed(4)}, across ${joined.gapDb.toFixed(1)}dB`);
  const gains = partGains(tune, state);
  const alone = tune.parts.filter((_, index) => gains[index] > 0).map((part) => {
    const solo = loudness(mixdown(tune, { state, only: part.name, dry: true, rate: 16000 }));
    return `${part.name} ${solo.whole.toFixed(0)}`;
  });
  console.log(`  parts: ${alone.join(', ')}`);
  console.log(`  held off the chord: ${sour(tune, melody).join(', ')}`);
  for (const rub of rubs) console.log(`  rub bar ${rub.bar}: ${rub.notes} ${rub.seconds.toFixed(2)}s`);
  const pageDb = 21;
  writeFileSync(
    `${out}/${id}.json`,
    JSON.stringify({
      loop: loopSeconds(tune), loud: loud.whole, loudest: loud.loudest, peak: peak(mix).db, clipped: peak(mix).clipped, rubs: rubs.length,
      sour: sour(tune, melody).filter((note) => note.endsWith('SOUR')).length, again: again.band, phrases: again.phrases, atJoin: joined.atJoin, elsewhere: joined.elsewhere,
      sharp: bright.sharp, hiss: bright.hiss, top: highestNote(tune, state), voices: mostVoices(tune, state), rests: again.rests, bars: tune.bars,
    }),
  );
  // The file is as loud as the listening page, so its picture has something in it.
  writeFileSync(`${out}/${id}.wav`, wavOf({ rate: mix.rate, left: mix.left.map((value) => value * 10 ** (pageDb / 20)), right: mix.right.map((value) => value * 10 ** (pageDb / 20)) }));
}
