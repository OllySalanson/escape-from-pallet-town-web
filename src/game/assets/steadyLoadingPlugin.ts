import { steadyLoading, type WatchedLoader } from './steadyLoading';

/** The parts of a scene the plugin reads: its loader and its own events. */
interface PluggedScene {
  readonly load?: unknown;
  readonly sys: { readonly events: { once(event: string, listener: () => void): unknown } };
}

/**
 * Puts every scene's loader under `steadyLoading`'s watch, installed for every
 * scene by `gameConfig.ts`, so a scene added later is watched without asking.
 *
 * A Phaser scene plugin in all but its parent class: Phaser constructs it with
 * the scene and calls `boot` once the scene's own plugins - the loader among
 * them - are in place. It does not extend `Phaser.Plugins.ScenePlugin` so that
 * the game's config can be read without Phaser's plugin classes, as the tests
 * read it.
 */
export class SteadyLoadingPlugin {
  private readonly scene: PluggedScene;
  private stop: (() => void) | null = null;

  public constructor(scene: PluggedScene) {
    this.scene = scene;
    // Phaser's scene events: `boot` once the scene's plugins are in, `destroy` at its end.
    scene.sys.events.once('boot', () => this.boot());
    scene.sys.events.once('destroy', () => this.destroy());
  }

  public boot(): void {
    if (this.stop || !this.scene.load) {
      return;
    }
    this.stop = steadyLoading(this.scene.load as WatchedLoader);
  }

  public destroy(): void {
    this.stop?.();
    this.stop = null;
  }
}

/** The plugin's entry in the game's config. */
export const STEADY_LOADING_PLUGIN = {
  key: 'steadyLoading',
  plugin: SteadyLoadingPlugin,
  mapping: 'steadyLoading',
  start: true,
} as const;
