import { describe, expect, it } from 'vitest';
import { makeSamplesInWorker, type SampleMade, type SampleWish, type SampleWorker } from './sampleMaker';

function workshop() {
  const hired: (SampleWorker & { readonly wishes: SampleWish[]; gone: boolean })[] = [];
  const make = makeSamplesInWorker(() => {
    const worker = {
      onmessage: null,
      onerror: null,
      wishes: [] as SampleWish[],
      gone: false,
      postMessage: (wish: SampleWish) => void worker.wishes.push(wish),
      terminate: () => {
        worker.gone = true;
      },
    } as SampleWorker & { wishes: SampleWish[]; gone: boolean };
    hired.push(worker);
    return worker;
  });
  const answer = (index: number, wish: SampleWish) =>
    hired[index].onmessage!({ data: { id: wish.id, sample: { data: new Float32Array(1), hz: wish.midi } } } as MessageEvent<SampleMade>);
  return { hired, make, answer };
}

describe('samples made off the page', () => {
  it('come back to whoever asked, in any order, from one worker that then goes home', async () => {
    const { hired, make, answer } = workshop();
    const [low, high] = [make('horn', 48), make('horn', 72)];
    expect(hired).toHaveLength(1);
    answer(0, hired[0].wishes[1]);
    expect(hired[0].gone).toBe(false);
    answer(0, hired[0].wishes[0]);
    expect((await low).hz).toBe(48);
    expect((await high).hz).toBe(72);
    expect(hired[0].gone).toBe(true);

    void make('horn', 60);
    expect(hired).toHaveLength(2);
  });

  it('are made on the page when the worker breaks, and when there never was one', async () => {
    const { hired, make } = workshop();
    const wood = make('wood', 0);
    hired[0].onerror!({} as ErrorEvent);
    expect((await wood).data.length).toBeGreaterThan(1);
    // It is not asked again.
    expect((await make('shaker', 0)).data.length).toBeGreaterThan(1);
    expect(hired).toHaveLength(1);

    const none = makeSamplesInWorker(() => {
      throw new Error('blocked');
    });
    expect((await none('wood', 0)).data.length).toBeGreaterThan(1);
  });
});
