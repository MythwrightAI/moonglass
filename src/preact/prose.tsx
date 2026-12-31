// Rendered Markdown in the kit's type (decision 0062): headings, lists and task items, code with a plain highlighter
// and Copy, tables, quotes, links, images and footnotes. It draws the plain values `parseMarkdown` reads, element by
// element, so nothing written in the text becomes markup: HTML stays text but for `<sub>` and `<sup>`, read as marks
// (decision 0219), a link leads only where a page may follow it, and an image is fetched only where the app resolves it
// (`resolveImage`); without it, its words stand in.

import { Glyph } from './glyphs.tsx';
import type { ComponentChildren, JSX } from 'preact';
import { Component } from 'preact';
import { useContext, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { fenceTokens, type CodeLanguage } from '../core/language.ts';
import { loadableImage } from '../core/inline.ts';
import { markOwnWords } from '../core/ownwords.ts';
import type { CardRun } from '../core/linkcards.ts';
import { cardRuns } from '../core/linkcards.ts';
import type { Block, Inline, MarkdownDocument, MarkMatcher } from '../core/markdown.ts';
import { contentsOf, marked, parseMarkdown, plainOf } from '../core/markdown.ts';
import { tooltip } from '../core/tooltip.ts';
import type { LinkCardProps } from './linkcard.tsx';
import { LinkCard, LinkFeed } from './linkcard.tsx';
import { Presence } from './presence.tsx';
import { PlacesContext, ProsePlace } from './proseplaces.tsx';
import { SiteMark } from './sitemark.tsx';
import type { ChartsKept } from './writtentable.tsx';
import { WrittenTable } from './writtentable.tsx';

export interface ProseProps {
  /** Languages matched by their fence names. */
  languages?: readonly CodeLanguage[];
  /** The Markdown, read here; or `doc`, read already. */
  source?: string;
  doc?: MarkdownDocument;
  /** Leave out blocks made entirely of HTML comments. By default they are shown as text. */
  hideComments?: boolean;
  /**
   * Where an image is had: an address the page may load (the app's own, a `blob:`, a picture's `data:`), or null for
   * its words to stand in. Without it no image is fetched.
   */
  resolveImage?: (src: string, alt: string) => string | null;
  /** What the anchors begin with, so two documents on one page keep apart; by default `prose`. */
  id?: string;
  /** Told a task item ticked or unticked, by its place among the document's tasks; without it they are only shown. */
  onTask?: (index: number, done: boolean) => void;
  /** Told a link is followed, before the page follows it; true where the app went there itself. */
  onLink?: (href: string, event: MouseEvent) => boolean | void;
  /** How a code block's text is copied; by default the clipboard. */
  copy?: (text: string) => Promise<void> | void;
  /**
   * Marks the app draws in the words (decision 0071): what each matches, and the element it is drawn as (a mention's
   * chip, a card's link). Its match is given as words; it is drawn as an element, never as HTML.
   */
  marks?: readonly ProseMark[];
  /**
   * Links the app draws itself (gap 310): handed each link and Prose's own drawing of it, it answers elements in its place
   * (a library's mark before that drawing, a mention's chip) or null for Prose's own. A link written `@[words](address)` is
   * said to be a mention, and its `@` goes with it where the app draws it. Never HTML; one that throws is Prose's own.
   */
  links?: (link: ProseLink, drawn: ComponentChildren) => ComponentChildren | null;
  /**
   * Links alone on their lines drawn as cards (moonglass-178): asked each link that is a paragraph of its own, or one of a
   * paragraph of links with a line break between each, it answers what its card says, or null for the link as it is written.
   * Cards that follow one another are one feed. A card with no `onOpen` tells `onLink`. A page's own block comes first.
   */
  linkCards?: (link: ProseLink) => LinkCardProps | null;
  /**
   * A mark before each link to a website (moonglass-212), as Mythwright's pages have it: the site's own icon where this
   * answers an address the page may load, a globe where it answers none or the icon does not come; `true` for a globe before
   * each. Nothing is fetched that the app did not name. It stands in place of the token `prose-away-mark`'s.
   */
  sites?: true | ((href: string) => string | null);
  /**
   * Its tables and its code plain (moonglass-212), as a channel draws them: a table ruled over, under its head and at its
   * foot, its head with no ground, the line's own ink between its rows; code in one ink on one quiet ground.
   */
  plain?: boolean;
  /** Lines closer together, no rule under a heading, the words the full width, as a message list draws them. */
  compact?: boolean;
  /**
   * `page`: the document as the page it is published as (gap 90), on the page's own ground in its own column and type,
   * light or dark as the system says (`page-scheme`); its measures are the `page-` tokens. `article` (gap 144): an
   * article read beside its page, as Mythwright's drawer reads one: words at 13 px on 1.6, 12 px apart, headings at 600
   * on 1.3 (a second level 18 px, a third 16, a fourth 15), 18 px over and 8 under them, no rule. The usual is the kit's.
   */
  look?: 'kit' | 'page' | 'article';
  /**
   * A page under this one written into its words (decision 0079): a paragraph that is one link the app knows as a page
   * is drawn as a block of its own, the page's icon and its title as the app says it is now, followed as any link is.
   */
  pageBlock?: (href: string) => { title: string; icon?: ComponentChildren } | null;
  /** "New page" under the last page block, for whoever may write; without it, none. */
  onNewPage?: () => void;
  newPageLabel?: string;
  /**
   * "New page" as a line under the pages (the usual), or a quiet button as Mythwright's page list has it (gap 202), its
   * words "+ New page" as Mythwright writes them on the line of its words (gap 236).
   */
  newPageLook?: 'line' | 'button';
  /** Where "New page" stands: under the last page block (the usual), or after everything the page says (gap 236). */
  newPageAt?: 'pages' | 'end';
  /**
   * Fenced blocks the app draws itself (moonglass-125), by the fence's language (` ```diagram `): a diagram, a model, a
   * block that runs. Each is handed the block's words and drawn in its place as elements, never as HTML; one that answers
   * `null`, or fails as it draws, leaves the block to Prose's own code drawing, a failure said under it.
   */
  fences?: Readonly<Record<string, ProseFence>>;
  /**
   * A quiet Chart beside a table that has a column of numbers (moonglass-170): its reader, and nobody else, sees it drawn in
   * the table's place. Where that is remembered (`keptStore()`, or the app's own), or true for until the page is left.
   */
  charts?: ChartsKept | true;
  class?: string;
}

/**
 * What draws a fenced block of one language: its words in, elements out, or `null` for Prose's own code drawing. `code` is
 * that drawing, for an app that puts something of its own beside it (a block's Run under its code, `CodeRun`).
 */
export type ProseFence = (block: { lang: string; text: string; index: number; code: ComponentChildren }) => ComponentChildren | null;

/** A link as Prose hands it to the app: where it goes, its title, its words as written, and whether an `@` stands before it. */
export interface ProseLink {
  href: string;
  title?: string;
  words: string;
  mention: boolean;
}

export interface ProseMark extends MarkMatcher {
  draw: (match: readonly string[]) => ComponentChildren;
}

interface Drawing {
  props: ProseProps;
  prefix: string;
  tasks: number;
  /** How many quotes and lists stand round what is being drawn. */
  depth: number;
  /** How many fenced blocks the app has drawn so far, each's index. */
  fenced: number;
  /** How many times each footnote has been referred to so far, for each reference's own anchor. */
  refs: Map<string, number>;
  numbers: Map<string, number>;
  /** Whether a part round the page stands things among its words (`ProsePlace`). */
  places: boolean;
}

/** A link inside the page goes to its anchor without changing the address, the keyboard with it. */
function inPage(event: MouseEvent, id: string): void {
  const target = document.getElementById(id);
  if (!target) return;
  event.preventDefault();
  target.scrollIntoView({ block: 'start' });
  target.focus({ preventScroll: true });
}

/** An inline node's words as written, without its marks. */
const wordsOf = (nodes: readonly Inline[]): string => nodes.map((one) => ('text' in one ? one.text : 'children' in one ? wordsOf(one.children) : '')).join('');

function inline(nodes: readonly Inline[], drawing: Drawing): ComponentChildren[] {
  // The links the app draws (gap 310), by their place: what it drew, and whether it took the `@` before it.
  const own = new Map<number, { drawn: ComponentChildren; mention: boolean }>();
  const links = drawing.props.links;
  if (links) {
    nodes.forEach((one, at) => {
      if (one.kind !== 'link') return;
      const before = nodes[at - 1];
      const mention = before?.kind === 'text' && before.text.endsWith('@');
      let drawn: ComponentChildren | null = null;
      try {
        drawn = links({ href: one.href, ...(one.title ? { title: one.title } : {}), words: wordsOf(one.children), mention }, linkOf(one, at, drawing));
      } catch {
        drawn = null;
      }
      if (drawn !== null && drawn !== undefined) own.set(at, { drawn, mention });
    });
  }
  return nodes.map((one, at) => {
    switch (one.kind) {
      case 'text': {
        const text = own.get(at + 1)?.mention ? one.text.slice(0, -1) : one.text;
        const marks = drawing.props.marks;
        if (!marks?.length) return text;
        return marked(text, marks).map((piece, part) => {
          if (typeof piece === 'string') return piece;
          const mark = marks.find((each) => each.id === piece.mark)!;
          return (
            <span key={`${at}-${part}`} class="mg-prose-mark" data-mark={piece.mark}>
              {mark.draw(piece.match)}
            </span>
          );
        });
      }
      case 'code':
        return <code key={at}>{one.text}</code>;
      case 'em':
        return <em key={at}>{inline(one.children, drawing)}</em>;
      case 'strong':
        return <strong key={at}>{inline(one.children, drawing)}</strong>;
      case 'del':
        return <del key={at}>{inline(one.children, drawing)}</del>;
      case 'ins':
        return <u key={at}>{inline(one.children, drawing)}</u>;
      // The line round each moves it, by the size of the words there; the element in it is the smaller letter.
      case 'sub':
        return (
          <span key={at} class="mg-prose-lowered">
            <sub class="mg-prose-sub">{inline(one.children, drawing)}</sub>
          </span>
        );
      case 'sup':
        return (
          <span key={at} class="mg-prose-raised">
            <sup class="mg-prose-sup">{inline(one.children, drawing)}</sup>
          </span>
        );
      case 'break':
        return <br key={at} />;
      case 'footref': {
        const number = drawing.numbers.get(one.label.toLowerCase()) ?? 0;
        const seen = (drawing.refs.get(one.label) ?? 0) + 1;
        drawing.refs.set(one.label, seen);
        const id = `${drawing.prefix}-fnref-${number}${seen > 1 ? `-${seen}` : ''}`;
        return (
          <sup key={at} class="mg-prose-footref">
            <a id={id} href={`#${drawing.prefix}-fn-${number}`} onClick={(event) => inPage(event, `${drawing.prefix}-fn-${number}`)} aria-label={`Note ${number}`}>
              {number}
            </a>
          </sup>
        );
      }
      case 'image': {
        const src = loadableImage(drawing.props.resolveImage?.(one.src, one.alt) ?? null);
        if (src === null) {
          return (
            <span key={at} class="mg-prose-image-missing" role="img" aria-label={one.alt || 'An image'}>
              {one.alt || 'An image'}
            </span>
          );
        }
        return <img key={at} class="mg-prose-image" src={src} alt={one.alt} loading="lazy" {...(one.title ? tooltip(one.title) : {})} />;
      }
      case 'link': {
        const drawn = own.get(at);
        if (drawn) {
          return (
            <span key={at} class="mg-prose-link" data-mention={drawn.mention ? '' : undefined}>
              {drawn.drawn}
            </span>
          );
        }
        return linkOf(one, at, drawing);
      }
    }
  });
}

/** Prose's own drawing of a link: to its anchor in the page, told to the app first, or away in a tab of its own. */
function linkOf(one: Extract<Inline, { kind: 'link' }>, at: number, drawing: Drawing): ComponentChildren {
  const local = one.href.startsWith('#');
  const away = /^https?:/i.test(one.href);
  const onClick = (event: MouseEvent) => {
    if (drawing.props.onLink?.(one.href, event)) {
      event.preventDefault();
      return;
    }
    if (local) inPage(event, `${drawing.prefix}-${one.href.slice(1)}`);
  };
  const sites = away ? drawing.props.sites : undefined;
  return (
    <a key={at} data-site={sites ? '' : undefined} href={local ? `#${drawing.prefix}-${one.href.slice(1)}` : one.href} onClick={onClick} {...(away ? { target: '_blank', rel: 'noopener noreferrer' } : {})} {...(one.title ? tooltip(one.title) : {})}>
      {sites && <SiteMark icon={sites === true ? null : sites(one.href)} />}
      {inline(one.children, drawing)}
    </a>
  );
}

/**
 * A fenced block the app draws, in the block's place: what it draws, or Prose's own code drawing where it draws nothing,
 * and where it fails as it draws, with the failure said under it in a sentence.
 */
class FencedBlock extends Component<{ lang: string; fallback: ComponentChildren; children: () => ComponentChildren | null }, { failed: string | null }> {
  override state = { failed: null as string | null };
  override componentDidCatch(error: unknown): void {
    this.setState({ failed: error instanceof Error ? error.message : String(error) });
  }
  override render() {
    const { lang, fallback, children } = this.props;
    if (this.state.failed !== null) {
      return (
        <div class="mg-prose-fence-failed">
          {fallback}
          <p class="mg-prose-fence-said" role="status">
            The {lang} block could not be drawn: {this.state.failed}
          </p>
        </div>
      );
    }
    let drawn: ComponentChildren | null;
    try {
      drawn = children();
    } catch (error) {
      return (
        <div class="mg-prose-fence-failed">
          {fallback}
          <p class="mg-prose-fence-said" role="status">
            The {lang} block could not be drawn: {error instanceof Error ? error.message : String(error)}
          </p>
        </div>
      );
    }
    if (drawn === null || drawn === undefined) return <>{fallback}</>;
    return (
      <div class="mg-prose-fence" data-lang={lang}>
        {drawn}
      </div>
    );
  }
}

/** A block of code: its language, Copy, and its words marked by the plain highlighter. */
function CodeBlock({ lang, text, copy, languages }: { languages?: readonly CodeLanguage[]; lang: string; text: string; copy?: (text: string) => Promise<void> | void }) {
  const [copied, setCopied] = useState<'no' | 'yes' | 'failed'>('no');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tokens = useMemo(() => fenceTokens(text, lang, languages), [text, lang, languages]);
  const onCopy = async () => {
    try {
      await (copy ?? ((said: string) => navigator.clipboard.writeText(said)))(text);
      setCopied('yes');
    } catch {
      setCopied('failed');
    }
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied('no'), 1600);
  };
  return (
    <div class="mg-prose-code" data-lang={lang || undefined}>
      <div class="mg-prose-code-head">
        <span class="mg-prose-code-lang">{lang || 'text'}</span>
        <button type="button" class="mg-prose-copy" onClick={() => void onCopy()} {...tooltip('Copy the code')}>
          {copied === 'yes' ? 'Copied' : copied === 'failed' ? 'Not copied' : 'Copy'}
        </button>
        <span class="mg-prose-said" aria-live="polite">
          {copied === 'yes' ? 'The code is copied.' : copied === 'failed' ? 'The code could not be copied: the page may not use the clipboard.' : ''}
        </span>
      </div>
      <pre tabIndex={0} aria-label={`Code${lang ? ` in ${lang}` : ''}`} onKeyDown={(event) => markOwnWords(event, event.currentTarget)}>
        <code>
          {tokens.map((token, at) => (token.kind === 'plain' ? token.text : <span key={at} class={`mg-tok-${token.kind}`}>{token.text}</span>))}
        </code>
      </pre>
    </div>
  );
}

/**
 * A link to another page, drawn as a line with its icon and title. A page's line: a page under another drawn as a
 * block of its own, its icon and its title, opening it as a link does (`onLink` answering true where the app opened
 * it). Prose draws one for each `pageBlock`; an editor's view draws its own page nodes with it, so the line agrees
 * while a page is written (moonglass-93, gap 252). The room over it is the token `prose-page-line-top`.
 * @helper
 */
export function PageLine({ href, title, icon, onLink }: { href: string; title: ComponentChildren; icon?: ComponentChildren; onLink?: (href: string, event: MouseEvent) => boolean | void }) {
  return (
    <a class="mg-prose-page mg-page-line" href={href} onClick={(event) => onLink?.(href, event) && event.preventDefault()}>
      <span class="mg-prose-page-icon">{icon ?? <Glyph name="page" />}</span>
      <span class="mg-prose-page-title">{title}</span>
    </a>
  );
}

/**
 * The line or button that makes a new page under the one shown. "New page": a line under the pages with its +, or a
 * quiet button "+ New page" 28 px tall, 8 px in at 13 px (gaps 202 and 236), the one Prose draws, and an editor's
 * view under its words while a page is written (moonglass-93, gap 252).
 * @helper
 */
export function NewPage({ look = 'line', label = 'New page', onPress }: { look?: 'line' | 'button'; label?: string; onPress: () => void }) {
  return (
    <button type="button" class={look === 'button' ? 'mg-control mg-button ghost mg-prose-new-page-button' : 'mg-prose-new-page'} onClick={onPress}>
      {look === 'button' ? `+ ${label}` : [<Glyph key="plus" name="plus" />, label]}
    </button>
  );
}

/** The page a paragraph stands for, where it is one link the app knows as a page (`pageBlock`); else null. */
function pageOf(one: Block, props: ProseProps): { href: string; title: string; icon?: ComponentChildren } | null {
  if (one.kind !== 'paragraph' || !props.pageBlock) return null;
  const parts = one.children.filter((part) => !(part.kind === 'text' && !part.text.trim()));
  const link = parts.length === 1 ? parts[0] : null;
  if (!link || link.kind !== 'link') return null;
  const page = props.pageBlock(link.href);
  return page ? { href: link.href, ...page } : null;
}

/** A page's blocks with its links alone as runs of cards, where the app draws them so (`linkCards`). */
function withCards(list: readonly Block[], props: ProseProps): readonly (Block | CardRun<LinkCardProps>)[] {
  const cards = props.linkCards;
  if (!cards) return list;
  return cardRuns(
    list,
    (link) => cards({ href: link.href, ...(link.title ? { title: link.title } : {}), words: wordsOf(link.children), mention: false }),
    (one) => pageOf(one, props) !== null,
  );
}

// Stop at the first closer of each comment. Words between two comments must stay visible.
function onlyComments(text: string): boolean {
  let at = 0;
  let found = false;
  while (at < text.length) {
    if (/\s/.test(text[at]!)) {
      at += 1;
      continue;
    }
    if (!text.startsWith('<!--', at)) return false;
    const end = text.indexOf('-->', at + 4);
    if (end < 0) return false;
    found = true;
    at = end + 3;
  }
  return found;
}

/**
 * How many quotes and lists in each other move the words to the right (moonglass-379). One further in is drawn as what
 * it is, and heard as deep, but takes no room at the side: at a hundred, words stood one letter under another.
 */
const STEPS = 8;

/** What stands in a quote or a list, drawn one step further in. */
function within<T>(drawing: Drawing, draw: () => T): T {
  drawing.depth += 1;
  const drawn = draw();
  drawing.depth -= 1;
  return drawn;
}

function blocks(list: readonly (Block | CardRun<LinkCardProps>)[], drawing: Drawing, tight = false): ComponentChildren[] {
  return list.map((one, at) => {
    switch (one.kind) {
      case 'cards':
        return (
          <LinkFeed key={at}>
            {one.cards.map(({ key, card }) => (
              <LinkCard key={key} {...card} onOpen={card.onOpen ?? ((event) => drawing.props.onLink?.(card.href, event))} />
            ))}
          </LinkFeed>
        );
      case 'heading': {
        const Tag = `h${one.level}` as 'h1';
        return (
          <Tag key={at} id={`${drawing.prefix}-${one.id}`} tabIndex={-1}>
            {inline(one.children, drawing)}
          </Tag>
        );
      }
      case 'paragraph': {
        const page = tight ? null : pageOf(one, drawing.props);
        if (page) {
          return <PageLine key={at} href={page.href} title={page.title} icon={page.icon} onLink={drawing.props.onLink} />;
        }
        return tight ? <span key={at}>{inline(one.children, drawing)}</span> : <p key={at}>{inline(one.children, drawing)}</p>;
      }
      case 'quote':
        return (
          <blockquote key={at} class={drawing.depth >= STEPS ? 'mg-prose-deep' : undefined}>
            {within(drawing, () => blocks(withCards(one.children, drawing.props), drawing))}
          </blockquote>
        );
      case 'rule':
        return <hr key={at} />;
      case 'html':
        if (drawing.props.hideComments && onlyComments(one.text)) return null;
        return (
          <pre key={at} class="mg-prose-html">
            {one.text}
          </pre>
        );
      case 'code': {
        const fence = one.lang ? drawing.props.fences?.[one.lang] : undefined;
        const own = <CodeBlock languages={drawing.props.languages} key={at} lang={one.lang} text={one.text} copy={drawing.props.copy} />;
        if (!fence) return own;
        const index = drawing.fenced;
        drawing.fenced += 1;
        return (
          <FencedBlock key={at} lang={one.lang} fallback={own}>
            {() => fence({ lang: one.lang, text: one.text, index, code: <CodeBlock languages={drawing.props.languages} lang={one.lang} text={one.text} copy={drawing.props.copy} /> })}
          </FencedBlock>
        );
      }
      case 'table': {
        const charts = drawing.props.charts;
        const own = (
          <div key={at} class="mg-prose-table" tabIndex={0} role="region" aria-label="Table" onKeyDown={(event) => markOwnWords(event, event.currentTarget)}>
            <table>
              <thead>
                <tr>
                  {one.head.map((cell, column) => (
                    <th key={column} style={one.align[column] ? { textAlign: one.align[column]! } : undefined}>
                      {inline(cell, drawing)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {one.rows.map((row, line) => (
                  <tr key={line}>
                    {row.map((cell, column) => (
                      <td key={column} style={one.align[column] ? { textAlign: one.align[column]! } : undefined}>
                        {inline(cell, drawing)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
        if (!charts) return own;
        return (
          <WrittenTable key={at} head={one.head.map(plainOf)} rows={one.rows.map((row) => row.map(plainOf))} kept={charts === true ? undefined : charts}>
            {own}
          </WrittenTable>
        );
      }
      case 'list': {
        const inItem = (children: readonly Block[]) => (one.tight ? children : withCards(children, drawing.props));
        const deep = drawing.depth >= STEPS;
        const inside = (children: readonly Block[]) => within(drawing, () => blocks(inItem(children), drawing, one.tight));
        const items = one.items.map((item, index) => {
          if (item.task === null)
            return (
              <li key={index}>
                {inside(item.children)}
                {drawing.places && <ProsePlace key="place" />}
              </li>
            );
          const task = drawing.tasks++;
          const onTask = drawing.props.onTask;
          return (
            <li key={index} class="mg-prose-task" data-done={item.task ? 'true' : 'false'}>
              <input type="checkbox" checked={item.task} disabled={!onTask} aria-label={item.task ? 'Done' : 'To do'} onChange={(event) => onTask?.(task, (event.currentTarget as HTMLInputElement).checked)} />
              <div class="mg-prose-task-body">
                {inside(item.children)}
                {drawing.places && <ProsePlace key="place" />}
              </div>
            </li>
          );
        });
        const tasks = one.items.some((item) => item.task !== null);
        const names = [tasks && 'mg-prose-tasks', deep && 'mg-prose-deep'].filter(Boolean).join(' ') || undefined;
        return one.ordered ? (
          <ol key={at} start={one.start === 1 ? undefined : one.start} class={names}>
            {items}
          </ol>
        ) : (
          <ul key={at} class={names}>
            {items}
          </ul>
        );
      }
    }
  });
}

/**
 * Markdown drawn in the kit's type.
 * @also markdown, formatted text, article, read a document, notes shown, help page, instructions
 * @not shows Markdown; it does not edit it.
 */
export function Prose(props: ProseProps): JSX.Element {
  const doc = useMemo(() => props.doc ?? parseMarkdown(props.source ?? ''), [props.doc, props.source]);
  const prefix = props.id ?? 'prose';
  const places = useContext(PlacesContext) !== null;
  const drawing: Drawing = { props, prefix, tasks: 0, depth: 0, fenced: 0, refs: new Map(), numbers: new Map(doc.footnotes.map((note) => [note.label.toLowerCase(), note.number])), places };
  const pieces = withCards(doc.blocks, props);
  const body = blocks(pieces, drawing);
  // "New page" under the last page block, where the app offers one.
  if (props.onNewPage) {
    const last = pieces.reduce((found, one, at) => (one.kind !== 'cards' && pageOf(one, props) ? at : found), -1);
    const button = props.newPageLook === 'button';
    if (last >= 0)
      body.splice(
        props.newPageAt === 'end' ? body.length : last + 1,
        0,
        <NewPage key="new-page" look={button ? 'button' : 'line'} label={props.newPageLabel} onPress={props.onNewPage} />,
      );
  }
  // A place after each block of the page, keyed by its block.
  const laid = places ? body.flatMap((one, at) => (one === null ? [] : [one, <ProsePlace key={`place-${(one as JSX.Element).key ?? at}`} />])) : body;
  const page = props.look === 'page';
  const notes = doc.footnotes.length > 0 && (
    <section class="mg-prose-footnotes" aria-label="Notes">
      <ol>
        {doc.footnotes.map((note) => (
          <li key={note.number} id={`${prefix}-fn-${note.number}`} tabIndex={-1}>
            {blocks(note.children, drawing, true)}{' '}
            <a href={`#${prefix}-fnref-${note.number}`} class="mg-prose-back" onClick={(event) => inPage(event, `${prefix}-fnref-${note.number}`)} aria-label={`Back to where note ${note.number} is referred to`}>
              ↩
            </a>
            {places && <ProsePlace key="place" />}
          </li>
        ))}
      </ol>
    </section>
  );
  return (
    <div class={`mg-prose${props.compact ? ' mg-prose-compact' : ''}${props.class ? ` ${props.class}` : ''}`} data-look={page ? 'page' : props.look === 'article' ? 'article' : undefined} data-plain={props.plain ? '' : undefined}>
      {page ? (
        <div class="mg-prose-sheet">
          {laid}
          {notes}
        </div>
      ) : (
        <>
          {laid}
          {notes}
        </>
      )}
    </div>
  );
}

export interface ContentsProps {
  /** The document's Markdown, or the document already read. */
  source?: string;
  doc?: MarkdownDocument;
  /** What the page's `Prose` has as its `id`. */
  id?: string;
  label?: string;
  /** Whether the list is folded, where the app keeps it; left out, the part keeps it itself, open at first. */
  folded?: boolean;
  /** Told each press of Hide (`true`) or Show. With `folded` and no `onFolded` there is no such button: only the app folds it. */
  onFolded?: (folded: boolean) => void;
}

/**
 * A document's contents beside it: its numbered headings, each going to its place in the page. A document's
 * contents beside it (decision 0071): its headings numbered, each going to its heading in the page (the keyboard
 * with it, the address left alone), and Hide, which folds the list to a button that brings it back. The app may keep that
 * (moonglass-222): `folded` says whether it is, and `onFolded` is told each press of Hide or Show.
 */
export function Contents({ source, doc, id = 'prose', label = 'Contents', folded, onFolded }: ContentsProps): JSX.Element {
  const read = useMemo(() => doc ?? parseMarkdown(source ?? ''), [doc, source]);
  const lines = useMemo(() => contentsOf(read), [read]);
  const [own, setOwn] = useState(false);
  const hidden = folded ?? own;
  const told = folded === undefined || Boolean(onFolded);
  const nav = useRef<HTMLElement>(null);
  // Folded by the app while the keyboard is on a line of it: to Show, or to the contents themselves, never lost with the list.
  // Read before the list goes, which with no motion is at once.
  const held = hidden && Boolean(nav.current?.querySelector('.mg-contents-list')?.contains(document.activeElement));
  useLayoutEffect(() => {
    if (held) (nav.current?.querySelector<HTMLElement>('.mg-contents-hide') ?? nav.current)?.focus({ preventScroll: true });
  }, [hidden]);
  const press = () => {
    setOwn(!hidden);
    onFolded?.(!hidden);
  };
  return (
    <nav ref={nav} class="mg-contents" tabIndex={told ? undefined : -1} aria-label={label} data-hidden={hidden || undefined}>
      <div class="mg-contents-head">
        <span class="mg-contents-title">{label}</span>
        {told && (
          <button type="button" class="mg-contents-hide" aria-expanded={!hidden} onClick={press}>
            {hidden ? 'Show' : 'Hide'}
          </button>
        )}
      </div>
      <Presence show={!hidden} kind="slide-down" distance="6px">
        <ol class="mg-contents-list">
          {lines.map((line) => (
            <li key={line.id} data-level={line.level}>
              <a href={`#${id}-${line.id}`} onClick={(event) => inPage(event, `${id}-${line.id}`)}>
                <span class="mg-contents-number">{line.number}</span> {line.text}
              </a>
            </li>
          ))}
        </ol>
      </Presence>
    </nav>
  );
}
