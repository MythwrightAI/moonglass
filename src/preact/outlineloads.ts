// What an outline's lazy things hold, as it is fetched (decision 0067): a loading line, then the children or the refusal.
// Each thing is asked for once, as it is first opened. Answers that come close together are put in with one drawing
// (moonglass-454); when they go in is `src/core/outlineanswers.ts`.

import { useEffect, useMemo, useState } from 'preact/hooks';
import type { Loaded, OutlineNode, OutlineSource } from '../core/outline.ts';
import { loadRefusal, toLoad, withLoaded } from '../core/outline.ts';
import { answersTogether } from '../core/outlineanswers.ts';

/** The tree with what its lazy things hold so far, and how a refused one is asked for again. */
export function useOutlineLoads(source: OutlineSource, had: readonly OutlineNode[], open: ReadonlySet<string>): { nodes: OutlineNode[]; askAgain: (id: string) => void } {
  const [loads, setLoads] = useState<ReadonlyMap<string, Loaded>>(() => new Map());
  const nodes = useMemo(() => withLoaded(had, loads), [had, loads]);
  // Only what still says loading takes its answer.
  const [answers] = useState(() =>
    answersTogether<Loaded>((came) =>
      setLoads((was) => {
        const due = [...came].filter(([id]) => was.get(id)?.state === 'loading');
        return due.length ? new Map([...was, ...due]) : was;
      }),
    ),
  );
  useEffect(() => () => answers.stop(), []);
  // A lazy thing opened whose children were never asked for: asked now, once.
  useEffect(() => {
    if (!source.load) return;
    const ids = toLoad(had, open, loads);
    if (!ids.length) return;
    setLoads((was) => new Map([...was, ...ids.map((id) => [id, { state: 'loading' }] as const)]));
    answers.ask(ids);
    for (const id of ids) {
      Promise.resolve()
        .then(() => source.load!(id))
        .then((children) => answers.came(id, { state: 'done', children }), (failed: unknown) => answers.came(id, { state: 'refused', why: loadRefusal(failed) }));
    }
  }, [had, open, loads]);
  return {
    nodes,
    // Its refusal let go, so the thing open asks for its children once more.
    askAgain: (id) =>
      setLoads((was) => {
        const next = new Map(was);
        next.delete(id);
        return next;
      }),
  };
}
