import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Dock, DockNode } from '../src/core/dock.ts';
import { close, groupOf, move, open, resize, views } from '../src/core/dock.ts';
import type { TemplateInfo, TemplateOptions } from '../src/core/templates.ts';
import { layoutOf, readLayout } from '../src/core/templates.ts';
import { contentInfo } from '../src/templates/content/info.ts';
import { simulationInfo } from '../src/templates/simulation/info.ts';
import { imageInfo } from '../src/templates/image/info.ts';
import { sheetInfo } from '../src/templates/sheet/info.ts';
import { videoInfo } from '../src/templates/video/info.ts';

// Opening selects the tab. Compare the entire arrangement, including tab order, apart from selection and history.
function arrangement(node: DockNode): unknown {
  if (node.kind === 'group') return [node.id, node.tabs];
  return { ...node, first: arrangement(node.first), second: arrangement(node.second) };
}

function* orders(ids: string[]): Generator<string[]> {
  if (!ids.length) yield [];
  for (const id of ids) {
    for (const rest of orders(ids.filter(other => other !== id))) yield [id, ...rest];
  }
}

function checkHomes<O extends TemplateOptions>(info: TemplateInfo<O>) {
  const start = info.dock(info.defaults);
  const ids = views(start.root);
  test(`${info.id} restores every panel to its tab and split`, () => {
    for (const id of ids) {
      const back = open(close(start, id), id);
      assert.deepEqual(arrangement(back.root), arrangement(start.root), id);
      assert.equal(groupOf(back.root, id)?.active, id);
    }
  });

  test(`${info.id} restores the saved arrangement in every reopening order with one panel left`, () => {
    const moved = resize(move(start, ids[0]!, groupOf(start.root, ids[1]!)!.id, 'bottom'), 's1', { secondPx: 317 });
    for (const initial of [start, moved]) {
      for (const keep of ids) {
        const rest = ids.filter(id => id !== keep);
        const shut = rest.reduce(close, initial);
        const saved = readLayout(layoutOf(info.id, shut), info.id, ids);
        for (const order of orders(rest)) {
          const back = order.reduce((state: Dock, id) => open(state, id), saved);
          assert.deepEqual(arrangement(back.root), arrangement(initial.root), order.join());
        }
      }
    }
  });
}

checkHomes(contentInfo);
checkHomes(simulationInfo);
checkHomes(imageInfo);
checkHomes(sheetInfo);
checkHomes(videoInfo);

test('a moved panel whose neighbour disappears returns to its starting home, then falls back to the first group', () => {
  const start = sheetInfo.dock(sheetInfo.defaults);
  const moved = move(start, 'chart', 'side', 'right');
  const gone = move(close(moved, 'chart'), 'format', 'main', 'center');
  const back = open(gone, 'chart', 'below', start.root);
  assert.deepEqual(back.root, move(start, 'format', 'main', 'center').root);
  assert.equal(groupOf(open(gone, 'chart').root, 'chart')?.id, 'main');
});

test('however a dock is used, its layout is read back as it was written', async () => {
  const { layoutOf, readLayout, startingDock } = await import('../src/core/templates.ts');
  const { activate, close, groupOf, open, views } = await import('../src/core/dock.ts');
  const all = Object.values(await import('../src/templates/image/info.ts')) as unknown[];
  const info = all.find((one) => (one as { id?: string } | null)?.id === 'image-editor') as Parameters<typeof startingDock>[0];
  const ids = info.panels.map((one) => one.id);
  const start = startingDock(info, info.defaults);
  let seed = 1;
  const any = (n: number): number => {
    seed = (seed * 48271) % 2147483647;
    return seed % n;
  };
  for (let walk = 0; walk < 400; walk += 1) {
    let now = start;
    const did: string[] = [];
    for (let step = 0; step < 6; step += 1) {
      const panel = info.panels[any(ids.length)]!;
      if (!groupOf(now.root, panel.id)) {
        now = open(now, panel.id, panel.home, start.root);
        did.push(`open ${panel.id}`);
      } else if (any(3)) {
        now = activate(now, panel.id);
        did.push(`show ${panel.id}`);
      } else if (views(now.root).length > 1) {
        now = close(now, panel.id);
        did.push(`close ${panel.id}`);
      }
      const written = layoutOf(info.id, now);
      assert.deepEqual(layoutOf(info.id, readLayout(written, info.id, ids)), written, did.join(', '));
    }
  }
});
