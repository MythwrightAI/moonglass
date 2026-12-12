// A tab dragged to another group or an edge. The tab follows the pointer as a ghost; where it would land is shown
// over the group under it, once a frame; let go, the dock is told once (`core/dock.ts`'s `move`). Escape calls it off.

import type { MoonGlass } from '../core/app.ts';
import type { Zone } from '../core/dock.ts';
import { move } from '../core/dock.ts';

/** How far a pointer moves before a press on a tab becomes a drag. */
const SLOP = 5;
/** How far into a group from an edge a drop splits it, of its width or height. */
const EDGE = 0.25;

let droppedAt = -Infinity;

/** Whether a tab was just dropped: the click that follows a drag is not a press of the tab. */
export const justDropped = (): boolean => performance.now() - droppedAt < 250;

interface Landing {
  group: string;
  zone: Zone;
  index?: number;
  /** A line among the tabs, not an area of the group. */
  line?: boolean;
  box: { left: number; top: number; width: number; height: number };
}

function landingAt(x: number, y: number): Landing | null {
  const under = document.elementFromPoint(x, y);
  const holder = under?.closest<HTMLElement>('[data-group]');
  if (!holder) return null;
  const group = holder.dataset.group!;
  const strip = holder.querySelector<HTMLElement>('.mg-tabs')!;
  const stripBox = strip.getBoundingClientRect();
  if (y <= stripBox.bottom) {
    const tabs = [...strip.querySelectorAll<HTMLElement>('[role="tab"]')];
    const index = tabs.filter((tab) => {
      const box = tab.getBoundingClientRect();
      return box.left + box.width / 2 < x;
    }).length;
    // A line where the tab will land, between the tabs it falls between.
    const beside = tabs[index]?.getBoundingClientRect();
    const after = tabs[index - 1]?.getBoundingClientRect();
    const lineX = beside ? beside.left : after ? after.right : stripBox.left + 4;
    return { group, zone: 'center', index, line: true, box: { left: lineX - 1, top: stripBox.top + 5, width: 2, height: stripBox.height - 10 } };
  }
  const body = holder.querySelector<HTMLElement>('.mg-body')!.getBoundingClientRect();
  const fx = (x - body.left) / body.width;
  const fy = (y - body.top) / body.height;
  const near = [
    ['left', fx],
    ['right', 1 - fx],
    ['top', fy],
    ['bottom', 1 - fy],
  ] as const;
  const [side, by] = [...near].sort((a, b) => a[1] - b[1])[0]!;
  const zone: Zone = by < EDGE ? side : 'center';
  const box = { left: body.left, top: body.top, width: body.width, height: body.height };
  if (zone === 'left' || zone === 'right') box.width /= 2;
  if (zone === 'right') box.left += box.width;
  if (zone === 'top' || zone === 'bottom') box.height /= 2;
  if (zone === 'bottom') box.top += box.height;
  return { group, zone, box };
}

/** Starts watching a press on a tab; it becomes a drag once the pointer has moved far enough. */
export function pressTab(app: MoonGlass, view: string, title: string, event: PointerEvent): void {
  if (event.button !== 0) return;
  const startX = event.clientX;
  const startY = event.clientY;
  let ghost: HTMLElement | null = null;
  let shade: HTMLElement | null = null;
  let landing: Landing | null = null;
  let asked: number | null = null;
  let last = { x: startX, y: startY };

  const draw = () => {
    asked = null;
    if (!ghost || !shade) return;
    ghost.style.transform = `translate(${last.x + 12}px, ${last.y + 8}px)`;
    landing = landingAt(last.x, last.y);
    shade.hidden = !landing;
    if (landing) {
      const { left, top, width, height } = landing.box;
      shade.style.transform = `translate(${left}px, ${top}px)`;
      shade.style.width = `${width}px`;
      shade.style.height = `${height}px`;
      shade.dataset.zone = landing.line ? 'line' : landing.zone;
    }
  };
  const begin = () => {
    ghost = document.createElement('div');
    ghost.className = 'mg-tab-ghost';
    ghost.textContent = title;
    shade = document.createElement('div');
    shade.className = 'mg-drop';
    shade.hidden = true;
    document.body.append(shade, ghost);
    document.documentElement.classList.add('mg-tab-held');
  };
  const onMove = (moved: PointerEvent) => {
    last = { x: moved.clientX, y: moved.clientY };
    if (!ghost && Math.hypot(last.x - startX, last.y - startY) < SLOP) return;
    if (!ghost) begin();
    if (asked === null) asked = requestAnimationFrame(draw);
  };
  const end = (land: boolean) => {
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('keydown', onKey, true);
    if (asked !== null) cancelAnimationFrame(asked);
    const dragged = ghost !== null;
    ghost?.remove();
    shade?.remove();
    document.documentElement.classList.remove('mg-tab-held');
    if (dragged) droppedAt = performance.now();
    if (land && dragged) {
      const at = landingAt(last.x, last.y);
      if (at) app.setDock((was) => move(was, view, at.group, at.zone, at.index));
    }
  };
  const onUp = () => end(true);
  const onKey = (key: KeyboardEvent) => {
    if (key.key !== 'Escape') return;
    key.preventDefault();
    key.stopPropagation();
    end(false);
  };
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('keydown', onKey, true);
}
