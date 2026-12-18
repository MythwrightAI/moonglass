// The demo's Writer (from the palette): a page written in a plain editable box, standing in for an app's own editor,
// with the kit's menus at the caret as Mythwright's page editor has them (road step 9): `/` at the start of a line
// offers the blocks and turns the line into the one taken; words chosen bring the bar over them, Bold, Italic and
// Underline pressed where the words wear them, and Comment. Each block has its handle at its left (`+` adds a line with
// the menu open, the grip carries it or opens its menu), and Planner, another writer, has a caret and words chosen.
// The bar's Text colour, Background and Turn into open their menus, Link its box; the grip's menu is the kit's menu with
// a block's lines; the faces of the others stand at the page's head.

import { useEffect, useRef, useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import type { BlockOffer, Boxed } from '../src/core/writing.ts';
import type { InkSide, WordInk } from '../src/core/inks.ts';
import { blockMenuItems, inkMenu, turnMenu, wordInkOf } from '../src/core/inks.ts';
import type { MenuItem } from '../src/core/menu.ts';
import { slashAsked } from '../src/core/writing.ts';
import { BlockHandle, BlockMenu, boxWithin, FormatBar, Glyph, InkFace, LiveCarets, LiveFaces } from '../src/preact/index.ts';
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

/** What a block drawn as an element is, of what Turn into offers. */
const TURNED: Record<string, string> = { P: 'text', H1: 'h1', H2: 'h2', H3: 'h3', UL: 'bullets', OL: 'numbers', BLOCKQUOTE: 'quote', PRE: 'code' };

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

function Writer({ app, margin }: { app: MoonGlass; margin?: number }) {
  // Each page's own block menu: the Writer, the Narrow margin and the Tight margin may all be open.
  const menuId = margin === undefined ? 'writer.block' : `writer.block.${margin}`;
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
  const [inks, setInks] = useState<Record<InkSide, WordInk | null>>({ text: null, ground: null });
  const [line, setLine] = useState<string | null>(null);
  const [link, setLink] = useState<string | null>(null);
  // The words chosen as the link box opened, chosen again as it is sent: the box takes the caret meanwhile.
  const linking = useRef<Range | null>(null);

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
    // The bar's own box (where a link leads) holds the keys: the words stay chosen meanwhile.
    if (document.activeElement?.closest('.mg-format-bar')) return;
    if (!held || !range || !held.contains(range.startContainer)) return (setAsked(null), setChosen(null));
    if (!range.collapsed && range.toString().trim()) {
      const rects = range.getClientRects();
      const first = rects[0] ?? range.getBoundingClientRect();
      const last = rects[rects.length - 1] ?? first;
      setChosen({ left: first.left, top: first.top, bottom: last.bottom });
      setMarks({ bold: document.queryCommandState('bold'), italic: document.queryCommandState('italic'), underline: document.queryCommandState('underline') });
      const start = range.startContainer instanceof Element ? range.startContainer : range.startContainer.parentElement;
      const inked = (side: InkSide) => wordInkOf((start?.closest(`.mg-ink[data-side="${side}"]`) as HTMLElement | null)?.dataset.ink);
      setInks({ text: inked('text'), ground: inked('ground') });
      setLine(TURNED[blockAt(held, range.startContainer)?.tagName ?? ''] ?? null);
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
    // Words chosen before it listened (an effect runs after the page is drawn, late on a busy machine) are read now, not
    // missed until the next change.
    look();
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
    { id: 'link', label: 'Link', face: <Glyph name="link" /> },
    'rule',
    { id: 'color', label: 'Text colour', face: <InkFace side="text" ink={inks.text} />, menu: inkMenu('text', inks.text) },
    { id: 'bg', label: 'Background colour', face: <InkFace side="ground" ink={inks.ground} />, menu: inkMenu('ground', inks.ground) },
    'rule',
    { id: 'turn', label: 'Turn into', face: 'Turn into', menu: turnMenu(line) },
    'rule',
    { id: 'comment', label: 'Comment' },
  ];

  /** The words chosen put in a colour, or on one: wrapped in a span the page draws by the kit's inks. */
  const inkWords = (side: InkSide, ink: string) => {
    const range = getSelection()?.rangeCount ? getSelection()!.getRangeAt(0) : null;
    if (!range || range.collapsed) return;
    const words = range.extractContents();
    words.querySelectorAll(`.mg-ink[data-side="${side}"]`).forEach((one) => one.replaceWith(...one.childNodes));
    const span = document.createElement('span');
    span.className = 'mg-ink';
    span.dataset.side = side;
    if (ink) span.dataset.ink = ink;
    span.append(words);
    range.insertNode(span);
    const again = document.createRange();
    again.selectNodeContents(span);
    getSelection()?.removeAllRanges();
    getSelection()?.addRange(again);
    look();
  };
  /** The line the words are in turned into another block, its words kept. */
  const turnLine = (to: string) => {
    const held = page.current;
    const range = getSelection()?.rangeCount ? getSelection()!.getRangeAt(0) : null;
    const block = held && range ? blockAt(held, range.startContainer) : null;
    if (!block) return;
    const made = MADE[to]!();
    const into = made.querySelector('li') ?? made;
    into.append(...block.childNodes);
    made.dataset.id = block.dataset.id;
    block.replaceWith(made);
    const again = document.createRange();
    again.selectNodeContents(into);
    getSelection()?.removeAllRanges();
    getSelection()?.addRange(again);
    measure();
    look();
  };
  const tool = (id: string, line?: string) => {
    if (id === 'comment') return app.toasts.add('Comment on the words chosen');
    if (id === 'color' || id === 'bg') return inkWords(id === 'color' ? 'text' : 'ground', line ?? '');
    if (id === 'turn') return line && turnLine(line);
    if (id === 'link') {
      const range = getSelection()?.rangeCount ? getSelection()!.getRangeAt(0) : null;
      linking.current = range?.cloneRange() ?? null;
      return setLink((range?.startContainer.parentElement?.closest('a') as HTMLAnchorElement | null)?.getAttribute('href') ?? '');
    }
    document.execCommand(id);
    look();
  };
  const linked = (href: string) => {
    setLink(null);
    const range = linking.current;
    page.current?.focus();
    if (range) {
      getSelection()?.removeAllRanges();
      getSelection()?.addRange(range);
    }
    if (href.trim()) document.execCommand('createLink', false, href.trim());
    else document.execCommand('unlink');
    look();
  };

  // A block's menu: the kit's menu with a block's lines, each done here.
  useEffect(
    () =>
      app.menus.add({
        id: menuId,
        title: 'Block',
        items: (id) => {
          const held = page.current;
          const all = held ? ([...held.children] as HTMLElement[]) : [];
          const at = all.findIndex((one) => one.dataset.id === id);
          const block = all[at];
          if (!block) return [];
          const done = (item: MenuItem): MenuItem => {
            if (item.kind === 'separator' || item.kind === 'heading') return item;
            const run = () => {
              if (item.id.startsWith('turn:')) {
                const range = document.createRange();
                range.selectNodeContents(block);
                getSelection()?.removeAllRanges();
                getSelection()?.addRange(range);
                return turnLine(item.id.slice(5));
              }
              if (item.id === 'delete') block.remove();
              else if (item.id === 'duplicate') {
                const copy = block.cloneNode(true) as HTMLElement;
                delete copy.dataset.id;
                block.after(copy);
              }
              else if (item.id === 'up') block.previousElementSibling?.before(block);
              else if (item.id === 'down') block.nextElementSibling?.after(block);
              else if (item.id === 'comment') app.toasts.add('Comment on the block');
              measure();
            };
            return { ...item, run } as MenuItem;
          };
          return blockMenuItems({ kind: TURNED[block.tagName] ?? (block.tagName === 'HR' ? 'divider' : null), at, of: all.length, comments: true }).map(done);
        },
      }),
    [],
  );

  const caretIn = (line: HTMLElement, at: number) => {
    const caret = document.createRange();
    caret.setStart(line, at);
    page.current?.focus();
    getSelection()?.removeAllRanges();
    getSelection()?.addRange(caret);
  };
  const blockOf = (id: string) => page.current?.querySelector<HTMLElement>(`:scope > [data-id="${id}"]`) ?? null;

  return (
    <div class="demo-writer" ref={holder} style={margin === undefined ? undefined : { paddingLeft: `${margin}px` }}>
      <div class="demo-writer-head">
        <span>Notes</span>
        <LiveFaces
          faces={[
            { id: 'planner', name: 'Planner', colour: 'var(--mg-cat-2)', agent: true, said: 'Planner, an agent, is writing' },
            { id: 'ada', name: 'Ada Byron', colour: 'var(--mg-cat-1)', said: 'Ada Byron is reading' },
            { id: 'lin', name: 'Lin', colour: 'var(--mg-cat-4)', said: 'Lin is reading' },
          ]}
        />
      </div>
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
        room={margin}
        onAdd={(id) => {
          // A line under it with the `/` menu open there, as Mythwright's `+` does.
          const line = document.createElement('p');
          line.textContent = '/';
          blockOf(id)?.after(line);
          measure();
          caretIn(line.firstChild as HTMLElement, 1);
        }}
        onMenu={(id, grip) => {
          const at = grip.getBoundingClientRect();
          app.menus.show(menuId, { x: at.left, y: at.bottom + 2 }, id, grip.matches(':focus-visible'));
        }}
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
        onTool={tool}
        onPutAway={() => setChosen(null)}
        onBack={() => page.current?.focus()}
        link={link}
        onLink={linked}
        onLinkPutAway={() => {
          setLink(null);
          const range = linking.current;
          if (range) {
            getSelection()?.removeAllRanges();
            getSelection()?.addRange(range);
          }
        }}
      />
    </div>
  );
}

/** Registers the Writer, opened from the palette. */
export function addWriter(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.writer', name: 'Open view: Writer', paletteOnly: true, run: () => app.openView('writer') });
  app.views.add({ id: 'writer', title: 'Writer', glyph: 'page', home: 'main', body: { kind: 'custom', component: () => <Writer app={app} /> } });
  // The same page in a narrow margin (moonglass-94): its handle the grip alone, the room said by the app.
  app.commands.add({ id: 'view.open.narrow-margin', name: 'Open view: Narrow margin', paletteOnly: true, run: () => app.openView('narrow-margin') });
  app.views.add({ id: 'narrow-margin', title: 'Narrow margin', glyph: 'page', home: 'main', body: { kind: 'custom', component: () => <Writer app={app} margin={30} /> } });
  // And in a margin no wider than the grip (moonglass-187): the grip against the words.
  app.commands.add({ id: 'view.open.tight-margin', name: 'Open view: Tight margin', paletteOnly: true, run: () => app.openView('tight-margin') });
  app.views.add({ id: 'tight-margin', title: 'Tight margin', glyph: 'page', home: 'main', body: { kind: 'custom', component: () => <Writer app={app} margin={18} /> } });
}
