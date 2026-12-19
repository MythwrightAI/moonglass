// The drawings of a composer's tools as Mythwright's classic client draws them, shared by a channel's bar (composerbar.tsx), the
// box a card is described in (composertools.tsx) and a reply's (replybox.tsx).

import type { ComponentChildren } from 'preact';
import type { FormatTool } from '../core/format.ts';

/** A small drawing on the bar, on a 16 px square, as Mythwright's composer draws each. */
export const Mark = ({ d, size = 16, width = 1.4 }: { d: string; size?: number; width?: number }) => (
  <svg class="mg-composer-mark" width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width={width} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);

export const SMILE = 'M8 2.4a5.6 5.6 0 1 0 0 11.2a5.6 5.6 0 1 0 0-11.2zM5.6 9.3c1.3 1.5 3.5 1.5 4.8 0M6 6.3v.4M10 6.3v.4';
export const OPEN_OUT = 'M7 3.5H3.5v9h9V9M9.5 3.5h3v3M12.5 3.5L8 8';
const CLIP = 'M10.3 4.2 5.2 9.3a1.6 1.6 0 0 0 2.3 2.3l5.4-5.4a3 3 0 0 0-4.3-4.3L3.1 7.4a4.4 4.4 0 0 0 6.2 6.2l4.1-4.1';

/** The clip that attaches, drawn as Mythwright's (14 px). */
export const ClipMark = () => <Mark d={CLIP} size={14} width={1.3} />;

/** Each tool on the bar: a letter, or a drawing. */
export const MARKS: Partial<Record<FormatTool, ComponentChildren>> = {
  bold: <b>B</b>,
  italic: <i>I</i>,
  underline: <u>U</u>,
  strike: <s>S</s>,
  link: <Mark d="M6.8 9.2a2.6 2.6 0 0 0 3.7 0l2-2a2.6 2.6 0 0 0-3.7-3.7l-.7.7M9.2 6.8a2.6 2.6 0 0 0-3.7 0l-2 2a2.6 2.6 0 0 0 3.7 3.7l.7-.7" />,
  numbers: <Mark d="M7 4h6.5M7 8h6.5M7 12h6.5M2.6 3.2l1-.6v3M2.4 10.4c.3-.5 1.7-.6 1.7.3 0 .7-1.7 1.3-1.7 2.1h1.8" />,
  bullets: <Mark d="M7 4h6.5M7 8h6.5M7 12h6.5M3.3 4h.01M3.3 8h.01M3.3 12h.01" />,
  quote: <Mark d="M2.75 3v10M6.25 4.5h7M6.25 8h7M6.25 11.5h4.5" />,
  code: <Mark d="m5.2 4.5-3.4 3.5 3.4 3.5M10.8 4.5l3.4 3.5-3.4 3.5M9 3l-2 10" />,
  codeblock: <Mark d="M3.8 2.5h8.4a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H3.8a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2zM6.4 6.2l-1.9 1.8 1.9 1.8M9.6 6.2l1.9 1.8-1.9 1.8" />,
};
