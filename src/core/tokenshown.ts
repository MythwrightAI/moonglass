// A design token's value as a table draws it (gap 130, Mythwright's design tokens): what each kind is drawn as, in plain
// values. The binding (`TokenValue`) draws it; these are its rules, tested alone.

/** What a value is drawn as: a colour's swatch, a length's bar, a radius's corner, a family or weight in itself, a type
 *  style's sample, a shadow, a curve, or only its words. */
export type TokenShownKind = 'colour' | 'length' | 'radius' | 'font' | 'weight' | 'type' | 'shadow' | 'curve' | 'words';

export const TOKEN_KINDS: readonly TokenShownKind[] = ['colour', 'length', 'radius', 'font', 'weight', 'type', 'shadow', 'curve', 'words'];

/** A cubic Bézier's four numbers, where `value` is one: four finite numbers, the first and third from 0 to 1. */
export function curveOf(value: unknown): [number, number, number, number] | null {
  if (!Array.isArray(value) || value.length !== 4) return null;
  const four = value.map(Number);
  if (four.some((one) => !Number.isFinite(one))) return null;
  const [x1, y1, x2, y2] = four as [number, number, number, number];
  return x1 < 0 || x1 > 1 || x2 < 0 || x2 > 1 ? null : [x1, y1, x2, y2];
}

/** A curve's path in a unit box with y going down, from (0, 1) to (1, 0), as an SVG draws it. */
export function curvePath([x1, y1, x2, y2]: readonly [number, number, number, number]): string {
  const at = (n: number) => String(Math.round(n * 1000) / 1000);
  return `M0 1C${at(x1)} ${at(1 - y1)} ${at(x2)} ${at(1 - y2)} 1 0`;
}

/** A length's bar: as long as the length, and no longer than `most` px. */
export const barWidth = (css: string, most = 96): string => `min(${css}, ${most}px)`;
