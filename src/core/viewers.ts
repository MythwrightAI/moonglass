// Attachments and their viewers (decision 0038), pure: what kind of thing a file is, by its type and its name; a CSV
// read into rows (quotes, commas and new lines in them); a picture's scale to fit its box, at 100%, and zoomed in steps;
// where the arrows go in a carousel; how far an upload has got, said as a person reads it. The bindings draw them
// (`src/preact/viewer.tsx`, `src/preact/attachments.tsx`).

/** What a viewer shows a file as. */
export type ViewKind = 'picture' | 'video' | 'audio' | 'pdf' | 'table' | 'text' | 'other';

const TEXT_NAMES = /\.(txt|md|json|ts|tsx|js|mjs|css|html|toml|yaml|yml|rs|py|sh|log|xml|svg)$/i;

/** The kind a file is shown as, by its type, or its name where the type says nothing. */
export function viewKind(name: string, type: string): ViewKind {
  const t = type.toLowerCase();
  if (/^image\/(png|jpeg|gif|webp|avif|svg\+xml|bmp)$/.test(t) || (!t && /\.(png|jpe?g|gif|webp|avif|bmp)$/i.test(name))) return 'picture';
  if (t.startsWith('video/') || (!t && /\.(mp4|webm|mov)$/i.test(name))) return 'video';
  if (t.startsWith('audio/') || (!t && /\.(mp3|wav|ogg|m4a|flac)$/i.test(name))) return 'audio';
  if (t === 'application/pdf' || /\.pdf$/i.test(name)) return 'pdf';
  if (t === 'text/csv' || /\.csv$/i.test(name)) return 'table';
  if (t.startsWith('text/') || t === 'application/json' || TEXT_NAMES.test(name)) return 'text';
  return 'other';
}

/**
 * A CSV's rows: fields split at commas (or `separator`), a field in double quotes holding commas, new lines and doubled
 * quotes; at most `most` rows read. A last empty line is no row.
 */
export function csvRows(text: string, most = 100_000, separator = ','): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  let i = 0;
  const endRow = () => {
    row.push(field);
    rows.push(row);
    row = [];
    field = '';
  };
  while (i < text.length && rows.length < most) {
    const c = text[i]!;
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"';
        i += 2;
        continue;
      }
      if (c === '"') quoted = false;
      else field += c;
      i += 1;
      continue;
    }
    if (c === '"' && field === '') quoted = true;
    else if (c === separator) {
      row.push(field);
      field = '';
    } else if (c === '\n' || c === '\r') {
      endRow();
      if (c === '\r' && text[i + 1] === '\n') i += 1;
    } else field += c;
    i += 1;
  }
  if ((field !== '' || row.length) && rows.length < most) endRow();
  return rows;
}

/** The scale that fits a picture whole in a box, never above 100%. */
export function fitScale(width: number, height: number, boxWidth: number, boxHeight: number): number {
  if (!(width > 0) || !(height > 0)) return 1;
  return Math.min(1, boxWidth / width, boxHeight / height);
}

/** The zoom steps a viewer goes through: from an eighth to eight times. */
export const ZOOMS = [0.125, 0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4, 6, 8];

/** The next zoom step in (`+1`) or out (`-1`) from `scale`. */
export function zoomStep(scale: number, way: 1 | -1): number {
  if (way > 0) return ZOOMS.find((one) => one > scale + 1e-9) ?? ZOOMS.at(-1)!;
  return [...ZOOMS].reverse().find((one) => one < scale - 1e-9) ?? ZOOMS[0]!;
}

/** Where a carousel goes from `at` of `count`: the arrows a step (round the ends), Home and End to the first and last. */
export function carouselStep(at: number, key: string, count: number): number | null {
  if (count <= 0) return null;
  if (key === 'ArrowRight') return (at + 1) % count;
  if (key === 'ArrowLeft') return (at - 1 + count) % count;
  if (key === 'Home') return 0;
  if (key === 'End') return count - 1;
  return null;
}

/** How much of a file has gone: "1.2 MB of 3.4 MB, 35%", or "Sent" once whole. */
export function uploadSaid(loaded: number, total: number): string {
  if (total > 0 && loaded >= total) return 'Sent';
  const size = (bytes: number) => (bytes < 1024 ? `${bytes} B` : bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);
  return total > 0 ? `${size(loaded)} of ${size(total)}, ${Math.floor((loaded / total) * 100)}%` : `${size(loaded)} sent`;
}
