// A place to drop files (gap 194, decision 0149), as Mythwright's record's Attachments draws it (`.record-files-add`):
// a dashed box of words and Choose a file, taking the keyboard so a picture copied is pasted into it, and lit while
// files are carried over it. The files are the app's: it is handed them, and sends them where it will.
//
//   <DropFiles onFiles={(files) => add(files)} />
//   const drop = useFileDrop(add); <div {...drop.hears} data-over={drop.over || undefined}>…</div>   a larger place

import { useRef, useState } from 'preact/hooks';

/** What a place hears of files dropped or pasted on it, and whether files are carried over it now. */
export function useFileDrop(onFiles: (files: File[]) => void, may = true) {
  const [over, setOver] = useState(false);
  const hears = may
    ? {
        onPaste: (event: ClipboardEvent) => {
          const files = [...(event.clipboardData?.files ?? [])];
          if (files.length) (event.preventDefault(), onFiles(files));
        },
        onDragOver: (event: DragEvent) => {
          if (![...(event.dataTransfer?.types ?? [])].includes('Files')) return;
          event.preventDefault();
          setOver(true);
        },
        onDragLeave: (event: DragEvent) => {
          if (!(event.currentTarget as Element).contains(event.relatedTarget as Node | null)) setOver(false);
        },
        onDrop: (event: DragEvent) => {
          const files = [...(event.dataTransfer?.files ?? [])];
          if (!files.length) return;
          event.preventDefault();
          setOver(false);
          onFiles(files);
        },
      }
    : {};
  return { over, hears };
}

export interface DropFilesProps {
  onFiles: (files: File[]) => void;
  /** The words before the button. */
  words?: string;
  /** The button's words. */
  choose?: string;
  /** Whether several may be chosen at once (the default). */
  multiple?: boolean;
  /** What the browser's chooser offers (`accept`), as `image/*`. */
  accept?: string;
  /** Said to a screen reader. */
  label?: string;
}

/**
 * A dashed box of words and Choose a file, a place to drop or paste files.
 * @also upload, add a photo, add a file, drag and drop, import
 */
export function DropFiles({ onFiles, words = 'Drop a file here, paste a picture, or', choose = 'Choose a file', multiple = true, accept, label = 'Add a file' }: DropFilesProps) {
  const chooser = useRef<HTMLInputElement>(null);
  const { over, hears } = useFileDrop(onFiles);
  return (
    <div class="mg-drop-files" tabIndex={0} role="group" aria-label={label} data-over={over || undefined} {...hears}>
      <span class="mg-drop-files-words">{words}</span>
      <button type="button" class="mg-control mg-button" onClick={() => chooser.current?.click()}>
        {choose}
      </button>
      <input
        ref={chooser}
        type="file"
        multiple={multiple}
        accept={accept}
        hidden
        onChange={(event) => {
          const input = event.currentTarget;
          const files = [...(input.files ?? [])];
          input.value = '';
          if (files.length) onFiles(files);
        }}
      />
    </div>
  );
}
