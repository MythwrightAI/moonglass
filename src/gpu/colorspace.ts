// The colour space a canvas is drawn in (moonglass-174): sRGB, as every canvas is unless asked, or display-p3 for a wide
// gamut picture (a photograph from a phone, a print proof) on a screen that shows it. An app asks for one, or for the
// screen's (`screen`: display-p3 where the screen says it shows that gamut, sRGB elsewhere); each rung's context is set
// to it (WebGPU's `configure`, WebGL2's `drawingBufferColorSpace`, the 2D canvas's `colorSpace`), and the device says
// the one the context took.

/** A colour space a canvas is drawn in. */
export type ColorSpace = 'srgb' | 'display-p3';

/** What an app asks for: a colour space, or the screen's. */
export type ColorSpaceAsk = ColorSpace | 'screen';

/** The colour space asked for, the screen's where it is `screen`: display-p3 only where the screen is wide (`wide`). */
export function colorSpaceFor(ask: ColorSpaceAsk | undefined, wide: boolean): ColorSpace {
  if (ask === 'screen') return wide ? 'display-p3' : 'srgb';
  return ask ?? 'srgb';
}

/** Whether the screen says it shows the display-p3 gamut. */
export function screenIsWide(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(color-gamut: p3)').matches;
}

/** A colour space a context says it took, as one of those the kit knows: sRGB for anything else. */
export const tookSpace = (said: unknown): ColorSpace => (said === 'display-p3' ? 'display-p3' : 'srgb');
