// What a panel under the bench and the bench share, in a bundle of their own that stays as the panel's code is changed:
// Preact and the kit. Built beside the panel, so both have the same ones and what a panel holds outlives its code.

export * as preact from 'preact';
export * as hooks from 'preact/hooks';
export * as jsx from 'preact/jsx-runtime';
export * as kit from '../../src/preact/index.ts';
export { ask } from '../../src/core/cells.ts';
export { applyLight } from '../../src/core/looks.ts';
export { applyTheme, applyTier, THEMES, TIERS } from '../../src/core/tiers.ts';
export { keepParts, LiveParts } from '../../src/preact/live.tsx';
