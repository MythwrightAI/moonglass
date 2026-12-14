// Colours of an app's own (gap 146): a theme somebody made of eight colours, worn over the look in use as Mythwright's
// client wears one of its own. Its grounds, lines and inks are worked out from the eight as Mythwright's `listOf` works
// them out, then said as the kit's variables, so every part drawn by a look of Mythwright's (its sizes, corners and room)
// is drawn in these colours. The app says which of a theme's two versions is worn (dark or light); the kit wears what it
// is handed. Pure: the arithmetic and the refusal, with their cases (`test/owncolours.test.ts`).

/** The eight colours a theme of one's own is made of, each written `#rrggbb`. */
export interface OwnColours {
  ground: string;
  text: string;
  accent: string;
  ok: string;
  bad: string;
  info: string;
  /** What an agent's name is drawn in, and a record's. */
  agent: string;
  card: string;
}

export const OWN_COLOUR_NAMES: readonly (keyof OwnColours)[] = ['ground', 'text', 'accent', 'ok', 'bad', 'info', 'agent', 'card'];

const HEX = /^#[0-9a-f]{6}$/i;
const parts = (hex: string): [number, number, number] => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)) as [number, number, number];
const hexOf = (rgb: readonly number[]) => `#${rgb.map((part) => Math.round(Math.min(255, Math.max(0, part))).toString(16).padStart(2, '0')).join('')}`;

/** One colour moved towards another: by nothing it is itself, by 1 the other. */
export function mixed(from: string, to: string, by: number): string {
  const [a, b] = [parts(from), parts(to)];
  return hexOf(a.map((part, at) => part + (b[at]! - part) * by));
}

/** How light a colour is to the eye, from 0 to 1. */
export function lightnessOf(colour: string): number {
  const [r, g, b] = parts(colour).map((part) => {
    const share = part / 255;
    return share <= 0.03928 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

/** How far apart two colours are to the eye: 1 for the same, 21 for black and white. */
export function contrastOf(one: string, other: string): number {
  const [low, high] = [lightnessOf(one), lightnessOf(other)].sort((a, b) => a - b);
  return (high! + 0.05) / (low! + 0.05);
}

const soft = (colour: string, by: number) => `rgba(${parts(colour).join(', ')}, ${by})`;

/** Why these colours would not make a theme that can be read, in a sentence; null where they would. */
export function unreadableColours(colours: Partial<OwnColours> | null | undefined): string | null {
  if (!colours || typeof colours !== 'object') return `A theme's colours are eight: ${OWN_COLOUR_NAMES.join(', ')}.`;
  for (const name of OWN_COLOUR_NAMES) {
    const one = colours[name];
    if (typeof one !== 'string' || !HEX.test(one)) return `The ${name} colour is not one: write it as #rrggbb.`;
  }
  return contrastOf(colours.ground!, colours.text!) < 4.5 ? 'The text is too near the ground to be read on it: make one lighter or the other darker.' : null;
}

/**
 * The kit's variables for a theme of one's own, worked out from its eight colours as Mythwright's client works out its
 * list: the grounds a step at a time towards the text, the lines and inks between them, what is written on the accent
 * read against it, the chart's and the tints' colours from the eight. Every variable a look of Mythwright's says of its
 * colours is said, so nothing of the look underneath shows through.
 */
export function ownColourList(colours: OwnColours): Record<string, string> {
  const { ground, text, accent, ok, bad, info, agent, card } = colours;
  const dark = lightnessOf(ground) < 0.35;
  const bg1 = mixed(ground, text, 0.04);
  const bg2 = mixed(ground, text, 0.075);
  const bg3 = mixed(ground, text, 0.13);
  const faint = mixed(text, ground, 0.55);
  const unread = dark ? '#f28c38' : '#d4660f';
  const warn = dark ? '#d6b23e' : '#8a6d00';
  const depth = dark ? 'rgba(0, 0, 0, 0.3)' : 'rgba(0, 0, 0, 0.12)';
  const deep = dark ? 'rgba(0, 0, 0, 0.45)' : 'rgba(0, 0, 0, 0.18)';
  return {
    '--mg-bg': ground,
    '--mg-bg-2': dark ? mixed(ground, text, 0.06) : mixed(ground, '#ffffff', 0.6),
    '--mg-panel': bg1,
    '--mg-panel-solid': bg1,
    '--mg-raised': bg2,
    '--mg-raised-solid': bg2,
    '--mg-line': mixed(ground, text, 0.11),
    '--mg-line-strong': mixed(ground, text, 0.21),
    '--mg-switch-off': bg3,
    '--mg-text': text,
    '--mg-dim': mixed(text, ground, 0.3),
    '--mg-faint': faint,
    '--mg-accent': accent,
    '--mg-accent-2': accent,
    '--mg-accent-ink': lightnessOf(accent) > 0.3 ? mixed(accent, '#000000', 0.88) : mixed(accent, '#ffffff', 0.92),
    '--mg-link': agent,
    '--mg-record': agent,
    '--mg-agent': agent,
    '--mg-info': info,
    '--mg-card': card,
    '--mg-ember': unread,
    '--mg-go': ok,
    '--mg-good': ok,
    '--mg-error': bad,
    '--mg-warn': warn,
    '--mg-hover': soft(text, 0.05),
    '--mg-row-line': soft(text, 0.06),
    '--mg-own-row-chosen': soft(accent, dark ? 0.13 : 0.1),
    '--mg-cat-1': info,
    '--mg-cat-2': unread,
    '--mg-cat-3': agent,
    '--mg-cat-4': ok,
    '--mg-cat-5': card,
    '--mg-cat-6': bad,
    '--mg-cat-7': accent,
    '--mg-cat-8': warn,
    '--mg-tint-red': bad,
    '--mg-tint-orange': unread,
    '--mg-tint-yellow': card,
    '--mg-tint-green': ok,
    '--mg-tint-teal': info,
    '--mg-tint-blue': info,
    '--mg-tint-violet': agent,
    '--mg-tint-grey': faint,
    '--look-glass': bg1,
    '--look-glass-reduced': bg1,
    '--look-depth': `0 8px 24px ${depth}`,
    '--look-focus-depth': `0 12px 40px ${deep}`,
    '--look-focus-border': soft(accent, 0.35),
    '--look-control': bg2,
    '--look-palette': bg2,
    '--look-palette-depth': `0 12px 40px ${deep}`,
    '--look-head': bg1,
    '--look-drawer': bg1,
    '--look-drawer-reduced': bg1,
    '--look-drawer-depth': `0 12px 40px ${deep}`,
    'color-scheme': dark ? 'dark' : 'light',
  };
}
