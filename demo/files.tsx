// The demo's files: the kit's FilesView over every file source (this computer, and Google Drive once its extension is
// turned on), the file opened shown in a box to change, and saved back through the source it came from. The commands
// (`file.pick`, `file.save`) are registered in main.tsx with their keys.

import { useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import type { Opened } from '../src/core/files.ts';
import { savingText, textOf } from '../src/core/files.ts';
import { FilesView, useHeard } from '../src/preact/index.ts';

/** The file open in the demo, and what its box holds now. */
export class OpenFile {
  opened: Opened | null = null;
  text = '';
  said = '';
  saves = 0;
  private heard = new Set<() => void>();

  async open(opened: Opened): Promise<void> {
    this.opened = opened;
    this.text = await textOf(opened);
    this.said = `Opened ${opened.entry.name}.`;
    this.tell();
  }

  /** Saves the box over the file it came from, through its source; `false` with nothing open. */
  save(app: MoonGlass): boolean {
    const opened = this.opened;
    const source = opened && app.fileSources.get(opened.entry.source);
    if (!opened || !source?.save) return false;
    source
      .save(savingText(this.text, opened.entry))
      .then((entry) => {
        if (entry) this.opened = { entry, content: new Blob([this.text], { type: entry.type }) };
        this.said = entry ? `Saved ${opened.entry.name} to ${source.name}.` : 'Nothing was saved.';
        this.saves += 1;
        this.tell();
      })
      .catch((error: Error) => {
        this.said = error.message;
        this.tell();
      });
    return true;
  }

  tell(): void {
    for (const one of this.heard) one();
  }

  listen(heard: () => void): () => void {
    this.heard.add(heard);
    return () => this.heard.delete(heard);
  }
}

export function DemoFiles({ app, file }: { app: MoonGlass; file: OpenFile }) {
  useHeard((heard) => file.listen(heard));
  const [, edited] = useState(0);
  const opened = file.opened;
  const source = opened && app.fileSources.get(opened.entry.source);
  return (
    <div class="demo-files">
      <FilesView app={app} onOpen={(one) => void file.open(one)} accept={['.txt', '.json', '.md', 'text/plain']} stamp={file.saves} />
      {opened && (
        <div class="demo-file">
          <div class="demo-file-head">
            <span>{opened.entry.name}</span>
            <button type="button" class="mg-ext-button" disabled={!source?.save} onClick={() => file.save(app)} title="Ctrl+S">
              Save
            </button>
          </div>
          <textarea
            class="demo-file-text"
            aria-label={`The text of ${opened.entry.name}`}
            spellcheck={false}
            value={file.text}
            onInput={(event) => {
              file.text = (event.currentTarget as HTMLTextAreaElement).value;
              edited((n) => n + 1);
            }}
          />
        </div>
      )}
      {file.said && <p class="demo-file-said">{file.said}</p>}
    </div>
  );
}
