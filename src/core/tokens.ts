// Layout tokens (decision 0052): the values an app tunes by eye (how long a slide takes, where a slide's first line
// stands, how wide the content goes, how a slide too tall for its stage is fitted, the largest display type, the
// backdrop's density, speed and pops), as data an app may load from a file and apply while it runs, with no reload.
// Each token has one default, one check and, where it is one, the CSS variable it sets on the page's root; the parts
// read the variables (or, for what is not CSS, the values). Pure: the table, the checks and the variables. The app's
// `tokens` (`Tokens`, in `src/core/app.ts`) keeps the values and puts them on the root.
//
// Beside numbers, a token may be words (decision 0057): `text` (a line, or lines, as a front screen's line), `list` (lines
// of text, as the examples a field types out in turn) and `choice` (one of a few names, as the backdrop: bubbles,
// flowers, empty space or none). They go through the same apply, refusal and last good value as the numbers.

import { STACKS } from './looks.ts';
import type { Named } from './registry.ts';

/** What a number token's value is: pixels, milliseconds, a plain number, a whole number of lines, or a share (0 to 100). */
export type NumberKind = 'px' | 'ms' | 'number' | 'lines' | 'share';
/** What a token's value is: one of the numbers, or text, a list of text, or one of a few choices. */
export type TokenKind = NumberKind | 'text' | 'list' | 'choice';
/** A token's value: a number, a text or a choice's name, or a list of text. */
export type TokenValue = number | string | readonly string[];

interface Said extends Named {
  /** What it is, in a sentence, for a person tuning it (and a file that says every token, commented out). */
  says: string;
}

export interface NumberToken extends Said {
  kind: NumberKind;
  init: number;
  least: number;
  most: number;
  /**
   * The CSS variable it sets on the page's root, where it is one; a share is said in the container's height
   * (`16cqh`), so a part that is a size container reads it against its own height.
   */
  css?: string;
  /**
   * What the CSS variable says at 0, where 0 stands for a word CSS has rather than a number (a line height of 0 is the
   * font's own, `normal`).
   */
  zero?: string;
  /**
   * A size that may also be a length written in CSS, as `clamp(18px, 3vw, 40px)` (`px` tokens only, read by CSS alone):
   * numbers with their units, `clamp`, `min`, `max` and `calc`, and `+ - * /`, nothing else (`cssLengthRefusal`).
   */
  lengths?: boolean;
}

/** Words: one line by default, or lines; never blank unless `blank`. */
export interface TextToken extends Said {
  kind: 'text';
  init: string;
  /** The most characters it may have (by default 200). */
  most?: number;
  /** Whether it may run over lines (by default one line, no line breaks). */
  lines?: boolean;
  /** Whether it may be empty (by default not). */
  blank?: boolean;
  /** The CSS variable it sets, as a CSS string (for `content`), where it is one. */
  css?: string;
}

/** Lines of text, each one line and never blank. */
export interface ListToken extends Said {
  kind: 'list';
  init: readonly string[];
  /** How few and how many lines it may have (by default 0 and 100). */
  least?: number;
  most?: number;
  /** The most characters a line may have (by default 200). */
  longest?: number;
}

/** One of a few names, said exactly. */
export interface ChoiceToken extends Said {
  kind: 'choice';
  init: string;
  choices: readonly string[];
  /** The CSS variable it sets to the name chosen, where it is one. */
  css?: string;
  /** What the variable is set to for each choice, where it is not the name (a stack of letters for `letters`). */
  values?: Readonly<Record<string, string>>;
}

export type Token = NumberToken | TextToken | ListToken | ChoiceToken;

export const OUTLINE_REFUSAL_MS = 5000;

const TEXT_MOST = 200;
const LIST_MOST = 100;

/** The kit's own tokens; an app defines its own beside them (`app.tokens.define`). */
export const KIT_TOKENS: readonly Token[] = [
  { id: 'slide-ms', kind: 'ms', says: 'How long going from one slide to another takes, the crossfade and its drift (the slow motion)', init: 560, least: 0, most: 3000, css: '--mg-motion-slow' },
  { id: 'stage-first-gap', kind: 'px', says: "The least room above a slide's first line, under whatever stands over the stage", init: 0, least: 0, most: 400, css: '--mg-stage-first-gap' },
  { id: 'stage-first-share', kind: 'share', says: "How far down the stage a slide's first line stands, in hundredths of its height, where that is lower than the gap", init: 0, least: 0, most: 50, css: '--mg-stage-first-share' },
  { id: 'stage-field-gap', kind: 'px', says: 'The room between the bottom of the stage and what stands under it (a field, or Back)', init: 8, least: 0, most: 120, css: '--mg-stage-field-gap' },
  { id: 'nav-gap', kind: 'px', says: "How far the stage's ‹ and › stand outside the content column", init: 14, least: 0, most: 200, css: '--mg-stage-nav-gap' },
  { id: 'content-width', kind: 'px', says: "The widest a slide's content goes; ‹ and › stand outside it on every slide", init: 1080, least: 320, most: 2400, css: '--mg-content-width', lengths: true },
  { id: 'fit-cramped', kind: 'number', says: "A slide too tall for the stage has its fitted text set this much of its size first (the first fit level)", init: 0.86, least: 0.5, most: 1, css: '--mg-fit-cramped' },
  { id: 'fit-lines', kind: 'lines', says: 'Past that, its fitted text is cut to this many lines, with "more" (the second fit level)', init: 3, least: 1, most: 12, css: '--mg-fit-lines' },
  { id: 'clamp-lines', kind: 'lines', says: 'A long text stands as this many lines, with "more"', init: 2, least: 1, most: 12, css: '--mg-clamp-lines' },
  { id: 'display-max', kind: 'px', says: 'The display type at its largest (smaller on a narrow window)', init: 28, least: 14, most: 64, css: '--mg-display-max' },
  { id: 'display-min', kind: 'px', says: 'The display type at its smallest, on a narrow window', init: 18, least: 10, most: 64, css: '--mg-display-min' },
  { id: 'display-base', kind: 'px', says: "The display type's constant, to which its share of the window's width is added, between its smallest and largest", init: 12, least: 0, most: 64, css: '--mg-display-base' },
  { id: 'display-vw', kind: 'number', says: "How much the display type grows with the window's width, in hundredths of it (with display-base), between its smallest and largest", init: 1.2, least: 0, most: 10, css: '--mg-display-vw' },
  { id: 'page-margin', kind: 'px', says: "The page's margin outside the stage's ‹ and ›, and either side of a foot as wide as the page", init: 0, least: 0, most: 400, css: '--mg-stage-page-margin', lengths: true },
  // A look's scales (decision 0061): every size of text, the room within things, every corner the radius tokens draw.
  { id: 'size', kind: 'number', says: 'How big text is, as a share of the usual (heights of rows and controls go by it too)', init: 1, least: 0.75, most: 1.5, css: '--mg-size' },
  { id: 'least-words', kind: 'px', says: 'The smallest any words are drawn, whatever their part would have: 12 as an app comes; a dense one goes lower, and 0 leaves each part its own', init: 12, least: 0, most: 24, css: '--mg-least' },
  { id: 'density', kind: 'number', says: 'How close things stand: the room within rows, cells and controls, and their heights, as a share', init: 1, least: 0.6, most: 1.6, css: '--mg-density' },
  { id: 'round', kind: 'number', says: 'How round corners are, as a share of the nearly square usual (2 px); 0 is square', init: 1, least: 0, most: 6, css: '--mg-round' },
  // The look's text and its buttons (decision 0072): the line height everything inherits, 0 the font's own (`normal`,
  // the usual); and the height of a kit's button, its words centred in it.
  { id: 'line', kind: 'number', says: "The line height of the look's text, as a share of its size; 0 is the font's own", init: 0, least: 0, most: 3, css: '--mg-line-height', zero: 'normal' },
  { id: 'button-height', kind: 'px', says: "A button's height at the look's usual size and density, its words centred in it", init: 34, least: 16, most: 64, css: '--mg-button-height' },
  // A box of words and a button as another's are (gap 87): a box's height and room inside, its ground, a button's words.
  { id: 'input-height', kind: 'px', says: "A box of words' least height at the look's usual height", init: 32, least: 16, most: 80, css: '--mg-input-height' },
  { id: 'input-pad-block', kind: 'px', says: "The room above and below a box's words, at the look's usual density", init: 5, least: 0, most: 24, css: '--mg-input-pad-block' },
  { id: 'input-pad-inline', kind: 'px', says: "The room either side of a box's words, at the look's usual density", init: 8, least: 0, most: 32, css: '--mg-input-pad-inline' },
  { id: 'input-ground', kind: 'choice', says: "A box's ground: a tint of the words' ink over the panel, or the page's own ground", init: 'tint', choices: ['tint', 'page'], css: '--mg-input-page', values: { tint: '0', page: '1' } },
  { id: 'button-weight', kind: 'number', says: "A button's words' weight, 100 to 900", init: 500, least: 100, most: 900, css: '--mg-button-weight' },
  // A field's group's room inside it (gap 88): above, at the sides and below.
  { id: 'field-group-top', kind: 'px', says: "The room inside a group of fields above its first, at the look's usual density", init: 10, least: 0, most: 40, css: '--mg-field-group-top' },
  { id: 'field-group-side', kind: 'px', says: "The room inside a group of fields at its sides, at the look's usual density", init: 12, least: 0, most: 40, css: '--mg-field-group-side' },
  { id: 'field-group-bottom', kind: 'px', says: "The room inside a group of fields under its last, at the look's usual density", init: 0, least: 0, most: 40, css: '--mg-field-group-bottom' },
  // A group of fields with no box, its legend a heading over them (gap 96).
  { id: 'field-heading-size', kind: 'px', says: "A heading over a group of fields with no box, its size at the look's usual size", init: 12, least: 8, most: 32, css: '--mg-field-heading-size' },
  { id: 'field-heading-weight', kind: 'number', says: "A heading over a group of fields with no box, its weight, 100 to 900", init: 600, least: 100, most: 900, css: '--mg-field-heading-weight' },
  { id: 'field-heading-under', kind: 'px', says: "The room under a heading over a group of fields, at the look's usual density", init: 8, least: 0, most: 40, css: '--mg-field-heading-under' },
  { id: 'field-heading-after', kind: 'px', says: "The room after a group of fields with no box, before what follows it, at the look's usual density", init: 14, least: 0, most: 60, css: '--mg-field-heading-after' },
  { id: 'letters', kind: 'choice', says: 'What everything is written in: the usual letters, a serif, a humanist or a monospace, each what a system has', init: 'usual', choices: ['usual', 'serif', 'humanist', 'mono'], css: '--mg-font', values: STACKS },
  // A field's label as a form draws it (gap 55): its size, and its line, 0 the words' around it.
  { id: 'form-label-size', kind: 'px', says: "A form's question's label's size, at the look's usual size", init: 13, least: 8, most: 32, css: '--mg-form-label-size' },
  { id: 'form-label-line', kind: 'px', says: "A form's question's label's line height; 0 is the words' around it", init: 0, least: 0, most: 64, css: '--mg-form-label-line', zero: 'initial' },
  // A page's top row (gap 32): how far in from the left where it is begins.
  { id: 'page-top-inset', kind: 'px', says: "How far in from the page's left edge a page's top row begins", init: 20, least: 0, most: 120, css: '--mg-page-top-inset' },
  // A page's top row with a page's own title, and a compact head's room above its title (gap 85).
  { id: 'page-top-title-size', kind: 'px', says: "A page's top row's title's size, at the look's usual size", init: 13, least: 8, most: 40, css: '--mg-page-top-title-size' },
  { id: 'page-top-title-weight', kind: 'number', says: "A page's top row's title's weight, 100 to 900", init: 600, least: 100, most: 900, css: '--mg-page-top-title-weight' },
  { id: 'page-head-top', kind: 'px', says: "The room above a compact head's title, at the look's usual density", init: 14, least: 0, most: 60, css: '--mg-page-head-top' },
  // A file's head (`look="path"`, gap 159): the size of where it is and its title.
  { id: 'page-path-size', kind: 'px', says: "A file's head's path and title's size, at the look's usual size", init: 15, least: 8, most: 40, css: '--mg-page-path-size' },
  // Prose's third heading's weight and a mark before a link that leaves (gap 33).
  { id: 'prose-h3-weight', kind: 'number', says: "A third-level heading's weight in prose, 100 to 900", init: 650, least: 100, most: 900, css: '--mg-prose-h3-weight' },
  { id: 'prose-away-mark', kind: 'choice', says: 'Whether a link in prose that leaves the app has a small mark before it', init: 'none', choices: ['none', 'arrow', 'circle'], css: '--mg-prose-away-mark', values: { none: 'none', arrow: "'↗'", circle: "'•'" } },
  // A status badge's corners (gap 29): square as everything is, or a pill where a look says so.
  { id: 'badge-shape', kind: 'choice', says: "A status badge's corners: square as the rest, or a pill", init: 'square', choices: ['square', 'pill'], css: '--mg-radius-badge', values: { square: 'var(--mg-radius)', pill: '999px' } },
  // A tab's side peek (gap 49): its width, its head's height, its title's type, and the controls its head has: Back,
  // Forward, Open as a tab and Close (`trail`, the usual), or a close alone at the left (`close`).
  { id: 'peek-width', kind: 'px', says: "A side peek's width, at most 45% of its tab", init: 440, least: 200, most: 1200, css: '--mg-peek-size', lengths: true },
  { id: 'peek-head-height', kind: 'px', says: "A side peek's head's height; 0 is as tall as what is in it", init: 0, least: 0, most: 120, css: '--mg-peek-head-height' },
  { id: 'peek-head-block', kind: 'px', says: "The room above and below what is in a side peek's head, at the look's usual density", init: 6, least: 0, most: 30, css: '--mg-peek-head-block' },
  { id: 'peek-title-size', kind: 'px', says: "A side peek's title's size at the look's usual size; 0 is the words' around it", init: 0, least: 0, most: 40, css: '--mg-peek-title-size', zero: 'initial' },
  { id: 'peek-title-weight', kind: 'number', says: "A side peek's title's weight, 100 to 900", init: 600, least: 100, most: 900, css: '--mg-peek-title-weight' },
  { id: 'peek-title-line', kind: 'px', says: "A side peek's title's line height; 0 is the words' around it", init: 0, least: 0, most: 80, css: '--mg-peek-title-line', zero: 'initial' },
  { id: 'peek-controls', kind: 'choice', says: "A side peek's head: Back, Forward, Open as a tab and Close, or a close alone at the left", init: 'trail', choices: ['trail', 'close'], css: '--mg-peek-controls', values: { trail: 'trail', close: 'close' } },
  // The dock's tabs (gap 205): each as wide as its words (up to 220 px), or all one width as Mythwright's window has them,
  // narrower together as more are opened down to 76 px, where the row scrolls.
  // The dock's tabs as a browser's (decision 0208): a band of their own darker than the page, the chosen tab cut out of it.
  { id: 'tab-look', kind: 'choice', says: "The dock's tabs: on the kit's strip, or as a browser's, a band darker than the page with the chosen tab cut out of it, of a piece with the page under it", init: 'strip', choices: ['strip', 'browser'], css: '--mg-tab-look', values: { strip: 'strip', browser: 'browser' } },
  { id: 'tab-sizing', kind: 'choice', says: "The dock's tabs: each as wide as its words, or all one width, narrower together as more are opened", init: 'words', choices: ['words', 'even'], css: '--mg-tab-sizing', values: { words: 'words', even: 'even' } },
  // The dock in a narrow window (decision 0186): the panels beside the middle give way, and then are put away.
  { id: 'dock-middle', kind: 'px', says: 'The least the middle of the dock keeps as its window narrows, its panels giving way and then put away to a strip; 0 lets them squeeze it', init: 360, least: 0, most: 1200, css: '--mg-dock-middle' },
  // The dock's main viewport (decision 0164): its panels lying over it, so moving them never rescales it, or beside it.
  { id: 'viewport', kind: 'choice', says: "The dock's main viewport: under its panels, which lie over it and never rescale it, or beside them in the room they leave", init: 'over', choices: ['over', 'beside'], css: '--mg-viewport', values: { over: 'over', beside: 'beside' } },
  { id: 'tab-width', kind: 'px', says: "The width of each of the dock's tabs where they are all one width, while there is room", init: 220, least: 76, most: 400, css: '--mg-tab-width' },
  // The type of prose and of an outline's lines (decision 0071), so an app matches another's to the half pixel.
  { id: 'prose-size', kind: 'px', says: "Prose's size of text, at the look's usual size", init: 14, least: 8, most: 32, css: '--mg-prose-size' },
  // The room over a page's line in prose, which an editor's view draws a little lower (moonglass-93, gap 252).
  { id: 'prose-page-line-top', kind: 'px', says: "The room over a page's line, a page under another drawn as a block of its own", init: 2, least: 0, most: 16, css: '--mg-prose-page-line-top' },
  { id: 'prose-line', kind: 'number', says: "Prose's line height, as a share of its size", init: 1.6, least: 1, most: 3, css: '--mg-prose-line' },
  // Prose drawn as the page it is published as (gap 90): light or dark, its corners, its type and its column.
  { id: 'page-scheme', kind: 'choice', says: 'Prose drawn as a published page: light or dark as the system says, or always one', init: 'system', choices: ['system', 'light', 'dark'], css: '--mg-page-dark', values: { system: 'var(--mg-page-system-dark, 0)', light: '0', dark: '1' } },
  { id: 'page-corners', kind: 'choice', says: "Prose drawn as a published page: its code's and pictures' corners square, or soft", init: 'square', choices: ['square', 'soft'], css: '--mg-page-round', values: { square: '0', soft: '1' } },
  { id: 'page-size', kind: 'px', says: "Prose drawn as a published page: its size of text, at the look's usual size", init: 16, least: 8, most: 32, css: '--mg-page-size' },
  { id: 'page-line', kind: 'number', says: 'Prose drawn as a published page: its line height, as a share of its size', init: 1.68, least: 1, most: 3, css: '--mg-page-line' },
  { id: 'page-column', kind: 'px', says: "Prose drawn as a published page: its column's width", init: 720, least: 240, most: 1600, css: '--mg-page-column', lengths: true },
  { id: 'message-size', kind: 'px', says: "Compact prose's size of text (a message's words), at the look's usual size", init: 13, least: 8, most: 32, css: '--mg-message-size' },
  { id: 'message-line', kind: 'number', says: "Compact prose's line height, as a share of its size", init: 1.45, least: 1, most: 3, css: '--mg-message-line' },
  { id: 'outline-line', kind: 'number', says: "An outline's lines' line height, as a share of their size", init: 1.45, least: 1, most: 3, css: '--mg-outline-line' },
  // A page head's quiet words' line (gap 62): 0 is as tall as the words.
  { id: 'page-quiet-line', kind: 'px', says: "The line a page head's quiet words stand on (Edited …); 0 is as tall as the words", init: 0, least: 0, most: 40, css: '--mg-page-quiet-line', zero: 'initial' },
  // A Segmented option's height (gap 84), the row its padding and border taller: 0 is as tall as its words and room.
  // An option's room at its sides (gaps 270 and 282): Mythwright's pills have 10.
  { id: 'segmented-side', kind: 'px', says: "The room either side of a Segmented option's words, at the look's usual density", init: 12, least: 0, most: 32, css: '--mg-segmented-side' },
  { id: 'segmented-height', kind: 'px', says: "A Segmented option's height at the look's usual size and density, the row 6 px taller; 0 is as tall as its words and room", init: 0, least: 0, most: 64, css: '--mg-segmented-height', zero: 'initial' },
  // A graph's boxed stage (gap 65): the room round it, and its status line's corners.
  { id: 'graph-stage-margin', kind: 'px', says: "The room either side of and under a graph's boxed stage, at the look's usual density", init: 20, least: 0, most: 80, css: '--mg-graph-stage-margin' },
  { id: 'graph-status-shape', kind: 'choice', says: "A graph's status line's corners: square as the rest, or a pill", init: 'square', choices: ['square', 'pill'], css: '--mg-radius-status', values: { square: 'var(--mg-radius)', pill: '999px' } },
  // A table of figures' heads (gap 82) and a stat tile's figure (gap 80), at the look's usual size.
  { id: 'figures-head-size', kind: 'px', says: "A table of figures' heads' size, in small capitals", init: 11, least: 8, most: 20, css: '--mg-figures-head-size' },
  { id: 'stat-figure-size', kind: 'px', says: "A stat tile's figure's size", init: 24, least: 12, most: 48, css: '--mg-stat-figure-size' },
  // A sign-in page's box (moonglass-10), as Mythwright's: 420 px wide, 22 px in, its parts 14 px apart.
  { id: 'signin-width', kind: 'px', says: "A sign-in page's box's width", init: 420, least: 280, most: 720, css: '--mg-signin-width' },
  { id: 'signin-pad', kind: 'px', says: "The room inside a sign-in page's box, at the look's usual density", init: 22, least: 8, most: 48, css: '--mg-signin-pad' },
  { id: 'signin-gap', kind: 'px', says: "The room between a sign-in page's parts, at the look's usual density", init: 14, least: 4, most: 32, css: '--mg-signin-gap' },
  { id: 'composer-width', kind: 'px', says: "A composer's width laid out as a bar (`layout=\"bar\"`), 20 px kept clear either side of it", init: 720, least: 280, most: 1600, css: '--mg-composer-width' },
  // Send while nothing is written (gap 108): Mythwright's stays in the accent, dimmed; an app may have it in the dim ink.
  { id: 'send-idle', kind: 'choice', says: "Send in a composer's bar while nothing is written: in the accent, dimmed, or in the dim ink", init: 'accent', choices: ['accent', 'dim'], css: '--mg-send-idle-lit', values: { accent: '1', dim: '0' } },
  // The frame's measures (gap 61): the rail's width, the room the dock's edges take and the width they are grabbed by,
  // and the dock's room at its right and foot; each default as before.
  { id: 'rail-width', kind: 'px', says: "The rail's width down the window's left", init: 52, least: 32, most: 96, css: '--mg-rail-width' },
  { id: 'rail-gap', kind: 'px', says: "The room between the rail's places, each 36 px tall", init: 6, least: 0, most: 24, css: '--mg-rail-gap' },
  { id: 'dock-edge', kind: 'px', says: 'The room an edge between two panels takes; 0 is none, the panels meeting', init: 8, least: 0, most: 16, css: '--mg-dock-edge' },
  { id: 'dock-grab', kind: 'px', says: 'How wide an edge between two panels is to grab, over the panels where it takes less room', init: 8, least: 4, most: 24, css: '--mg-dock-grab' },
  // A group's rim where it meets the window (gap 227): 0 lets a page run to the window's edges, a line still drawn where
  // two groups meet.
  { id: 'dock-rim', kind: 'px', says: "A panel's border where it meets the window's edge; 0 is none, a line still drawn between two panels that meet", init: 1, least: 0, most: 4, css: '--mg-dock-rim' },
  { id: 'dock-padding', kind: 'px', says: "The dock's room at its right and its foot, at the look's usual density", init: 8, least: 0, most: 32, css: '--mg-dock-padding' },
  // A board's open columns measured (gap 44): a head's room, its name's weight and its count's type, and a card's room.
  { id: 'board-head-top', kind: 'px', says: "The room above a board's column's name, at the look's usual density", init: 8, least: 0, most: 40, css: '--mg-board-head-top' },
  { id: 'board-head-side', kind: 'px', says: "The room either side of a board's column's head, at the look's usual density", init: 10, least: 0, most: 40, css: '--mg-board-head-side' },
  { id: 'board-head-bottom', kind: 'px', says: "The room under a board's column's head, at the look's usual density", init: 8, least: 0, most: 40, css: '--mg-board-head-bottom' },
  { id: 'board-name-weight', kind: 'number', says: "A board's column's name's weight, 100 to 900", init: 600, least: 100, most: 900, css: '--mg-board-name-weight' },
  { id: 'board-count-size', kind: 'px', says: "A board's column's count's size, at the look's usual size", init: 11, least: 8, most: 24, css: '--mg-board-count-size' },
  { id: 'board-count-weight', kind: 'number', says: "A board's column's count's weight, 100 to 900", init: 400, least: 100, most: 900, css: '--mg-board-count-weight' },
  { id: 'board-card-block', kind: 'px', says: "The room above and below a board card's face, at the look's usual density", init: 7, least: 0, most: 32, css: '--mg-board-card-block' },
  { id: 'board-card-inline', kind: 'px', says: "The room either side of a board card's face, at the look's usual density", init: 9, least: 0, most: 32, css: '--mg-board-card-inline' },
  { id: 'board-card-lines', kind: 'px', says: "The room between the lines of a board card's face", init: 4, least: 0, most: 24, css: '--mg-board-card-lines' },
  // An outline's head and lines measured (gap 43): its head's title and tools, a line's height, a lesser line's, the search's keys.
  { id: 'outline-refusal-ms', kind: 'ms', says: 'How long an outline keeps a refusal once the pointer is off it and its tree, or 0 to keep it until the next press or key in the tree', init: OUTLINE_REFUSAL_MS, least: 0, most: 60000, css: '--mg-outline-refusal-ms' },
  { id: 'outline-title-size', kind: 'px', says: "A side panel's head's title's size, at the look's usual size", init: 13, least: 8, most: 32, css: '--mg-outline-title-size' },
  { id: 'outline-title-weight', kind: 'number', says: "A side panel's head's title's weight, 100 to 900", init: 600, least: 100, most: 900, css: '--mg-outline-title-weight' },
  // A boxed panel's title (gap 89): where it is a place's crumbs, as a repository's tree is headed.
  { id: 'boxed-title-size', kind: 'px', says: "A boxed panel's title's size, at the look's usual size", init: 15, least: 8, most: 32, css: '--mg-boxed-title-size' },
  { id: 'boxed-title-weight', kind: 'number', says: "A boxed panel's title's weight, 100 to 900", init: 650, least: 100, most: 900, css: '--mg-boxed-title-weight' },
  { id: 'outline-tool', kind: 'px', says: "A side panel's head's icon tools' size, at the look's usual height", init: 22, least: 12, most: 48, css: '--mg-outline-tool' },
  { id: 'outline-tool-icon', kind: 'px', says: "The marks of a side panel's head's tools, at the look's usual size", init: 15, least: 8, most: 32, css: '--mg-outline-tool-icon' },
  { id: 'outline-tool-gap', kind: 'px', says: "The room between a side panel's head's tools", init: 2, least: 0, most: 16, css: '--mg-outline-tool-gap' },
  { id: 'outline-in', kind: 'px', says: "An outline's line's room at its left before its first level", init: 6, least: 0, most: 48, css: '--mg-outline-in' },
  { id: 'outline-step', kind: 'px', says: "How much further in an outline's line is for each level", init: 16, least: 0, most: 48, css: '--mg-outline-step' },
  { id: 'outline-height', kind: 'px', says: "An outline's line's height, at the look's usual height", init: 28, least: 14, most: 64, css: '--mg-outline-height' },
  { id: 'outline-small-height', kind: 'px', says: "A lesser outline line's height (a member under its channel), at the look's usual height", init: 26, least: 12, most: 64, css: '--mg-outline-small-height' },
  { id: 'outline-small-size', kind: 'px', says: "A lesser outline line's size of text, at the look's usual size", init: 12.5, least: 8, most: 32, css: '--mg-outline-small-size' },
  { id: 'outline-keys-size', kind: 'px', says: "The size of the keys said in a side panel's search box, at the look's usual size", init: 10.5, least: 8, most: 24, css: '--mg-outline-keys-size' },
  // Prose's page type (decision 0072), so a look matches another app's pages without CSS of its own: the room after a
  // paragraph and between list items, the second and third headings, code blocks, tables, links and the contents' title.
  { id: 'prose-gap', kind: 'px', says: 'The room after a paragraph, a list, a quote, a code block or a table in prose', init: 12, least: 0, most: 48, css: '--mg-prose-gap' },
  { id: 'prose-item-gap', kind: 'px', says: "The room between a list's items in prose", init: 3, least: 0, most: 24, css: '--mg-prose-item-gap' },
  { id: 'prose-h2-size', kind: 'px', says: "A second-level heading's size in prose, at the look's usual size", init: 20, least: 8, most: 64, css: '--mg-prose-h2-size' },
  { id: 'prose-h2-weight', kind: 'number', says: "A second-level heading's weight in prose, 100 to 900", init: 650, least: 100, most: 900, css: '--mg-prose-h2-weight' },
  { id: 'prose-h2-rule', kind: 'choice', says: 'Whether a second-level heading in prose has a rule under it', init: 'line', choices: ['line', 'none'], css: '--mg-prose-h2-rule', values: { line: '1', none: '0' } },
  { id: 'prose-h3-size', kind: 'px', says: "A third-level heading's size in prose, at the look's usual size", init: 16, least: 8, most: 64, css: '--mg-prose-h3-size' },
  { id: 'prose-h3-ink', kind: 'choice', says: "A third-level heading's ink in prose: the words', dim or faint", init: 'text', choices: ['text', 'dim', 'faint'], css: '--mg-prose-h3-ink', values: { text: 'inherit', dim: 'var(--mg-dim)', faint: 'var(--mg-faint)' } },
  { id: 'prose-h3-case', kind: 'choice', says: 'A third-level heading in prose as written or in capitals', init: 'as-written', choices: ['as-written', 'capitals'], css: '--mg-prose-h3-case', values: { 'as-written': 'none', capitals: 'uppercase' } },
  { id: 'prose-code-size', kind: 'px', says: "A code block's size of text in prose, at the look's usual size", init: 12.5, least: 8, most: 32, css: '--mg-prose-code-size' },
  { id: 'prose-code-head', kind: 'choice', says: "Whether a code block in prose has its head, its language and Copy", init: 'shown', choices: ['shown', 'none'], css: '--mg-prose-code-head', values: { shown: 'flex', none: 'none' } },
  { id: 'prose-code-line', kind: 'number', says: "A code block's line height in prose, as a share of its size", init: 1.55, least: 1, most: 3, css: '--mg-prose-code-line' },
  { id: 'prose-code-copy', kind: 'choice', says: "Whether a code block's head in prose has Copy", init: 'shown', choices: ['shown', 'none'], css: '--mg-prose-code-copy', values: { shown: 'inline-block', none: 'none' } },
  { id: 'prose-table-width', kind: 'choice', says: 'A table in prose as wide as its words, or the full width', init: 'fit', choices: ['fit', 'full'], css: '--mg-prose-table-width', values: { fit: 'auto', full: '100%' } },
  { id: 'prose-table-size', kind: 'px', says: "A table's size of text in prose, at the look's usual size", init: 13, least: 8, most: 32, css: '--mg-prose-table-size' },
  { id: 'prose-table-lines', kind: 'choice', says: "A table's lines in prose: round every cell, or between rows only", init: 'grid', choices: ['grid', 'rows'], css: '--mg-prose-table-sides', values: { grid: '1px', rows: '0px' } },
  // Prose's room round its blocks in a page (gap 58), the defaults as before: the room above a second heading, a quote
  // as a bar or boxed, a code block on the panel's ground in a box or on a grey ground with none, a table's rules' ink.
  { id: 'prose-h2-above', kind: 'px', says: 'The room above a second-level heading in prose, at the look\'s usual density', init: 22, least: 0, most: 96, css: '--mg-prose-h2-above' },
  { id: 'prose-quote', kind: 'choice', says: 'A quote in prose as a bar at its left, or boxed with room inside', init: 'bar', choices: ['bar', 'box'], css: '--mg-prose-quote-box', values: { bar: '0', box: '1' } },
  { id: 'prose-code-ground', kind: 'choice', says: "A code block in prose boxed on the panel's ground, or on a grey ground with no box", init: 'boxed', choices: ['boxed', 'grey'], css: '--mg-prose-code-grey', values: { boxed: '0', grey: '1' } },
  { id: 'prose-table-ink', kind: 'choice', says: "A table's rules in prose in the line's ink, or the words'", init: 'line', choices: ['line', 'text'], css: '--mg-prose-table-ink', values: { line: 'var(--mg-line)', text: 'currentColor' } },
  { id: 'prose-table-line', kind: 'number', says: "A table cell's line height in prose, as a share of its size; 0 is the prose's own", init: 0, least: 0, most: 3, css: '--mg-prose-table-line', zero: 'initial' },
  { id: 'prose-link-ink', kind: 'choice', says: "A link's ink in prose: the accent, or the words' own (underlined either way)", init: 'accent', choices: ['accent', 'text'], css: '--mg-prose-link', values: { accent: 'var(--mg-accent)', text: 'currentColor' } },
  { id: 'contents-title-size', kind: 'px', says: "The size of a document's contents' title, at the look's usual size", init: 11, least: 8, most: 24, css: '--mg-contents-title-size' },
  { id: 'backdrop-density', kind: 'number', says: "How many bubbles or petals, as a share of the number the window's size is given", init: 1, least: 0, most: 4 },
  { id: 'backdrop-speed', kind: 'number', says: 'How fast the bubbles drift or the petals fall, as a share', init: 1, least: 0, most: 4 },
  { id: 'backdrop-pops', kind: 'number', says: 'How likely a bubble is to pop at the end of its life rather than fade, 0 to 1', init: 0.5, least: 0, most: 1 },
  { id: 'table-stripe', kind: 'number', says: 'Strength of alternate table rows, zero for none', init: 0.035, least: 0, most: 1, css: '--mg-table-stripe' },
  { id: 'scroll-lane', kind: 'px', says: 'The width available to grab a scroll bar', init: 12, least: 12, most: 48, css: '--mg-scroll-lane' },
  { id: 'scroll-line', kind: 'px', says: 'The width of a scroll bar at rest', init: 4, least: 1, most: 48, css: '--mg-scroll-line' },
  { id: 'scroll-radius', kind: 'px', says: 'The corner radius of a scroll bar', init: 6, least: 0, most: 24, css: '--mg-scroll-radius' },
  { id: 'scroll-show', kind: 'choice', says: 'When scroll bars show', init: 'always', choices: ['always', 'hover', 'never'], css: '--mg-scroll-show', values: { always: '2', hover: '1', never: '0' } },
];

const UNITS: Record<NumberKind, string> = { px: 'a number of pixels', ms: 'a number of milliseconds', number: 'a number', lines: 'a whole number of lines', share: 'a share of the height, in hundredths' };

/** A value as a sentence quotes it. */
const quoted = (value: unknown): string => JSON.stringify(value) ?? String(value);
/** `a, b or c`. */
const either = (names: readonly string[]): string => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} or ${names.at(-1)}`);
/** 1st, 2nd, 3rd, 4th. */
const nth = (n: number): string => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;

/** Why `value` is not a line of text `token` takes, or null. */
function textRefusal(token: TextToken, value: unknown): string | null {
  const most = token.most ?? TEXT_MOST;
  const wants = `"${token.id}" is ${token.lines ? 'text' : 'a line of text'} of at most ${most} characters (by default ${quoted(token.init)})`;
  if (typeof value !== 'string') return `${wants}, not ${quoted(value)}.`;
  if (!token.lines && /[\r\n]/.test(value)) return `${wants}; a line has no line breaks.`;
  if (!token.blank && !value.trim()) return `${wants}, and is never empty.`;
  if ([...value].length > most) return `${wants}; this has ${[...value].length}.`;
  return null;
}

/** Why `value` is not a list `token` takes, or null. */
function listRefusal(token: ListToken, value: unknown): string | null {
  const least = token.least ?? 0;
  const most = token.most ?? LIST_MOST;
  const longest = token.longest ?? TEXT_MOST;
  const wants = `"${token.id}" is a list of ${least === 0 ? `at most ${most}` : `${least} to ${most}`} lines of text, each at most ${longest} characters (by default ${token.init.length} ${token.init.length === 1 ? 'line' : 'lines'})`;
  if (!Array.isArray(value)) return `${wants}, not ${quoted(value)}.`;
  if (value.length < least || value.length > most) return `${wants}; this has ${value.length}.`;
  for (const [at, one] of value.entries()) {
    if (typeof one !== 'string') return `${wants}; the ${nth(at + 1)} is ${quoted(one)}, not text.`;
    if (/[\r\n]/.test(one)) return `${wants}; the ${nth(at + 1)} has a line break.`;
    if (!one.trim()) return `${wants}; the ${nth(at + 1)} is empty.`;
    if ([...one].length > longest) return `${wants}; the ${nth(at + 1)} has ${[...one].length}.`;
  }
  return null;
}

/** Why `value` is not one of `token`'s choices, or null; a name written another way is pointed to. */
function choiceRefusal(token: ChoiceToken, value: unknown): string | null {
  const wants = `"${token.id}" is one of ${either(token.choices.map((one) => `"${one}"`))} (by default "${token.init}")`;
  if (typeof value === 'string' && token.choices.includes(value)) return null;
  const near = typeof value === 'string' ? token.choices.find((one) => one.toLowerCase() === value.trim().toLowerCase()) : undefined;
  return `${wants}, not ${quoted(value)}${near ? `; did you mean "${near}"?` : '.'}`;
}

/** The units a length written in CSS may take. */
const LENGTH_UNITS = ['px', 'em', 'rem', '%', 'vw', 'vh', 'vmin', 'vmax', 'svw', 'svh', 'dvw', 'dvh', 'lvw', 'lvh', 'cqw', 'cqh', 'cqi', 'cqb', 'cqmin', 'cqmax', 'ch', 'ex', 'lh'];
const LENGTH_MOST = 120;
const LENGTH_PIECE = new RegExp(`\\s+|(?:clamp|min|max|calc)\\(|[(),*/+-]|(?:\\d+\\.?\\d*|\\.\\d+)(?:${LENGTH_UNITS.join('|')})?(?![a-z%])`, 'gy');

/**
 * Why `text` is not a length written in CSS a token takes, or null: numbers with their units, `clamp`, `min`, `max` and
 * `calc` with their brackets closed, and `+ - * /`; at least one number with a unit, at most 120 characters. Nothing
 * else (no `var`, `url`, quotes, `;` or `}`), so a value from a file can never reach beyond its one variable.
 */
export function cssLengthRefusal(text: string): string | null {
  const said = text.trim();
  const takes = 'numbers with their units, clamp, min, max and calc, and + - * /';
  if (!said) return 'A length is never empty.';
  if (said.length > LENGTH_MOST) return `A length is at most ${LENGTH_MOST} characters; this has ${said.length}.`;
  LENGTH_PIECE.lastIndex = 0;
  let depth = 0;
  let united = false;
  let at = 0;
  while (at < said.length) {
    LENGTH_PIECE.lastIndex = at;
    const piece = LENGTH_PIECE.exec(said);
    if (!piece || piece.index !== at) return `A length takes only ${takes}; "${said.slice(at, at + 12)}" is not one of them.`;
    const one = piece[0];
    if (one.endsWith('(')) depth += 1;
    else if (one === ')') depth -= 1;
    else if (/[a-z%]$/.test(one)) united = true;
    if (depth < 0) return 'A length closes a bracket it never opened.';
    at += one.length;
  }
  if (depth !== 0) return 'A length leaves a bracket open.';
  if (!united && !/^0*\.?0*$/.test(said)) return `A length says its unit (as 24px or 3vw), not ${quoted(said)} alone.`;
  return null;
}

/** Why `value` is not one `token` takes, in a sentence naming it, what it takes and its default; null where it is one. */
export function tokenRefusal(token: Token, value: unknown): string | null {
  if (token.kind === 'text') return textRefusal(token, value);
  if (token.kind === 'list') return listRefusal(token, value);
  if (token.kind === 'choice') return choiceRefusal(token, value);
  if (token.kind === 'px' && token.lengths && typeof value === 'string' && /\d/.test(value)) {
    const why = cssLengthRefusal(value);
    return why && `"${token.id}" is ${UNITS.px} from ${token.least} to ${token.most} or a length written in CSS (by default ${token.init}): ${why}`;
  }
  const wants = `"${token.id}" is ${UNITS[token.kind]} from ${token.least} to ${token.most}${token.kind === 'px' && token.lengths ? ' or a length written in CSS' : ''} (by default ${token.init})`;
  if (typeof value !== 'number' || !Number.isFinite(value)) return `${wants}, not ${quoted(value)}.`;
  if (token.kind === 'lines' && !Number.isInteger(value)) return `${wants}, not ${value}.`;
  if (value < token.least || value > token.most) return `${wants}; ${value} is outside that.`;
  return null;
}

export interface TokensChecked {
  /** The values taken, by token (a list a copy that cannot change). */
  taken: Record<string, TokenValue>;
  /** A sentence for each value not taken: a token there is none of, or a value it does not take. */
  refused: string[];
}

/**
 * The values of `said` that `tokens` take, each checked on its own: a bad one is refused with a sentence and the others
 * are still taken, so one slip in a file never loses the rest.
 */
export function checkTokens(tokens: readonly Token[], said: Record<string, unknown>): TokensChecked {
  const taken: Record<string, TokenValue> = {};
  const refused: string[] = [];
  for (const [id, value] of Object.entries(said)) {
    const token = tokens.find((one) => one.id === id);
    if (!token) {
      const near = tokens.find((one) => one.id.replace(/-/g, '_') === id || one.id === id.replace(/_/g, '-'));
      refused.push(`There is no token "${id}"${near ? `; did you mean "${near.id}"?` : `: the tokens are ${tokens.map((one) => one.id).join(', ')}.`}`);
      continue;
    }
    const why = tokenRefusal(token, value);
    if (why) refused.push(why);
    else taken[id] = Array.isArray(value) ? Object.freeze([...(value as string[])]) : (value as number | string);
  }
  return { taken, refused };
}

/** Whether two values are the same: equal numbers or text, or lists of the same lines in the same order. */
export function sameValue(a: TokenValue | undefined, b: TokenValue | undefined): boolean {
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((one, at) => one === b[at]);
  return a === b;
}

/** Text as a CSS string, for `content: var(--x)`. */
export function cssString(text: string): string {
  return `"${text.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\r?\n/g, '\\A ')}"`;
}

/** A token's value as its CSS variable says it: `560ms`, `14px`, `16cqh`, the number, a choice's name or a quoted text. */
export function cssValueOf(token: Token, value: TokenValue): string {
  if (token.kind === 'text') return cssString(String(value));
  if (token.kind === 'choice') return token.values?.[String(value)] ?? String(value);
  if (token.kind === 'list') return '';
  if (value === 0 && token.zero) return token.zero;
  if (typeof value === 'string') return value.trim();
  return token.kind === 'px' ? `${value}px` : token.kind === 'ms' ? `${value}ms` : token.kind === 'share' ? `${value}cqh` : String(value);
}

/** Every CSS variable the tokens set, from their values (each token's `init` where it has none). */
export function tokensCss(tokens: readonly Token[], values: Record<string, TokenValue>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const one of tokens) if (one.kind !== 'list' && one.css) out[one.css] = cssValueOf(one, values[one.id] ?? one.init);
  return out;
}

/**
 * A backdrop scene's options with the backdrop tokens an app set laid over them (density, speed, and pops where the
 * scene has them); a token never set leaves the scene's own value.
 */
export function backdropOptions<T extends object>(options: T, set: Record<string, TokenValue>, pops: boolean): T {
  const out: Record<string, unknown> = { ...(options as Record<string, unknown>) };
  if (typeof set['backdrop-density'] === 'number') out.density = set['backdrop-density'];
  if (typeof set['backdrop-speed'] === 'number') out.speed = set['backdrop-speed'];
  if (pops && typeof set['backdrop-pops'] === 'number') out.pops = set['backdrop-pops'];
  return out as T;
}

export interface TokensApplied extends TokensChecked {
  /** The tokens whose value changed. */
  changed: string[];
}

type Heard = (changed: readonly string[]) => void;
/** Why a token an app defines cannot be had as it is, or null: its default must be one it takes. */
export function definedRefusal(token: Token): string | null {
  if (token.kind === 'choice') {
    if (!token.choices.length) return `The token "${token.id}" has no choices.`;
    if (new Set(token.choices).size !== token.choices.length) return `The token "${token.id}" names a choice twice.`;
    if (!token.choices.includes(token.init)) return `The token "${token.id}" starts at "${token.init}", which is not one of its choices (${either(token.choices.map((one) => `"${one}"`))}).`;
    return null;
  }
  if (token.kind === 'text' || token.kind === 'list') {
    const why = tokenRefusal(token, token.init);
    return why && `The token "${token.id}" starts at a value it does not take: ${why}`;
  }
  return token.init < token.least || token.init > token.most ? `The token "${token.id}" starts at ${token.init}, outside its own ${token.least} to ${token.most}.` : null;
}

/** Where the CSS variables go (the page's root; a stand-in in a test). */
type Root = { style: { setProperty(name: string, value: string): void; removeProperty(name: string): void } };

/**
 * The tokens an app has and the values it gave them (`app.tokens`). `apply` takes what it is given while the app runs:
 * the CSS variables on the page's root change at once and whoever listens is told, so a part drawn from the values
 * (the backdrop) takes them too, with no reload. A value refused keeps the last good one, said in a sentence.
 */
export class Tokens {
  private table = new Map<string, Token>(KIT_TOKENS.map((one) => [one.id, one]));
  private said: Record<string, TokenValue> = {};
  private heard = new Set<Heard>();
  private root: () => Root | null;

  constructor(root?: () => Root | null) {
    this.root = root ?? (() => (typeof document === 'undefined' ? null : document.documentElement));
  }

  /** Adds a token of the app's own beside the kit's (or replaces one of its name); the function handed back takes it away. */
  define(token: Token): () => void {
    const why = definedRefusal(token);
    if (why) throw new Error(why);
    this.table.set(token.id, token);
    return () => {
      if (this.table.get(token.id) !== token) return;
      if (this.said[token.id] !== undefined) {
        if (token.kind !== 'list' && token.css) this.root()?.style.removeProperty(token.css);
        delete this.said[token.id];
        for (const one of this.heard) one([token.id]);
      }
      this.table.delete(token.id);
    };
  }

  list(): Token[] {
    return [...this.table.values()];
  }

  /** A token's value: what was applied, else its default. */
  get(id: string): TokenValue {
    return this.said[id] ?? this.token(id).init;
  }

  /** A number token's value; one of another kind is a mistake in the app, said as one. */
  number(id: string): number {
    return this.kindOf(id, 'a number', (one) => one.kind !== 'text' && one.kind !== 'list' && one.kind !== 'choice') as number;
  }

  /** A text token's value. */
  text(id: string): string {
    return this.kindOf(id, 'text', (one) => one.kind === 'text') as string;
  }

  /** A list token's value, a list that cannot change. */
  lines(id: string): readonly string[] {
    return this.kindOf(id, 'a list', (one) => one.kind === 'list') as readonly string[];
  }

  /** A choice token's value: the name chosen. */
  choice(id: string): string {
    return this.kindOf(id, 'a choice', (one) => one.kind === 'choice') as string;
  }

  /** The values applied (not the defaults), for an app to keep or a part to lay over its own. */
  set(): Record<string, TokenValue> {
    return { ...this.said };
  }

  /** Every token's value. */
  values(): Record<string, TokenValue> {
    return Object.fromEntries(this.list().map((one) => [one.id, this.get(one.id)]));
  }

  /**
   * Applies values: each checked on its own, a refused one keeping its last good value. `whole` says the values given
   * are the whole look (a file read again): a token they do not name goes back to its default.
   */
  apply(values: Record<string, unknown>, ask: { whole?: boolean } = {}): TokensApplied {
    const { taken, refused } = checkTokens(this.list(), values);
    const next: Record<string, TokenValue> = ask.whole ? {} : { ...this.said };
    // Read whole, a value refused keeps its last good one rather than going back to the default.
    if (ask.whole) for (const id of Object.keys(values)) if (!(id in taken) && this.said[id] !== undefined) next[id] = this.said[id]!;
    Object.assign(next, taken);
    const changed = [...new Set([...Object.keys(this.said), ...Object.keys(next)])].filter((id) => !sameValue(this.said[id], next[id]));
    this.said = next;
    if (changed.length) {
      this.put(changed);
      for (const one of this.heard) one(changed);
    }
    return { taken, refused, changed };
  }

  /** Every token back to its default. */
  reset(): TokensApplied {
    return this.apply({}, { whole: true });
  }

  /** Hears each change, with the tokens it changed; the function handed back stops hearing. */
  listen(heard: Heard): () => void {
    this.heard.add(heard);
    return () => this.heard.delete(heard);
  }

  /** The CSS variables of the tokens changed, set on the root, or taken off where back to the default. */
  private put(changed: readonly string[]): void {
    const root = this.root();
    if (!root) return;
    for (const id of changed) {
      const token = this.table.get(id);
      if (!token || token.kind === 'list' || !token.css) continue;
      const value = this.said[id];
      if (value === undefined) root.style.removeProperty(token.css);
      else root.style.setProperty(token.css, cssValueOf(token, value));
    }
  }

  private token(id: string): Token {
    const token = this.table.get(id);
    if (!token) throw new Error(`There is no token "${id}": the tokens are ${this.list().map((one) => one.id).join(', ')}.`);
    return token;
  }

  private kindOf(id: string, said: string, is: (token: Token) => boolean): TokenValue {
    const token = this.token(id);
    if (!is(token)) throw new Error(`The token "${id}" is ${token.kind === 'list' ? 'a list' : token.kind === 'choice' ? 'a choice' : token.kind === 'text' ? 'text' : 'a number'}, not ${said}.`);
    return this.get(id);
  }
}
