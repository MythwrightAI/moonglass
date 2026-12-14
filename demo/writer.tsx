// The demo's Writer (from the palette): a page written in a plain editable box, standing in for an app's own editor,
// with the kit's menus at the caret as Mythwright's page editor has them (road step 9): `/` at the start of a line
// offers the blocks and turns the line into the one taken; words chosen bring the bar over them, Bold, Italic and
// Underline pressed where the words wear them, and Comment. Each block has its handle at its left (`+` adds a line with
// the menu open, the grip carries it or opens its menu), and Planner, another writer, has a caret and words chosen.

import { useEffect, useRef, useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import type { BlockOffer, Boxed } from '../src/core/writing.ts';
import { slashAsked } from '../src/core/writing.ts';
import { BlockHandle, BlockMenu, boxWithin, FormatBar, LiveCarets } from '../src/preact/index.ts';
import type { BarTool, HandleBlock, OtherWriter } from '../src/preact/index.ts';

/** What each block becomes: the element it is drawn as. */
const MADE: Record<string, () => HTMLElement> = {
  text: () => document.createElement('p'),
  h1: () => document.createElement('h1'),
  h2: () => document.createElement('h2'),
  h3: () => document.createElement('h3'),
  bullets: () => listOf('ul'),
  numbers: () => listOf('ol'),
  todo: () => listOf('ul', 'todo'),
  quote: () => document.createElement('blockquote'),
  code: () => document.createElement('pre'),
  divider: () => document.createElement('hr'),
};

function listOf(kind: 'ul' | 'ol', class_?: string): HTMLElement {
  const list = document.createElement(kind);
  if (class_) list.className = class_;
  list.append(document.createElement('li'));
  return list;
}

/** The block of the page the caret is in: the page's own child that holds it. */
function blockAt(page: HTMLElement, node: Node | null): HTMLElement | null {
  let at: Node | null = node;
  while (at && at.parentNode !== page) at = at.parentNode;
  return at instanceof HTMLElement ? at : null;
}

const boxOf = (rect: DOMRect): Boxed => ({ left: rect.left, top: rect.top, bottom: rect.bottom, right: rect.right });

function Writer({ app }: { app: MoonGlass }) {
  const page = useRef<HTMLDivElement>(null);
  const [asked, setAsked] = useState<{ typed: string; caret: Boxed } | null>(null);
  const [chosen, setChosen] = useState<Boxed | null>(null);
  const [marks, setMarks] = useState({ bold: false, italic: false, underline: false });
  // A `/…` put away by Esc is asked for no more until its line changes.
  const putAway = useRef<string | null>(null);
  const holder = useRef<HTMLDivElement>(null);
  const [blocks, setBlocks] = useState<HandleBlock[]>([]);
  const [caretBlock, setCaretBlock] = useState<string | null>(null);
  const [others, setOthers] = useState<OtherWriter[]>([]);
  const made = useRef(0);

  // Each block's span in the box the handle lies in, and Planner's caret and words, measured again as the page changes.
  const measure = () => {
    const held = page.current;
    const box = holder.current;
    if (!held || !box) return;
    const children = [...held.children] as HTMLElement[];
    for (const one of children) one.dataset.id ||= `b${++made.current}`;
    setBlocks(
      children.map((one) => {
        const at = boxWithin(one.getBoundingClientRect(), box);
        const first = document.createRange();
        first.selectNodeContents(one);
        const line = first.getClientRects()[0];
        return { id: one.dataset.id!, ...at, line: line ? { top: boxWithin(line, box).top, bottom: boxWithin(line, box).bottom } : undefined };
      }),
    );
    const words = [...held.querySelectorAll('p')].find((one) => one.textContent?.includes('bright light'))?.firstChild;
    if (!words) return setOthers([]);
    const from = (words.textContent ?? '').indexOf('bright light');
    const chosenRange = document.createRange();
    chosenRange.setStart(words, from);
    chosenRange.setEnd(words, from + 'bright light'.length);
    const caretRange = document.createRange();
    caretRange.setStart(words, from + 'bright light'.length);
    const caret = caretRange.getClientRects()[0] ?? chosenRange.getBoundingClientRect();
    setOthers([{ id: 'planner', name: 'Planner', colour: 'var(--mg-cat-2)', chosen: [...chosenRange.getClientRects()].map((one) => boxWithin(one, box)), caret: boxWithin(caret, box) }]);
  };

  const look = () => {
    const held = page.current;
    const range = getSelection()?.rangeCount ? getSelection()!.getRangeAt(0) : null;
    if (!held || !range || !held.contains(range.startContainer)) return (setAsked(null), setChosen(null));
    if (!range.collapsed && range.toString().trim()) {
      const rects = range.getClientRects();
      const first = rects[0] ?? range.getBoundingClientRect();
      const last = rects[rects.length - 1] ?? first;
      setChosen({ left: first.left, top: first.top, bottom: last.bottom });
      setMarks({ bold: document.queryCommandState('bold'), italic: document.queryCommandState('italic'), underline: document.queryCommandState('underline') });
      return setAsked(null);
    }
    setChosen(null);
    const block = blockAt(held, range.startContainer);
    setCaretBlock(block?.dataset.id ?? null);
    const before = block && (block.tagName === 'P' || block.tagName === 'DIV') ? (block.textContent ?? '').slice(0, range.startContainer === block ? 0 : range.startOffset) : null;
    const typed = before === null ? null : slashAsked(before);
    if (typed === null || putAway.current === before) {
      if (typed === null) putAway.current = null;
      return setAsked(null);
    }
    const rect = range.getClientRects()[0] ?? block!.getBoundingClientRect();
    setAsked({ typed, caret: boxOf(rect) });
  };

  useEffect(() => {
    // A new line is a paragraph, as a page's is.
    document.execCommand('defaultParagraphSeparator', false, 'p');
    document.addEventListener('selectionchange', look);
    const sized = new ResizeObserver(measure);
    if (page.current) sized.observe(page.current);
    measure();
    return () => {
      document.removeEventListener('selectionchange', look);
      sized.disconnect();
    };
  }, []);

  const pick = (block: BlockOffer) => {
    const held = page.current;
    const range = getSelection()?.getRangeAt(0);
    const line = held && range ? blockAt(held, range.startContainer) : null;
    if (!held || !line) return;
    const made = MADE[block.id]!();
    line.replaceWith(made);
    // The caret goes on in what was made; after a divider, in a line of its own.
    let into: HTMLElement = made.querySelector('li') ?? made;
    if (block.id === 'divider') {
      into = document.createElement('p');
      made.after(into);
    }
    into.append(document.createElement('br'));
    const caret = document.createRange();
    caret.setStart(into, 0);
    getSelection()?.removeAllRanges();
    getSelection()?.addRange(caret);
    setAsked(null);
    app.toasts.add(`Turned into ${block.label}`);
  };

  const tools: (BarTool | 'rule')[] = [
    { id: 'bold', label: 'Bold', face: <b>B</b>, pressed: marks.bold, keys: 'Ctrl+B' },
    { id: 'italic', label: 'Italic', face: <i style="font-family: serif">I</i>, pressed: marks.italic, keys: 'Ctrl+I' },
    { id: 'underline', label: 'Underline', face: <u>U</u>, pressed: marks.underline, keys: 'Ctrl+U' },
    'rule',
    { id: 'comment', label: 'Comment' },
  ];

  const caretIn = (line: HTMLElement, at: number) => {
    const caret = document.createRange();
    caret.setStart(line, at);
    page.current?.focus();
    getSelection()?.removeAllRanges();
    getSelection()?.addRange(caret);
  };
  const blockOf = (id: string) => page.current?.querySelector<HTMLElement>(`:scope > [data-id="${id}"]`) ?? null;

  return (
    <div class="demo-writer" ref={holder}>
      <div
        ref={page}
        class="demo-writer-page"
        contentEditable
        role="textbox"
        aria-multiline="true"
        aria-label="The body line's notes"
        spellcheck={false}
        onInput={() => (look(), measure())}
      >
        <h1>The body line's notes</h1>
        <p>The body line takes a painted shell and makes it a car in five stations.</p>
        <p>The paint check looks at every panel under a bright light.</p>
        <p>
          <br />
        </p>
      </div>
      <BlockHandle
        blocks={blocks}
        at={caretBlock}
        onAdd={(id) => {
          // A line under it with the `/` menu open there, as Mythwright's `+` does.
          const line = document.createElement('p');
          line.textContent = '/';
          blockOf(id)?.after(line);
          measure();
          caretIn(line.firstChild as HTMLElement, 1);
        }}
        onMenu={(id) => app.toasts.add(`The menu of block ${blocks.findIndex((one) => one.id === id) + 1}`)}
        onMove={(id, to) => {
          const held = page.current;
          const one = blockOf(id);
          if (!held || !one) return;
          one.remove();
          held.insertBefore(one, held.children[to] ?? null);
          measure();
        }}
      />
      <LiveCarets others={others} />
      <BlockMenu
        typed={asked?.typed ?? null}
        caret={asked?.caret ?? null}
        onPick={pick}
        onPutAway={() => {
          putAway.current = asked ? `/${asked.typed}` : null;
          setAsked(null);
        }}
      />
      <FormatBar
        words={chosen}
        tools={tools}
        onTool={(id) => {
          if (id === 'comment') return app.toasts.add('Comment on the words chosen');
          document.execCommand(id);
          look();
        }}
        onPutAway={() => setChosen(null)}
        onBack={() => page.current?.focus()}
      />
    </div>
  );
}

/** Registers the Writer, opened from the palette. */
export function addWriter(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.writer', name: 'Open view: Writer', paletteOnly: true, run: () => app.openView('writer') });
  app.views.add({ id: 'writer', title: 'Writer', glyph: 'page', home: 'main', body: { kind: 'custom', component: () => <Writer app={app} /> } });
}
