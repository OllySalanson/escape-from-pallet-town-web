import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({ default: { Renderer: { WebGL: { Pipelines: { PostFXPipeline: class {} } } } } }));

import { ColourDrain } from './ColourDrain';

/** A camera that keeps its effects as Phaser's does: a new one is not ready until it has been through a frame. */
function valley() {
  const made: { gone?: number; active: boolean }[] = [];
  const camera = {
    setPostPipeline: vi.fn(() => made.push({ active: true })),
    getPostPipeline: () => made.at(-1),
    removePostPipeline: vi.fn(),
  };
  const pipelines = { postPipelineClasses: new Map(), addPostPipeline: vi.fn() };
  const scene = { cameras: { main: camera }, game: { renderer: { pipelines } }, scale: { width: 400, height: 240 } };
  return { drain: new ColourDrain(scene as never), camera, made };
}

describe('the colour going out of a raid', () => {
  it('is nothing to the raid until there is some gone', () => {
    const { drain, camera } = valley();
    drain.render(0, [], null);
    expect(camera.setPostPipeline).not.toHaveBeenCalled();
  });

  it('is let go of and taken up again on the one effect, which is ready the frame it is wanted', () => {
    const { drain, camera, made } = valley();
    drain.render(0.75, [], null);
    drain.render(0, [], null);
    expect(made).toHaveLength(1);
    expect(made[0].active).toBe(false);
    drain.render(0.9, [], null);
    expect(made[0]).toMatchObject({ active: true, gone: 0.9 });
    expect(camera.setPostPipeline).toHaveBeenCalledTimes(1);
    expect(camera.removePostPipeline).not.toHaveBeenCalled();
  });
});
