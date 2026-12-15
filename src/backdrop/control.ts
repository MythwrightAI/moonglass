// The page's one backdrop, as its panel changes it (decision 0179): the part that draws the backdrop says here which scene
// the app asked for and which layer draws it, and takes what the person changed laid over it. The scenes a person may
// choose among come from the panel, so an app without it carries only the scene it draws.

import type { BackdropName, BackdropSet } from '../core/backdropset.ts';
import { isBackdropName, optionsLaid, sceneSaid } from '../core/backdropset.ts';
import type { Tier } from '../core/tiers.ts';
import type { BackdropHandle } from './layer.ts';
import type { BackdropScene } from './scene.ts';

/** Makes each scene from its options. */
export type SceneMakers = Readonly<Record<BackdropName, (options: never) => BackdropScene>>;

export class BackdropControl {
  private now: BackdropSet = {};
  private makers: SceneMakers | null = null;
  private drawn: { scene: BackdropScene; layer: BackdropHandle } | null = null;
  private heard = new Set<() => void>();

  /** What is changed; nothing where no panel holds it. */
  get set(): BackdropSet {
    return this.now;
  }

  /** The app's own scene and its layer, where a backdrop is drawn. */
  get shown(): { scene: BackdropScene; layer: BackdropHandle } | null {
    return this.drawn;
  }

  /** The panel's part takes hold, with the scenes it offers; let go, the app's own is drawn again. */
  hold(makers: SceneMakers, set: BackdropSet): () => void {
    this.makers = makers;
    this.change(set);
    return () => {
      this.makers = null;
      this.change({});
    };
  }

  change(set: BackdropSet): void {
    this.now = set;
    this.drawn?.layer.refresh();
    this.tell();
  }

  /** Told by what draws the backdrop, as it is put up, given another scene, or taken down (null). */
  show(drawn: { scene: BackdropScene; layer: BackdropHandle } | null): void {
    this.drawn = drawn;
    this.tell();
  }

  /** The app's scene with what is changed laid over it. */
  laid(scene: BackdropScene): BackdropScene {
    const name = sceneSaid(this.now, scene.name);
    if (!isBackdropName(name) || !this.makers) return scene;
    if (name === scene.name && !this.now.scenes?.[name]) return scene;
    return this.makers[name](optionsLaid(this.now, name, scene.name, (scene.options ?? {}) as Record<string, unknown>) as never);
  }

  /** The tier the backdrop alone is drawn at, where one is chosen. */
  tier(): Tier | null {
    return this.now.tier ?? null;
  }

  listen(heard: () => void): () => void {
    this.heard.add(heard);
    return () => void this.heard.delete(heard);
  }

  private tell(): void {
    for (const one of [...this.heard]) one();
  }
}

/** The page has one backdrop, so one of these. */
export const backdropControl = new BackdropControl();
