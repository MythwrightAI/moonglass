// A page that is not the app's, in a frame of no origin (gap 137), a box put into full screen with its way out over its
// corner (gap 138), and such a page drawn in place in a message with a foot of its acts (gap 186); decision 0149.
//
// The frame is sandboxed with scripts and no same-origin access: it has no origin, no cookie and no storage, and is
// handed nothing of the page round it. The app reads the page (moon glass fetches nothing) and the kit puts a policy
// ahead of it (`framedPage`). All the page may say back is that it is ready and how tall it is; all it is told is what
// the app gives as `told` (the reader's colours), again whenever that changes.
//
// The full-screen box is the same element in full screen as out of it, so a page in it goes on running. Exit full screen
// is always there and shown only while the box is `:fullscreen`, so it is never missing in the frame or two before the
// browser says it went in; Escape is caught on its way down while one of these boxes is in full screen, so a dialog the
// box is in is not closed by it too.
//
//   const full = useFullScreen();
//   <FullBox full={full}><PageFrame id={id} html={html} label={name} tallest={480} fill={full.on} told={colours} /></FullBox>
//   <FullButton full={full} />
//   <ShownPage name="report.html" frame={({ fill, tallest }) => <PageFrame … />} acts={[{ label: 'Add to project…', run }]} />

import type { ComponentChildren, RefObject } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { FrameMay } from '../core/framed.ts';
import { framedPage, frameSaid, frameSandbox } from '../core/framed.ts';
import { tooltip } from '../core/tooltip.ts';
import { Glyph } from './glyphs.tsx';
import { Viewer } from './viewer.tsx';

export interface PageFrameProps {
  /** What the page says it is in its messages (`{ view: id, ready }`, `{ view: id, height }`). */
  id: string;
  /** The page's HTML as the app read it; `undefined` while it is being read, `null` where it could not be. */
  html?: string | null | undefined;
  /**
   * Or the address it is loaded from, which the app was handed (a way in that lasts a while, moonglass-98): still a
   * frame of no origin, its policy the server's to send. A new address draws a new frame; the same one keeps it.
   */
  src?: string;
  /** The frame itself, for what plays the page in it (`FramedPlayer`). */
  frameRef?: RefObject<HTMLIFrameElement | null>;
  /** Told each time the page in it has loaded. */
  onLoad?: () => void;
  /** Its name, said to a screen reader. */
  label: string;
  /** The tallest it grows to as its page says how tall it is. */
  tallest: number;
  /** As tall as the box it is in (full screen), the frame the same one so its page goes on. */
  fill?: boolean;
  /** The content policy put ahead of it; `framePolicy()`'s where none is given. */
  policy?: string;
  /**
   * What its page may do beyond its scripts (gap 290): send a form, open a dialog or a window, as a mockup or a site
   * running is let. Scripts alone where none is said; never its own origin.
   */
  may?: readonly FrameMay[];
  /** What the page is told as it says it is ready, and again as this changes (the reader's colours), as `{ theme: told }`. */
  told?: unknown;
  /** Said where it could not be read. */
  missing?: string;
}

/**
 * A web page of somebody else's shown in a frame that can reach nothing of the app's. A page in a frame of no
 * origin, as tall as it says up to `tallest`, or with `fill` the box's height.
 * @also embed a web page, iframe, sandbox, preview a website
 * @not shows a page; it is not a form.
 */
export function PageFrame({ id, html, src, label, tallest, fill = false, policy, may, told, missing = 'This page could not be shown.', frameRef, onLoad }: PageFrameProps) {
  const [height, setHeight] = useState(96);
  const own = useRef<HTMLIFrameElement>(null);
  const frame = frameRef ?? own;
  const now = useRef(told);
  now.current = told;
  const tell = () => frame.current?.contentWindow?.postMessage({ theme: now.current }, '*');
  useEffect(() => {
    const hear = (event: MessageEvent) => {
      // Only this frame's own page, saying one of the two things it may.
      if (event.source !== frame.current?.contentWindow) return;
      const said = frameSaid(event.data, id, tallest);
      if (said?.ready) tell();
      if (said?.height) setHeight(said.height);
    };
    window.addEventListener('message', hear);
    return () => window.removeEventListener('message', hear);
  }, [id, tallest]);
  useEffect(() => void (told !== undefined && tell()), [told]);
  const sandbox = frameSandbox(may);
  if (src !== undefined)
    return <iframe key={`${sandbox} ${src}`} ref={frame} class="mg-view-frame" title={label} sandbox={sandbox} src={src} style={{ height: fill ? '100%' : `${height}px` }} data-view-frame={id} onLoad={onLoad} />;
  if (html === null)
    return (
      <p class="mg-view-missing" role="status">
        {missing}
      </p>
    );
  if (html === undefined) return <p class="mg-view-missing">Reading {label}…</p>;
  return <iframe ref={frame} class="mg-view-frame" title={label} sandbox={sandbox} srcdoc={framedPage(html, policy)} style={{ height: fill ? '100%' : `${height}px` }} data-view-frame={id} onLoad={onLoad} />;
}

/** A box that can be put into full screen, whether it is, and the ways in and out. */
export interface FullScreen {
  box: RefObject<HTMLDivElement | null>;
  on: boolean;
  enter: () => void;
  leave: () => void;
}

const leaving = () => {
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
};

let heard = false;
/** Escape heard once for every box, caught on its way down, so a dialog the box is in is not closed by the same Escape. */
const hearEscape = () => {
  if (heard) return;
  heard = true;
  window.addEventListener(
    'keydown',
    (event) => {
      if (event.key !== 'Escape' || !document.fullscreenElement?.classList.contains('mg-full-box')) return;
      if (event.target instanceof Element && event.target.closest('.mg-speed-popup')) return;
      event.stopPropagation();
      event.preventDefault();
      leaving();
    },
    true,
  );
};

/** A box that can be put into full screen: `box` to a `FullBox`, `enter` to a `FullButton`. */
export function useFullScreen(): FullScreen {
  const box = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const told = () => {
      const now = Boolean(box.current) && document.fullscreenElement === box.current;
      setOn(now);
      // What has the keyboard is otherwise left behind, outside what shows.
      if (now) box.current?.querySelector<HTMLElement>('.mg-full-exit')?.focus();
    };
    document.addEventListener('fullscreenchange', told);
    hearEscape();
    return () => document.removeEventListener('fullscreenchange', told);
  }, []);
  return { box, on, enter: () => void box.current?.requestFullscreen().catch(() => {}), leave: leaving };
}

/**
 * The box that goes into full screen round what it holds; in full screen, Exit full screen over its corner.
 * @also full screen
 */
export function FullBox({ full, class: also, children }: { full: FullScreen; class?: string; children: ComponentChildren }) {
  return (
    <div ref={full.box} class={`mg-full-box${also ? ` ${also}` : ''}`} data-full={full.on ? '' : undefined}>
      {children}
      <button type="button" class="mg-full-exit" onClick={full.leave} {...tooltip('Exit full screen', 'Esc')}>
        Exit full screen
      </button>
    </div>
  );
}

/**
 * Full screen, a button drawn as a link, where the browser offers it.
 * @helper
 */
export function FullButton({ full, class: also }: { full: FullScreen; class?: string }) {
  if (typeof document === 'undefined' || !document.fullscreenEnabled) return null;
  return (
    <button type="button" class={`mg-button link mg-full-enter${also ? ` ${also}` : ''}`} onClick={full.enter}>
      Full screen
    </button>
  );
}

export interface ShownPageProps {
  /** Its name, at the foot after the paper clip and over it opened larger. */
  name: string;
  /** Its size in bytes, said opened larger. */
  size?: number;
  /** The frame, as tall as `tallest` or filling its box (`PageFrame`): drawn in place and again opened larger. */
  frame: (how: { fill: boolean; tallest: number }) => ComponentChildren;
  /** The tallest it is drawn in place (Mythwright's 480). */
  tallest?: number;
  /** The app's acts at the foot after Open larger and Full screen, and in the line opened larger (Add to project…). */
  acts?: readonly { label: string; run: () => void }[];
  /** Where a copy of it is saved from, as the app gives it: Save a copy at the foot, and opened larger. */
  save?: string;
}

/**
 * A page or a file drawn in place in a message, with Open larger, Full screen and Save under it. A page drawn in
 * place in a message (gap 186), as Mythwright's `.attached-view`: a box as wide as the message up to 760 px, the
 * frame over a foot of 12 px words in the dim ink, the paper clip and the name, then Open larger, Full screen, the
 * app's acts and Save a copy. Open larger is the viewer's plain look with the frame drawn in it 70% of the window
 * tall.
 */
export function ShownPage({ name, size, frame, tallest = 480, acts = [], save }: ShownPageProps) {
  const full = useFullScreen();
  const [larger, setLarger] = useState(false);
  return (
    <div class="mg-shown-page">
      <FullBox full={full}>{frame({ fill: full.on, tallest })}</FullBox>
      <div class="mg-shown-page-foot">
        <Glyph name="clip" />
        <span class="mg-shown-page-name">{name}</span>
        <span class="mg-shown-page-grow" />
        <button type="button" class="mg-button link" onClick={() => setLarger(true)}>
          Open larger
        </button>
        <FullButton full={full} />
        {acts.map((act) => (
          <button key={act.label} type="button" class="mg-button link" onClick={act.run}>
            {act.label}
          </button>
        ))}
        {save && (
          <a href={save} download={name}>
            Save a copy
          </a>
        )}
      </div>
      <Viewer
        items={[{ name, type: 'text/html', size, url: save, drawn: () => <LargerFrame frame={frame} /> }]}
        at={0}
        open={larger}
        onAt={() => {}}
        onClose={() => setLarger(false)}
        look="plain"
        acts={() => acts.map((act) => ({ label: act.label, run: () => (setLarger(false), act.run()) }))}
      />
    </div>
  );
}

/** The frame opened larger: its own full-screen box, 70% of the window tall. */
function LargerFrame({ frame }: { frame: ShownPageProps['frame'] }) {
  const full = useFullScreen();
  return <FullBox full={full}>{frame({ fill: full.on, tallest: Math.round(innerHeight * 0.7) })}</FullBox>;
}
