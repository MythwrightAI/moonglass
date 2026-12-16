// Printing a view as it is seen, and labels on paper's sizes (moonglass-165). `printElement` prints one element of the page and
// nothing round it: a copy of it, as wide as it is seen and made smaller only where the paper is narrower, its canvases' pictures
// and its boxes' words with it, in the look's own colours (or the light one, for paper), on the paper and the margin asked. The
// copy stands only while the browser prints, and is gone after. `LabelSheet` lays things on sheets several to a page, each at its
// size in millimetres, seen as the pages they print as, and prints them.
//
//   await printElement(view, { paper: 'a4', orientation: 'landscape' });
//   <LabelSheet items={parts} label={{ width: 63.5, height: 38.1 }} gap={{ x: 2.5, y: 0 }} draw={(part) => <PartLabel part={part} />} />

import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Orientation } from '../core/print.ts';
import { labelAt, labelsLaid, MM, pageRule, pagesOf, paperOf, printScale, sheetOf } from '../core/print.ts';

export interface PrintOptions {
  /** The paper by its id (`a4`, `letter`, …); A4 where none is said. */
  paper?: string;
  orientation?: Orientation;
  /** Round what is printed, in millimetres. */
  margin?: number;
  /** As it is seen, in the look worn now (the usual), or in its light one, as paper is light. */
  look?: 'seen' | 'light';
  /** Drawn at its size, larger than the paper or not, as labels in millimetres are. */
  asIs?: boolean;
  /** What prints once the copy stands: the browser's own, as the usual. Handed a promise's ending, it is waited for. */
  print?: () => void | Promise<void>;
}

const frame = () => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())));

/** A copy of an element as it is now: what its canvases show and what its boxes hold come with it. */
function copyOf(element: HTMLElement): HTMLElement {
  const copy = element.cloneNode(true) as HTMLElement;
  const [from, to] = [element.querySelectorAll('canvas'), copy.querySelectorAll('canvas')];
  from.forEach((canvas, n) => {
    const picture = to[n]!;
    try {
      picture.getContext('2d')?.drawImage(canvas, 0, 0);
    } catch {
      // A canvas another context holds is printed as it is copied: empty.
    }
  });
  const [boxes, copied] = [element.querySelectorAll('textarea, input, select'), copy.querySelectorAll('textarea, input, select')];
  boxes.forEach((box, n) => {
    const into = copied[n] as HTMLInputElement;
    if (box instanceof HTMLTextAreaElement) into.textContent = box.value;
    else if (box instanceof HTMLInputElement && (box.type === 'checkbox' || box.type === 'radio')) into.toggleAttribute('checked', box.checked);
    else into.setAttribute('value', (box as HTMLInputElement).value);
  });
  return copy;
}

/** The colour an element is seen on: its own ground, or the first of what it stands in that has one. */
function groundOf(element: HTMLElement): string {
  for (let at: Element | null = element; at; at = at.parentElement) {
    const ground = getComputedStyle(at).backgroundColor;
    if (ground && ground !== 'transparent' && !/rgba\(.*,\s*0\)$/.test(ground)) return ground;
  }
  return getComputedStyle(document.body).backgroundColor;
}

/**
 * Prints one element of the page as it is seen, and nothing round it, on the paper and margin asked.
 * @part
 * @also print, print a view, print a page, save as PDF, print what is on screen, paper size
 * @use await printElement(element, { paper: 'letter' })
 */
export async function printElement(element: HTMLElement, { paper: asked = 'a4', orientation = 'portrait', margin = 10, look = 'seen', asIs = false, print }: PrintOptions = {}): Promise<void> {
  const paper = paperOf(asked) ?? paperOf('a4')!;
  const root = document.documentElement;
  const wasLight = root.hasAttribute('data-light');
  const { width } = element.getBoundingClientRect();
  if (look === 'light' && !wasLight) {
    root.setAttribute('data-light', '');
    // What draws itself in the look's colours draws again before it is copied.
    await frame();
  }
  const held = document.createElement('div');
  held.className = 'mg-printing';
  const copy = copyOf(element);
  // Away from what it stood in, it keeps the words' ink and type and the ground it was seen on.
  const seen = getComputedStyle(element);
  Object.assign(copy.style, { color: seen.color, fontFamily: seen.fontFamily, fontSize: seen.fontSize, lineHeight: seen.lineHeight, background: groundOf(element) });
  if (asIs) copy.style.zoom = '1';
  else Object.assign(copy.style, { width: `${width}px`, maxWidth: 'none', zoom: String(printScale(width, paper, orientation, margin)) });
  held.append(copy);
  const rule = document.createElement('style');
  rule.textContent = pageRule(paper, orientation, margin);
  document.head.append(rule);
  document.body.append(held);
  root.setAttribute('data-printing', '');
  try {
    await frame();
    await (print ?? (() => window.print()))();
  } finally {
    held.remove();
    rule.remove();
    root.removeAttribute('data-printing');
    if (look === 'light' && !wasLight) root.removeAttribute('data-light');
  }
}

export interface LabelSheetProps<T> {
  /** What a label is made for, one each. */
  items: readonly T[];
  /** A label's size, in millimetres. */
  label: { width: number; height: number };
  /** Between labels across and down, in millimetres. */
  gap?: { x: number; y: number };
  /** The least room at the sheet's edges, in millimetres. */
  margin?: number;
  /** The paper by its id; A4 where none is said. */
  paper?: string;
  orientation?: Orientation;
  /** What stands on one label. */
  draw: (item: T, index: number) => ComponentChildren;
  /** A label's name, for those who cannot see it. */
  name?: (item: T, index: number) => string;
  /** What the sheets are, for those who cannot see them. */
  title?: string;
}

/**
 * Labels laid on sheets of paper several to a page, seen as the pages they print as, and printed.
 * @also print labels, several to a page, label sheet, stickers, name badges, print on paper sizes
 */
export function LabelSheet<T>({ items, label, gap = { x: 0, y: 0 }, margin = 0, paper: asked = 'a4', orientation = 'portrait', draw, name, title = 'Labels' }: LabelSheetProps<T>) {
  const paper = paperOf(asked) ?? paperOf('a4')!;
  const sheet = sheetOf(paper, orientation);
  const laid = labelsLaid(sheet, label, gap, margin);
  const pages = pagesOf(items, laid.perPage);
  const room = useRef<HTMLDivElement>(null);
  const sheets = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  useLayoutEffect(() => {
    const box = room.current!;
    const measure = () => setScale(Math.min(1, box.clientWidth / (sheet.width * MM)));
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(box);
    return () => watch.disconnect();
  }, [sheet.width]);
  const said = `${items.length} ${items.length === 1 ? 'label' : 'labels'} on ${pages.length} ${pages.length === 1 ? 'page' : 'pages'} of ${paper.name}, ${laid.perPage} to a page`;
  return (
    <div class="mg-labelsheet" role="group" aria-label={title}>
      <div class="mg-labelsheet-bar">
        <span class="mg-labelsheet-said">{said}</span>
        <button type="button" class="mg-button" onClick={() => sheets.current && void printElement(sheets.current, { paper: paper.id, orientation, margin: 0, look: 'light', asIs: true })}>
          Print
        </button>
      </div>
      <div ref={room} class="mg-labelsheet-room">
        <div ref={sheets} class="mg-labelsheet-pages" style={{ zoom: String(scale) }}>
          {pages.map((page, at) => (
            <div key={at} class="mg-labelsheet-page" role="list" aria-label={`Page ${at + 1} of ${pages.length}`} style={{ width: `${sheet.width}mm`, height: `${sheet.height}mm` }}>
              {page.map((item, n) => {
                const { left, top } = labelAt(n, laid, label, gap);
                const index = at * laid.perPage + n;
                return (
                  <div key={index} class="mg-labelsheet-label" role="listitem" aria-label={name?.(item, index)} style={{ left: `${left}mm`, top: `${top}mm`, width: `${label.width}mm`, height: `${label.height}mm` }}>
                    {draw(item, index)}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
