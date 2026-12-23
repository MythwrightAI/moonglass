// The demo's Lessons (from the palette, decision 0197): a Projects tree whose lines are chosen several at once and moved
// together, by a drag or Alt and the arrows, as a learning workspace moves its beginner lessons to a course of their own.
// The source is told each move of several once and refuses any into the Archive, which is read only; a chosen line's
// menu acts on the whole choice. What is chosen is said beside the panel, as the app is told it.

import { useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import type { OutlineNode, OutlineSource } from '../src/core/outline.ts';
import { moved, nodeOf, placeOf } from '../src/core/outline.ts';
import { choiceOfContext, movedSeveral } from '../src/core/outlinechoice.ts';
import { Outline } from '../src/preact/index.ts';

function firstLessons(): OutlineNode[] {
  const lesson = (id: string, name: string): OutlineNode => ({ id, name, kind: 'page' });
  return [
    {
      id: 'gpu',
      name: 'Road to the GPU',
      kind: 'project',
      children: [
        lesson('what-is-a-gpu', 'What a GPU is'),
        lesson('first-shader', 'A first shader'),
        lesson('threads', 'Threads and warps'),
        lesson('memory', 'Memory and its levels'),
        lesson('matmul', 'A matrix multiplied'),
      ],
    },
    { id: 'beginner', name: 'Beginner', kind: 'project', children: [lesson('setup', 'Setting up')] },
    { id: 'archive', name: 'Archive', kind: 'project', children: [lesson('old-notes', 'Old notes')] },
  ];
}

/** The lessons, kept in memory as a server would keep them; a move into the Archive refused. */
export function lessonsSource(): OutlineSource & { told: { ids: readonly string[]; parent: string | null; index: number }[] } {
  let nodes = firstLessons();
  const heard = new Set<() => void>();
  const tell = () => heard.forEach((one) => one());
  const told: { ids: readonly string[]; parent: string | null; index: number }[] = [];
  const archived = (parent: string | null) => parent !== null && (parent === 'archive' || placeOf(nodes, parent)?.parent === 'archive');
  return {
    told,
    nodes: () => nodes,
    move(id, parent, index) {
      if (archived(parent)) return 'The Archive is read only: move lessons elsewhere.';
      if (!placeOf(nodes, id)) return 'That lesson is gone.';
      nodes = moved(nodes, id, parent, index);
      tell();
    },
    moveSeveral(ids, parent, index) {
      told.push({ ids, parent, index });
      if (archived(parent)) return 'The Archive is read only: move lessons elsewhere.';
      if (ids.some((id) => !nodeOf(nodes, id))) return 'One of those lessons is gone.';
      nodes = movedSeveral(nodes, ids, parent, index);
      tell();
    },
    listen(one) {
      heard.add(one);
      return () => void heard.delete(one);
    },
  };
}

export function addLessons(app: MoonGlass): void {
  const lessons = lessonsSource();
  (window as unknown as { moonglassLessons: unknown }).moonglassLessons = lessons;
  const nameOf = (id: string) => nodeOf(lessons.nodes(), id)?.name ?? id;
  app.menus.add({
    id: 'demo.lesson',
    title: 'Lesson',
    items: (context) => [
      { id: 'open', label: 'Open', run: () => app.toasts.add(`${nameOf(context ?? '')}: opened`) },
      { id: 'link', label: 'Copy link', run: () => app.toasts.add(`${nameOf(context ?? '')}: link copied`) },
    ],
  });
  app.menus.add({
    id: 'demo.lessons',
    title: 'Lessons chosen',
    items: (context) => {
      const ids = choiceOfContext(context);
      return [
        { id: 'beginner', label: `Move ${ids.length} lessons to Beginner`, run: () => void lessons.moveSeveral!(ids, 'beginner', (nodeOf(lessons.nodes(), 'beginner')?.children ?? []).filter((one) => !ids.includes(one.id)).length) },
        { id: 'links', label: `Copy ${ids.length} links`, run: () => app.toasts.add(`${ids.length} links copied`) },
      ];
    },
  });
  app.commands.add({ id: 'view.open.lessons', name: 'Open view: Lessons', paletteOnly: true, run: () => app.openView('lessons') });
  function LessonsView() {
    const [chosen, setChosen] = useState<string[]>([]);
    return (
      <div class="demo-sidelines">
        <div class="demo-sidelines-panel" data-side="lessons">
          <Outline
            source={lessons}
            label="Projects"
            app={app}
            head={{ title: 'Projects' }}
            show={{ pinned: false, recents: false }}
            expanded={['gpu', 'beginner', 'archive']}
            several={{ called: ['lesson', 'lessons'], menu: 'demo.lessons' }}
            onChosen={setChosen}
            lineMenu="demo.lesson"
            onOpen={(node) => app.toasts.add(`${node.name}: opened`)}
            onRefused={(said) => app.toasts.add(said, { kind: 'error' })}
          />
        </div>
        <p class="demo-sidelines-tokens demo-lessons-chosen" role="status">
          {chosen.length ? `Chosen: ${chosen.map(nameOf).join(', ')}` : 'Nothing chosen'}
        </p>
      </div>
    );
  }
  app.views.add({ id: 'lessons', title: 'Lessons', glyph: 'tree', home: 'main', body: { kind: 'custom', component: () => <LessonsView /> } });
}
