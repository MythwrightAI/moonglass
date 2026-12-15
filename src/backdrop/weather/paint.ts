// What a painter of the snow and the rain is (decision 0167): one for each rung, drawing the ground the bubbles float
// over and the scene's sprites over it in its ink.

import type { Sprite } from '../../core/weather.ts';
import type { SceneSize } from '../scene.ts';

export interface SpriteAsk {
  ground: [number, number, number];
  /** The ink the sprites are drawn in, 0 to 1. */
  ink: [number, number, number];
  /** 1 at full, less at reduced: no softness and no crystal's arms below full. */
  quality: number;
}

export interface SpritePainter {
  resize(size: SceneSize): void;
  paint(sprites: readonly Sprite[], ask: SpriteAsk): void;
  measure?(sprites: readonly Sprite[], ask: SpriteAsk): Promise<number>;
  dispose(): void;
}

/** The most sprites a painter draws at once. */
export const MOST_SPRITES = 300;
