/** RGBA pixels, 8 bits each. */
export interface Picture {
  width: number;
  height: number;
  data: Uint8Array;
}
export function readPng(buffer: Buffer): Picture;
export function writePng(picture: Picture): Buffer;
