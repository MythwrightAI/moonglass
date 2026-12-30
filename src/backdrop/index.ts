// The backdrop layer (decision 0010): a canvas over the whole viewport, behind the page's content and passed through
// by the pointer, with a scene drawn on it on the GPU ladder, at the manners the page asks for. Bubbles is the first
// scene; another follows its shape (`scene.ts`).

export { mountBackdrop } from './layer.ts';
export type { BackdropAsk, BackdropHandle, BackdropStats } from './layer.ts';
export type { BackdropScene, SceneEngine, SceneSize, SceneStats } from './scene.ts';
export { bubbles } from './bubbles/index.ts';
export { flowers } from './flowers/index.ts';
export { rain, snow } from './weather/index.ts';
export type { RainOptions, SnowOptions } from './weather/index.ts';
export { space } from './weather/space.ts';
export type { OnLight, SpaceOptions } from './weather/space.ts';
export type { FlowersOptions, Palette } from './flowers/index.ts';
export { rectsOf, watchClear } from './clear.ts';
export type { ClearWatch, WatchAsk } from './clear.ts';
export type { BubblesOptions, Rect } from './bubbles/index.ts';
export { BACKDROP_FPS, CALM_SPEED, paceOf, stateOf } from '../core/backdrop.ts';
export type { LayerState, Manners, Pace } from '../core/backdrop.ts';
