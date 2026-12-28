/** The column of + at the end of a table whose columns fill its width. */
const ADD = 40;
/** The column of a row's menu at its end. */
export const MENU = 36;
/** Each of a row's icon buttons at its end, and the room round them (gap 59). */
const TOOL = 28;
const TOOLS_ROOM = 8;

/** The columns' template and width: the numbers where shown, each field, then what fills the width, + and a row's tools and menu. */
export interface Laid {
  number: number;
  fill: boolean;
  add: boolean;
  tools: number;
  menu: boolean;
  /** The tools and menu held at the right edge, under a head of their own (gap 68). */
  pinned: boolean;
}
export const toolsWidth = (laid: Laid) => (laid.tools ? laid.tools * TOOL + TOOLS_ROOM : 0);
/** How much of the table's right edge is held there over the columns: the + and, where pinned, the tools and menu. */
export const heldRight = (laid: Laid) => (laid.add ? ADD : 0) + (laid.pinned ? toolsWidth(laid) + (laid.menu ? MENU : 0) : 0);
export const columnsOf = (widths: readonly number[], laid: Laid) =>
  [laid.number ? `${laid.number}px` : '', ...widths.map((one) => `${one}px`), laid.fill ? 'minmax(0, 1fr)' : '', laid.add ? `${ADD}px` : '', laid.tools ? `${toolsWidth(laid)}px` : '', laid.menu ? `${MENU}px` : ''].filter(Boolean).join(' ');
export const besidesOf = (laid: Laid) => laid.number + (laid.add ? ADD : 0) + toolsWidth(laid) + (laid.menu ? MENU : 0);
export const widthOf = (widths: readonly number[], laid: Laid) => {
  const px = besidesOf(laid) + widths.reduce((a, b) => a + b, 0);
  return laid.fill ? `max(100%, ${px}px)` : `${px}px`;
};
