// The composer's bar as Mythwright's channels draw it (gap 100), pure: what is on it and in what order, what drops
// under "…" first as the bar narrows, what "…" then offers, and how the tools are grouped between rules. Attaching,
// Bold, the link, the bulleted list and Send never drop: with them a phone's width still has what is used most. Ask
// them to discuss, a second send, is the last to go, and going it is said short rather than drop. `preact/composerbar.tsx`
// measures and draws.

import type { FormatTool, LineKind } from './format.ts';
import { FORMAT_SAID, LINE_KINDS } from './format.ts';

/** A thing on the bar: a tool by its name, the kind of line's menu (`lines`), the emoji, widening, the second send. */
export type BarPart = Exclude<FormatTool, LineKind> | 'lines' | 'emoji' | 'widen' | 'discuss';

/** The bar's own order between attaching and the rule before Send. */
export const BAR_ORDER: readonly BarPart[] = ['emoji', 'bold', 'italic', 'underline', 'strike', 'lines', 'link', 'numbers', 'bullets', 'quote', 'code', 'codeblock', 'widen'];

/** What drops first as the bar narrows; what is not named here never drops. */
export const BAR_DROPS: readonly BarPart[] = ['codeblock', 'code', 'quote', 'numbers', 'lines', 'strike', 'underline', 'widen', 'italic', 'emoji', 'discuss'];

/** Every tool the bar offers, the kinds of line among them, when a composer asks for all (`tools: true`). */
export const BAR_TOOLS: readonly FormatTool[] = ['bold', 'italic', 'underline', 'strike', ...LINE_KINDS, 'link', 'numbers', 'bullets', 'quote', 'code', 'codeblock'];

/** What the bar calls the tools it names as Mythwright's classic composer does, and not as a page's tools are called (moonglass-203). */
const BAR_SAID: Partial<Record<FormatTool, string>> = { strike: 'Strikethrough', quote: 'Quotation', codeblock: 'Block of code' };

/** What a tool on the bar is called. */
export const barSaid = (tool: FormatTool): string => BAR_SAID[tool] ?? FORMAT_SAID[tool].name;

/** The groups the tools stand in, a rule between two that both have any: the marks and the kind of line, the link and the lists, quote and code. */
const GROUPS: readonly (readonly BarPart[])[] = [
  ['bold', 'italic', 'underline', 'strike', 'lines'],
  ['link', 'numbers', 'bullets'],
  ['quote', 'code', 'codeblock'],
];

/** What the bar has, in its order: the tools given (the kinds of line as one menu), the emoji, widening, the second send. */
export function barHas(tools: readonly FormatTool[], also: { emoji?: boolean; widen?: boolean; discuss?: boolean } = {}): BarPart[] {
  const has = BAR_ORDER.filter((one) => {
    if (one === 'emoji') return Boolean(also.emoji);
    if (one === 'widen') return Boolean(also.widen);
    if (one === 'lines') return tools.some((tool) => (LINE_KINDS as readonly string[]).includes(tool));
    return tools.includes(one as FormatTool);
  });
  return also.discuss ? [...has, 'discuss'] : has;
}

/** How many of the bar's things can drop at all. */
export const barDroppable = (has: readonly BarPart[]): number => BAR_DROPS.filter((one) => has.includes(one)).length;

/** What is off the bar once `count` have dropped, in the order they drop. */
export function barDropped(count: number, has: readonly BarPart[]): BarPart[] {
  return BAR_DROPS.filter((one) => has.includes(one)).slice(0, Math.max(0, count));
}

/** How many steps the bar can narrow by: its tools drawn closer, then each that can drop. */
export const barFolds = (has: readonly BarPart[]): number => barDroppable(has) + 1;

/** The bar `steps` narrower (moonglass-203): first its tools closer together, as a thread's are, and only then the least used off it. */
export function barFold(steps: number, has: readonly BarPart[]): { snug: boolean; dropped: BarPart[] } {
  return { snug: steps > 0, dropped: barDropped(steps - 1, has) };
}

/** What "…" offers of what dropped, in the bar's order: each kind of line the bar has as a line of its own; the second send never (it is said short). */
export function barMore(dropped: readonly BarPart[], tools: readonly FormatTool[]): (FormatTool | 'emoji' | 'widen')[] {
  return BAR_ORDER.filter((one) => dropped.includes(one)).flatMap((one) => (one === 'lines' ? LINE_KINDS.filter((kind) => tools.includes(kind)) : [one as FormatTool | 'emoji' | 'widen']));
}

/** The tools still on the bar, in their groups, empty groups left out: a rule stands between each two. */
export function barGroups(has: readonly BarPart[], dropped: readonly BarPart[]): BarPart[][] {
  return GROUPS.map((group) => group.filter((one) => has.includes(one) && !dropped.includes(one))).filter((group) => group.length > 0);
}
