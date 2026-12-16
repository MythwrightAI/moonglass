// Attachments as chips (decision 0038): each with a thumbnail or its kind, its name and size, and, while it is being
// sent, how far it has got; a click (or Enter) opens it in the viewer among the others, a × takes it away where that is
// allowed. The composer draws its own chips the same way and opens the same viewer before anything is sent. An app may
// put its own acts beside a file (gap 131, Mythwright's Add to project…), say where it is under its name, and open it
// its own way (a project's file beside the channel) in place of the viewer.
//
//   <Attachments items={files} progress={(i) => uploads[i]} onRemove={(i) => drop(i)} label="Attached" />
//   <Attachments items={files} label="Attached" acts={(i) => [{ label: 'Add to project…', run: () => place(i) }]} />
//   <Attachments items={files} label="Attached" look="message" />     pictures as themselves, files as quiet chips

import { useEffect, useMemo, useState } from 'preact/hooks';
import { sizeSaid } from '../core/compose.ts';
import { uploadSaid, viewKind } from '../core/viewers.ts';
import { tooltip } from '../core/tooltip.ts';
import type { Viewable } from './viewer.tsx';
import { Viewer } from './viewer.tsx';
import { Glyph } from './glyphs.tsx';

export interface AttachmentsProps {
  items: readonly Viewable[];
  label: string;
  /** How far each is in being sent, where it is being sent. */
  progress?: (index: number) => { loaded: number; total: number } | null;
  /** Takes one away; with none, no × is drawn. */
  onRemove?: (index: number) => void;
  /** The app's own acts on a file, drawn as quiet links beside its chip (gap 131: Add to project…); none where it gives none. */
  acts?: (index: number) => readonly AttachmentAct[] | null | undefined;
  /** Words under a file's name in place of its size: where it is kept (a project's file). */
  note?: (index: number) => string | null | undefined;
  /** Opens a file the app's way (beside the channel); true where it did, and the viewer is not opened. */
  onOpen?: (index: number) => boolean;
  /**
   * `message` (gap 203): files as a message shows them. A picture drawn as itself (at most 320 by 220 px, in a line, no
   * words), opened in the viewer's plain look with the app's acts in its line; any other file a chip 30 px tall at
   * 12.5 px, a paper clip, its name and its size faint, its acts beside it.
   */
  look?: 'message';
}

/** An act of the app's beside a file. */
export interface AttachmentAct {
  label: string;
  run: () => void;
  /** What it does, said as it is pointed at. */
  tip?: string;
}

/**
 * Files as chips with a thumbnail, a name and how far each has been sent, opened in the viewer.
 * @also photos, images, documents, uploads, PDF, files of one thing
 */
export function Attachments({ items, label, progress, onRemove, acts, note, onOpen, look }: AttachmentsProps) {
  const [viewing, setViewing] = useState<number | null>(null);
  const thumbs = useMemo(() => items.map((one) => (viewKind(one.name, one.type) === 'picture' ? (one.url ?? (one.file ? URL.createObjectURL(one.file) : null)) : null)), [items]);
  useEffect(() => () => thumbs.forEach((url, i) => url && !items[i]?.url && URL.revokeObjectURL(url)), [thumbs]);
  return (
    <>
      <ul class={`mg-attachments${look === 'message' ? ' is-message' : ''}`} aria-label={label}>
        {items.map((one, i) => {
          const going = progress?.(i) ?? null;
          const under = note?.(i) ?? null;
          // A message's picture: itself, a press opening it; its acts are offered where it is opened.
          if (look === 'message' && thumbs[i]) {
            return (
              <li key={`${one.name}-${i}`} class="mg-attachment mg-attachment-picture">
                <button type="button" class="mg-attachment-open" aria-label={`View ${one.name}`} {...tooltip(one.size !== undefined ? `${one.name} · ${sizeSaid(one.size)}` : one.name)} onClick={() => (onOpen?.(i) ? undefined : setViewing(i))}>
                  <img src={thumbs[i]!} alt={one.name} />
                </button>
              </li>
            );
          }
          const chip = look === 'message' && !going && !onRemove ? (
            <button type="button" class="mg-attachment-open" aria-label={`View ${one.name}`} onClick={() => (onOpen?.(i) ? undefined : setViewing(i))}>
              <Glyph name="clip" />
              <span class="mg-attachment-name">{one.name}</span>
              {under ? <span class="mg-attachment-size">{under}</span> : one.size !== undefined && <span class="mg-attachment-size">{sizeSaid(one.size)}</span>}
            </button>
          ) : (
            <>
              <button type="button" class="mg-attachment-open" aria-label={`View ${one.name}`} onClick={() => (onOpen?.(i) ? undefined : setViewing(i))}>
                {thumbs[i] ? <img class="mg-attachment-thumb" src={thumbs[i]!} alt="" /> : <span class="mg-attachment-kind">{(one.name.split('.').pop() ?? '').slice(0, 4).toUpperCase()}</span>}
                {under ? (
                  <span class="mg-attachment-words">
                    <span class="mg-attachment-name">{one.name}</span>
                    <span class="mg-attachment-note">{under}</span>
                  </span>
                ) : (
                  <>
                    <span class="mg-attachment-name">{one.name}</span>
                    {one.size !== undefined && <span class="mg-attachment-size">{sizeSaid(one.size)}</span>}
                  </>
                )}
              </button>
              {going && (
                <span class="mg-attachment-progress" role="progressbar" aria-label={`${one.name}: ${uploadSaid(going.loaded, going.total)}`} aria-valuemin={0} aria-valuemax={going.total} aria-valuenow={going.loaded}>
                  <span style={{ width: `${going.total ? Math.min(100, (going.loaded / going.total) * 100) : 0}%` }} />
                </span>
              )}
              {onRemove && (
                <button type="button" class="mg-attachment-remove" aria-label={`Remove ${one.name}`} onClick={() => onRemove(i)}>
                  ×
                </button>
              )}
            </>
          );
          const own = acts?.(i) ?? [];
          // A file with acts of the app's: the chip and its acts side by side, the acts outside its box.
          return own.length ? (
            <li key={`${one.name}-${i}`} class="mg-attachment-copy">
              <span class="mg-attachment">{chip}</span>
              {own.map((act) => (
                <button key={act.label} type="button" class="mg-attachment-act" onClick={act.run} {...(act.tip ? tooltip(act.tip) : {})}>
                  {act.label}
                </button>
              ))}
            </li>
          ) : (
            <li key={`${one.name}-${i}`} class="mg-attachment">
              {chip}
            </li>
          );
        })}
      </ul>
      <Viewer
        items={items}
        at={viewing ?? 0}
        open={viewing !== null}
        onAt={setViewing}
        onClose={() => setViewing(null)}
        {...(look === 'message' ? { look: 'plain' as const, acts: (at: number) => (acts?.(at) ?? []).map((act) => ({ label: act.label, run: () => (setViewing(null), act.run()) })) } : {})}
      />
    </>
  );
}
