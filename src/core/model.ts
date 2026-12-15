// A 3D model's figures as plain values (moonglass-126, M8; decision 0172), as Mythwright's client says them
// (`model/known.ts`, `model/drawing.ts` there): how large it is and how many triangles it has, how far off it is seen
// whole, and the floor under it. The drawing is the three module's (`src/three/model.ts`).

/** A figure as the line under a model says it: three places, no more, and nought as itself. */
export function figureSaid(value: number): string {
  if (!Number.isFinite(value) || value === 0) return '0';
  return Number(value.toPrecision(3)).toLocaleString('en-US', { maximumFractionDigits: 6 });
}

/** The line under a model: its box along its own axes (X × Y × Z) in its unit, and its triangles. */
export function modelSizeSaid(size: readonly [number, number, number], triangles: number, unit = 'm'): string {
  const counted = `${triangles.toLocaleString('en-US')} ${triangles === 1 ? 'triangle' : 'triangles'}`;
  return `${size.map(figureSaid).join(' × ')} ${unit} · ${counted}`;
}

/** How far off a sphere of `radius` is seen whole in a view of `fov` degrees high, in the narrower way of the room. */
export function wholeDistance(radius: number, fov: number, aspect: number): number {
  const half = (fov * Math.PI) / 360;
  const narrow = aspect > 0 && aspect < 1 ? Math.atan(Math.tan(half) * aspect) : half;
  return (Math.max(radius, 1e-6) / Math.sin(narrow)) * 1.08;
}

/** The floor under a model of the box given: as wide as a round number of its lines, its middle under the model's. */
export function floorOf(min: readonly [number, number, number], max: readonly [number, number, number], radius: number): { width: number; lines: number; at: [number, number, number] } {
  const across = Math.max(max[0] - min[0], max[2] - min[2], radius, 1e-6);
  const step = 10 ** Math.floor(Math.log10(across / 5));
  const lines = Math.min(200, Math.ceil((across * 2) / step / 2) * 2);
  return { width: lines * step, lines, at: [(min[0] + max[0]) / 2, min[1], (min[2] + max[2]) / 2] };
}

/**
 * A model as a stage shows it, whatever draws it: mounted into the stage's room as a surface, its line said under it, and
 * the bar's acts. The three module makes one (`modelIn3d`); the kit's parts never import three.
 */
export interface ModelShown {
  said: string;
  mount(into: HTMLElement): import('./app.ts').Surface;
  /** Seen again from where it was first seen. */
  reset(): void;
  /** The whole of it in the room it has, from where it is seen now. */
  fit(): void;
  floor(shown: boolean): void;
  /** Where it is seen from now, for an app that keeps the view (and a check that reads it). */
  seenFrom(): readonly [number, number, number];
}
