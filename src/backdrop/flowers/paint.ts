// What a painter of the flowers is: one for each rung (decision 0015).

import type { PetalField } from '../../core/flowers.ts';
import type { SceneSize } from '../scene.ts';

export interface FlowerPaintAsk {
  ground: [number, number, number];
  /** 1 at full, less at reduced: veins and the fuller glow through a petal at full only. */
  quality: number;
}

export interface FlowerPainter {
  resize(size: SceneSize): void;
  paint(field: PetalField, ask: FlowerPaintAsk): void;
  measure?(field: PetalField, ask: FlowerPaintAsk): Promise<number>;
  dispose(): void;
}
