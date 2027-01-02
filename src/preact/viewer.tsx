// Attachments seen whole (decision 0038): a viewer over the page, by presence, of one file of several at a time, with
// its name, where it is among them, Previous and Next (the arrows, round the ends) and a strip of the others. A
// picture fits its box, or is seen at 100% or zoomed (+, −, 0 to fit, 1 for 100%) and panned; a video or a sound plays
// in the browser's own player; a PDF in the browser's own viewer where it has one; a CSV as a windowed table; text as
// it is. Anything else says what it is and offers to save it. Esc closes, and the keyboard goes back where it was.
// `look="plain"` is a small dialog near the top: the file over a line of its name, size and acts (gap 203). What the kit
// does not show itself an app draws in its place (`drawn`, gap 141).
//
//   <Viewer items={files} at={0} open={shown} onAt={setAt} onClose={() => setShown(false)} />

import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { sizeSaid } from '../core/compose.ts';
import { carouselStep, csvRows, fitScale, viewKind, zoomStep } from '../core/viewers.ts';
import { markOwnWords } from '../core/ownwords.ts';
import type { Row, TableSource } from '../core/windowed.ts';
import { BarMenu } from './composerbar.tsx';
import { OnBody } from './onbody.tsx';
import { Presence, keepFocus } from './presence.tsx';
import { RoundStop } from './roundstops.tsx';
import { TableView } from './table.tsx';

/** A thing to view: a file, or what an app has of one (a name, a type, an address or its bytes). */
export interface Viewable {
  name: string;
  type: string;
  /** Its size in bytes, said beside its name. */
  size?: number;
  /** Where it is: an address the page may load (a blob, its server's). */
  url?: string;
  /** Its bytes, where it is in hand (a file chosen, not yet sent). */
  file?: Blob;
  /**
   * Drawn by the app in the viewer's place (gap 141): what the kit does not show itself, as a hand-back's pictures then
   * its parts as prose, or a page in a frame. Save is offered only where it has an address or bytes.
   */
  drawn?: () => ComponentChildren;
}

type ViewerActionsList = NonNullable<ReturnType<NonNullable<ViewerProps['acts']>>>;

export interface ViewerProps {
  items: readonly Viewable[];
  at: number;
  open: boolean;
  onAt: (at: number) => void;
  onClose: () => void;
  /**
   * `plain` (gap 203): a dialog 620 px wide near the top, the file over a line of its name, its size, the app's acts and
   * Save a copy of it, with no head, buttons or strip; the arrows still step along the others.
   */
  look?: 'plain';
  /** The app's acts on the file shown, beside Save or in More actions where space is short. Plain keeps them in its line. */
  acts?: (at: number) => readonly { label: string; run: () => void }[] | null | undefined;
}

/** Keep the full row measurable while folded, so a change of file, type size or room can bring it back. */
function ViewerActions({ actions }: { actions: ViewerActionsList }) {
  const room = useRef<HTMLDivElement>(null);
  const row = useRef<HTMLDivElement>(null);
  const more = useRef<HTMLButtonElement>(null);
  const [folded, setFolded] = useState(false);
  const [open, setOpen] = useState(false);
  const transfer = useRef(false);
  useLayoutEffect(() => {
    const fit = () => {
      const next = row.current!.offsetWidth > room.current!.clientWidth;
      if (next === folded) return;
      transfer.current = open || room.current!.contains(document.activeElement);
      setOpen(false);
      setFolded(next);
    };
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(room.current!);
    watch.observe(row.current!);
    return () => watch.disconnect();
  }, [folded, open]);
  useLayoutEffect(() => {
    if (transfer.current) (folded ? more.current : row.current?.querySelector('button'))?.focus();
    transfer.current = false;
  }, [folded]);
  return (
    <div class="mg-viewer-actions" ref={room}>
      <div ref={row} class="mg-viewer-buttons" style={folded ? { visibility: 'hidden', position: 'absolute' } : undefined}>
        {actions.map((act) => <button type="button" class="mg-viewer-button" onClick={act.run}>{act.label}</button>)}
      </div>
      {folded && (
        <>
          <button ref={more} type="button" class="mg-viewer-button" aria-label="More actions" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>…</button>
          <BarMenu open={open} opener={more} tabCloses label="More actions" lines={actions.map(({ label }, i) => ({ id: String(i), name: label }))}
            close={() => setOpen(false)} choose={(id) => {
              setOpen(false);
              more.current?.focus();
              actions[Number(id)]?.run();
            }} />
        </>
      )}
    </div>
  );
}

/** An address for each item: its own, or one made for its bytes, let go when the viewer no longer needs it. */
function useAddresses(items: readonly Viewable[]): string[] {
  const made = useMemo(() => items.map((one) => one.url ?? (one.file ? URL.createObjectURL(one.file) : '')), [items]);
  useEffect(() => () => made.forEach((url, i) => !items[i]?.url && url && URL.revokeObjectURL(url)), [made]);
  return made;
}

/**
 * Files seen whole over the page: a picture zoomed, a video or a sound played, a PDF, a CSV as a table, text.
 * @also photo, image, picture opened large, lightbox, PDF, sheet music, audio, sound, video, slideshow, zoom,
 *   preview a file
 * @not opens over the whole page, not inside a panel; a picture inside a panel is `PreviewBox`.
 */
export function Viewer({ items, at, open, onAt, onClose, look, acts }: ViewerProps) {
  const addresses = useAddresses(items);
  const panel = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLElement | null>(null);
  const item = items[Math.min(at, items.length - 1)];
  useLayoutEffect(() => {
    if (!open) return;
    back.current = document.activeElement as HTMLElement | null;
    panel.current?.focus({ preventScroll: true });
    return () => back.current?.focus?.();
  }, [open]);
  // Going to another file takes away what was shown, the keyboard with it where it was there: the window takes it then.
  useLayoutEffect(() => {
    if (open && (!document.activeElement || document.activeElement === document.body)) panel.current?.focus({ preventScroll: true });
  }, [at, item?.name]);
  const actions = item && open && look !== 'plain' ? acts?.(at) : null;
  const onKeyDown = (event: KeyboardEvent) => {
    if ((event.target as HTMLElement).closest('input, textarea, video, audio, [role="grid"]') && event.key !== 'Escape') return;
    // A text opened large is what is read; of anything else, what is said of it.
    if (panel.current && markOwnWords(event, panel.current.querySelector('.mg-viewer-text') ?? panel.current)) return event.stopPropagation();
    const to = carouselStep(at, event.key, items.length);
    if (event.key === 'Escape') onClose();
    else if (to !== null && !event.altKey && !event.ctrlKey && !event.metaKey) onAt(to);
    else return;
    event.preventDefault();
    event.stopPropagation();
  };
  return (
    <OnBody>
    <Presence show={open} kind="fade">
      <div class={`mg-scrim mg-viewer-scrim${look === 'plain' ? ' is-plain' : ''}`} onPointerDown={(event) => event.target === event.currentTarget && onClose()} onMouseDown={keepFocus}>
        <RoundStop of={panel} to="last" />
        <div ref={panel} class={`mg-viewer${look === 'plain' ? ' is-plain' : ''}`} role="dialog" aria-modal="true" aria-label={item ? `${item.name}, ${at + 1} of ${items.length}` : 'Nothing to view'} tabIndex={-1} onKeyDown={onKeyDown}>
          {item && look === 'plain' && (
            <>
              <div class="mg-viewer-plain">
                <Shown key={`${at}-${item.name}`} item={item} url={addresses[at] ?? ''} plain />
              </div>
              <div class="mg-viewer-line">
                <strong class="mg-viewer-name">{item.name}</strong>
                {item.size !== undefined && <span class="mg-viewer-said">{sizeSaid(item.size)}</span>}
                <span class="mg-viewer-grow" />
                {(acts?.(at) ?? []).map((act) => (
                  <button key={act.label} type="button" class="mg-viewer-act" onClick={act.run}>
                    {act.label}
                  </button>
                ))}
                {addresses[at] && (
                  <a class="mg-viewer-save" href={addresses[at]} download={item.name}>
                    Save a copy of it
                  </a>
                )}
              </div>
            </>
          )}
          {item && look !== 'plain' && (
            <>
              <header class="mg-viewer-head">
                <span class="mg-viewer-name">{item.name}</span>
                <span class="mg-viewer-said">
                  {item.size !== undefined ? `${sizeSaid(item.size)} · ` : ''}
                  {at + 1} of {items.length}
                </span>
                {!!actions?.length && <ViewerActions actions={actions} />}
                {addresses[at] && (
                  <a class="mg-viewer-button" href={addresses[at]} download={item.name}>
                    Save
                  </a>
                )}
                <button type="button" class="mg-viewer-button" aria-label="Close" onClick={onClose}>
                  ×
                </button>
              </header>
              <div class="mg-viewer-stage">
                {items.length > 1 && (
                  <button type="button" class="mg-viewer-step mg-viewer-before" aria-label="The one before" onClick={() => onAt(carouselStep(at, 'ArrowLeft', items.length)!)}>
                    ‹
                  </button>
                )}
                <Shown key={`${at}-${item.name}`} item={item} url={addresses[at] ?? ''} />
                {items.length > 1 && (
                  <button type="button" class="mg-viewer-step mg-viewer-after" aria-label="The one after" onClick={() => onAt(carouselStep(at, 'ArrowRight', items.length)!)}>
                    ›
                  </button>
                )}
              </div>
              {items.length > 1 && (
                <div class="mg-viewer-strip" role="tablist" aria-label="Attachments">
                  {items.map((one, i) => (
                    <button key={i} type="button" role="tab" class="mg-viewer-thumb" aria-selected={i === at} aria-label={one.name} onClick={() => onAt(i)}>
                      {viewKind(one.name, one.type) === 'picture' ? <img src={addresses[i]} alt="" /> : <span>{one.name.split('.').pop()?.toUpperCase()}</span>}
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
        <RoundStop of={panel} to="first" />
      </div>
    </Presence>
    </OnBody>
  );
}

/** The one item shown, as its kind is shown. */
function Shown({ item, url, plain }: { item: Viewable; url: string; plain?: boolean }) {
  if (item.drawn) return <div class={`mg-viewer-drawn${plain ? ' is-plain' : ''}`}>{item.drawn()}</div>;
  const kind = viewKind(item.name, item.type);
  // In the plain look a picture is itself, fitted to the dialog's width and most of the window's height.
  if (kind === 'picture' && plain) return <img class="mg-viewer-picture-plain" src={url} alt={item.name} />;
  if (kind === 'picture') return <Picture url={url} name={item.name} />;
  if (kind === 'video') return <video class="mg-viewer-media" src={url} controls aria-label={item.name} />;
  if (kind === 'audio') return <audio class="mg-viewer-audio" src={url} controls aria-label={item.name} />;
  if (kind === 'pdf') return <object class="mg-viewer-pdf" data={url} type="application/pdf" aria-label={item.name}><Other item={item} url={url} said="This browser shows no PDF here." /></object>;
  if (kind === 'table' || kind === 'text') return <Words item={item} url={url} kind={kind} />;
  return <Other item={item} url={url} said="This kind of file cannot be shown here." />;
}

/** A picture: fitted, at 100% or zoomed by the buttons and keys, panned by dragging or scrolling where it is larger. */
function Picture({ url, name }: { url: string; name: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [natural, setNatural] = useState<{ width: number; height: number } | null>(null);
  const [scale, setScale] = useState<number | 'fit'>('fit');
  const [room, setRoom] = useState({ width: 800, height: 500 });
  useLayoutEffect(() => {
    const watch = new ResizeObserver(([entry]) => entry && setRoom({ width: entry.contentRect.width, height: entry.contentRect.height }));
    watch.observe(box.current!);
    return () => watch.disconnect();
  }, []);
  const fitted = natural ? fitScale(natural.width, natural.height, room.width, room.height) : 1;
  const now = scale === 'fit' ? fitted : scale;
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === '+' || event.key === '=') setScale(zoomStep(now, 1));
    else if (event.key === '-') setScale(zoomStep(now, -1));
    else if (event.key === '0') setScale('fit');
    else if (event.key === '1') setScale(1);
    else return;
    event.preventDefault();
  };
  // Ctrl and the wheel (a pinch on a touchpad) zoom about the pointer; the listener is not passive, so the page's own zoom is
  // kept from it.
  const nowRef = useRef(now);
  nowRef.current = now;
  const aim = useRef<{ x: number; y: number; from: number } | null>(null);
  useEffect(() => {
    const element = box.current!;
    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      const rect = element.getBoundingClientRect();
      aim.current = { x: event.clientX - rect.left, y: event.clientY - rect.top, from: nowRef.current };
      setScale(zoomStep(nowRef.current, event.deltaY < 0 ? 1 : -1));
    };
    element.addEventListener('wheel', onWheel, { passive: false });
    return () => element.removeEventListener('wheel', onWheel);
  }, []);
  // What was under the pointer stays under it as the scale changes.
  useLayoutEffect(() => {
    const at = aim.current;
    const element = box.current;
    if (!at || !element || at.from === now) return;
    aim.current = null;
    const ratio = now / at.from;
    element.scrollLeft = (element.scrollLeft + at.x) * ratio - at.x;
    element.scrollTop = (element.scrollTop + at.y) * ratio - at.y;
  }, [now]);
  // A drag pans a picture larger than its box; a press on the zoom's buttons is theirs, never taken by the drag.
  const drag = useRef<{ x: number; y: number; left: number; top: number } | null>(null);
  return (
    <div class="mg-viewer-picture" ref={box} tabIndex={0} aria-label={`${name}, ${Math.round(now * 100)}%: + and − zoom, 0 fits, 1 is 100%`} onKeyDown={onKeyDown}
      onDblClick={(event) => {
        if ((event.target as Element).closest('.mg-viewer-zoom')) return;
        const rect = box.current!.getBoundingClientRect();
        aim.current = { x: event.clientX - rect.left, y: event.clientY - rect.top, from: now };
        setScale(scale === 'fit' && fitted < 1 ? 1 : 'fit');
      }}
      onPointerDown={(event) => {
        if (event.button !== 0 || (event.target as Element).closest('.mg-viewer-zoom')) return;
        const element = box.current!;
        drag.current = { x: event.clientX, y: event.clientY, left: element.scrollLeft, top: element.scrollTop };
        element.setPointerCapture(event.pointerId);
      }}
      onPointerMove={(event) => {
        if (!drag.current) return;
        box.current!.scrollLeft = drag.current.left - (event.clientX - drag.current.x);
        box.current!.scrollTop = drag.current.top - (event.clientY - drag.current.y);
      }}
      onPointerUp={() => (drag.current = null)}
    >
      <img src={url} alt={name} draggable={false} onLoad={(event) => setNatural({ width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight })} style={natural ? { width: `${natural.width * now}px`, height: `${natural.height * now}px` } : { maxWidth: '100%', maxHeight: '100%' }} />
      <div class="mg-viewer-zoom" role="group" aria-label="Zoom">
        <button type="button" aria-label="Zoom out" onClick={() => setScale(zoomStep(now, -1))}>
          −
        </button>
        <button type="button" class="mg-viewer-zoom-said" onClick={() => setScale(scale === 'fit' ? 1 : 'fit')}>
          {scale === 'fit' ? `Fit · ${Math.round(now * 100)}%` : `${Math.round(now * 100)}%`}
        </button>
        <button type="button" aria-label="Zoom in" onClick={() => setScale(zoomStep(now, 1))}>
          +
        </button>
      </div>
    </div>
  );
}

/** A CSV as a windowed table, or text as it is: read when shown. */
function Words({ item, url, kind }: { item: Viewable; url: string; kind: 'table' | 'text' }) {
  const [text, setText] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  useEffect(() => {
    let gone = false;
    (item.file ? item.file.text() : fetch(url).then((answer) => answer.text())).then((read) => !gone && setText(read), (error: Error) => !gone && setFailed(`It could not be read: ${error.message}`));
    return () => void (gone = true);
  }, [url]);
  const source = useMemo((): TableSource | null => {
    if (kind !== 'table' || text === null) return null;
    const rows = csvRows(text);
    const head = rows[0] ?? [];
    const fields = head.map((name, i) => ({ id: `c${i}`, name: name || `Column ${i + 1}`, width: 140 }));
    const body: Row[] = rows.slice(1).map((one) => Object.fromEntries(fields.map((field, i) => [field.id, one[i] ?? ''])));
    return { fields, count: () => body.length, stands: () => 'here', read: (from, to) => body.slice(from, to) };
  }, [text, kind]);
  if (failed) return <p class="mg-viewer-other">{failed}</p>;
  if (text === null) return <p class="mg-viewer-other">Reading…</p>;
  if (source) {
    return (
      <div class="mg-viewer-table">
        <TableView source={source} label={item.name} />
      </div>
    );
  }
  return (
    <pre class="mg-viewer-text" tabIndex={0} aria-label={item.name} onKeyDown={(event) => markOwnWords(event, event.currentTarget)}>
      {text}
    </pre>
  );
}

function Other({ item, url, said }: { item: Viewable; url: string; said: string }) {
  return (
    <div class="mg-viewer-other">
      <p>
        {item.name}: {said}
      </p>
      <a class="mg-viewer-button" href={url} download={item.name}>
        Save it
      </a>
    </div>
  );
}
