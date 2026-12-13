// The demo's Archive (decision 0067): years of the line's reports in an outline whose branches fetch their children
// when first opened, as a server would send them: a loading line a moment, then the months and their reports. The
// oldest year is on tape: asked the first time it is refused in a sentence, and asked again it comes. Alt+Z opens it.

import type { MoonGlass } from '../src/core/app.ts';
import type { OutlineNode, OutlineSource } from '../src/core/outline.ts';
import { Outline } from '../src/preact/index.ts';

/** The years, the same each time they are asked for. */
const TOP: readonly OutlineNode[] = ['2026', '2025', '2024', '2023'].map((year) => ({ id: year, name: year, kind: 'group', lazy: true }));
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** The archive, fetched a branch at a time after a moment; how many fetches were made, for the check. */
export function archiveSource(): OutlineSource & { fetched: string[]; answerMs: number } {
  const asked = new Map<string, number>();
  const source = {
    fetched: [] as string[],
    answerMs: 400,
    nodes: (): readonly OutlineNode[] => TOP,
    load(id: string): Promise<readonly OutlineNode[]> {
      source.fetched.push(id);
      const times = (asked.get(id) ?? 0) + 1;
      asked.set(id, times);
      return new Promise((done, refuse) =>
        setTimeout(() => {
          if (id === '2023' && times === 1) return refuse(new Error('The 2023 reports are on tape: ask again in a moment, while they are read.'));
          if (/^\d{4}$/.test(id)) return done(MONTHS.map((month, at) => ({ id: `${id}-${at + 1}`, name: month, kind: 'group', lazy: true })));
          const [year, month] = id.split('-');
          done([1, 2].map((week) => ({ id: `${id}-w${week}`, name: `Week ${week} report, ${MONTHS[Number(month) - 1]} ${year}`, kind: 'station' })));
        }, source.answerMs),
      );
    },
  };
  return source;
}

/** Registers the Archive. */
export function addArchive(app: MoonGlass): void {
  const archive = archiveSource();
  (window as unknown as { moonglassArchive: unknown }).moonglassArchive = archive;
  app.views.add({
    id: 'archive',
    title: 'Archive',
    glyph: 'log',
    home: 'main',
    body: { kind: 'custom', component: () => <Outline source={archive} label="Archive" onOpen={(node) => app.toasts.add(`${node.name}: opened`)} show={{ pinned: false, recents: false }} /> },
  });
}
