import type { Picture } from './png.mjs';
export function colourDelta(a: Uint8Array, i: number, b: Uint8Array, j: number, brightness?: boolean): number;
export function antialiased(a: Uint8Array, b: Uint8Array, width: number, height: number, x: number, y: number): boolean;
export function compareImages(a: Picture, b: Picture, ask?: { threshold?: number }): { differ: number; antialiasing: number; diff: Picture };
