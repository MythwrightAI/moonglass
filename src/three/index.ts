// moon glass's optional three.js module: a three.js scene as a surface in the dock, drawn on demand at the tier's
// cost. three is a peer the app supplies (borrowed here, as the build says); nothing outside src/three imports it.

export { threeSurface } from './surface.ts';
export type { ThreeHandle, ThreeLabel, ThreeStats, ThreeView } from './surface.ts';
export { CameraRig } from './camera.ts';
export type { CameraMode } from './camera.ts';
export { backendOf, frameBookkeeping, stopOwnLoop, THREE_LOOKS, WARM_UP_FRAMES } from './loop.ts';
export type { ThreeLook } from './loop.ts';
export { graphIn3d } from './graph.ts';
export { simIn3d } from './sim.ts';
export type { SimScene } from './sim.ts';
export { modelIn3d } from './model.ts';
export type { ModelScene } from './model.ts';
