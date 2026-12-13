// Attachments as chips (decision 0038): each with a thumbnail or its kind, its name and size, and, while it is being
// sent, how far it has got; a click (or Enter) opens it in the viewer among the others, a × takes it away where that is
// allowed. The composer draws its own chips the same way and opens the same viewer before anything is sent.
//
//   <Attachments items={files} progress={(i) => uploads[i]} onRemove={(i) => drop(i)} label="Attached" />

import { useEffect, useMemo, useState } from 'preact/hooks';
import { sizeSaid } from '../core/compose.ts';
import { uploadSaid, viewKind } from '../core/viewers.ts';
import type { Viewable } from './viewer.tsx';
import { Viewer } from './viewer.tsx';

export interface AttachmentsProps {
  items: readonly Viewable[];
  label: string;
  /** How far each is in being sent, where it is being sent. */
  progress?: (index: number) => { loaded: number; total: number } | null;
  /** Takes one away; with none, no × is drawn. */
  onRemove?: (index: number) => void;
}

export function Attachments({ items, label, progress, onRemove }: AttachmentsProps) {
  const [viewing, setViewing] = useState<number | null>(null);
  const thumbs = useMemo(() => items.map((one) => (viewKind(one.name, one.type) === 'picture' ? (one.url ?? (one.file ? URL.createObjectURL(one.file) : null)) : null)), [items]);
  useEffect(() => () => thumbs.forEach((url, i) => url && !items[i]?.url && URL.revokeObjectURL(url)), [thumbs]);
  return (
    <>
      <ul class="mg-attachments" aria-label={label}>
        {items.map((one, i) => {
          const going = progress?.(i) ?? null;
          return (
            <li key={`${one.name}-${i}`} class="mg-attachment">
              <button type="button" class="mg-attachment-open" aria-label={`View ${one.name}`} onClick={() => setViewing(i)}>
                {thumbs[i] ? <img class="mg-attachment-thumb" src={thumbs[i]!} alt="" /> : <span class="mg-attachment-kind">{(one.name.split('.').pop() ?? '').slice(0, 4).toUpperCase()}</span>}
                <span class="mg-attachment-name">{one.name}</span>
                {one.size !== undefined && <span class="mg-attachment-size">{sizeSaid(one.size)}</span>}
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
            </li>
          );
        })}
      </ul>
      <Viewer items={items} at={viewing ?? 0} open={viewing !== null} onAt={setViewing} onClose={() => setViewing(null)} />
    </>
  );
}
