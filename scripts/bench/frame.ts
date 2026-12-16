// One state of a panel, alone in a page as wide as its frame: drawn, brought to where the state says, and looked over. The
// bench's page asks it how it stands by `window.bench`.

import { applyLight, applyTheme, applyTier, jsx, keepParts, kit, LiveParts, preact } from './shared.ts';
import { called, examined } from './examine.ts';
import type { State } from './state.ts';
import { handsOn, settled } from './state.ts';

const asked = new URLSearchParams(location.search);
const root = document.documentElement;
applyTier(root, (asked.get('tier') ?? 'full') as 'full', asked.has('calm'));
applyTheme(root, (asked.get('look') ?? 'system') as 'system');
applyLight(root, asked.has('light'));

const wrong: string[] = (window as unknown as { wrong?: string[] }).wrong ?? [];
const holder = document.getElementById('panel')!;
let version = 0;
let drawn: Promise<void> = Promise.resolve();
let took = 0;

/** What is seen of it, to be told from another state's: its elements, what is written in its fields, and where the keyboard is. */
const looks = () => holder.querySelector('canvas') ? null : `${holder.innerHTML}|${[...holder.querySelectorAll('input, textarea, select')].map((one) => (one as HTMLInputElement).value).join('|')}`;
const stood = () => [looks(), document.activeElement, ...[...holder.querySelectorAll('*')].map((one) => one.scrollTop)];

/** Draws the state by the code as it is now; what was drawn already is kept where it can be. */
export function show(states: Record<string, State>, parts: Record<string, unknown>): void {
  const state = states[asked.get('state') ?? ''] ?? Object.values(states)[0];
  if (!state) return void (holder.textContent = 'states.tsx names no state.');
  keepParts('bench', parts);
  version += 1;
  const first = version === 1;
  drawn = (async () => {
    const began = performance.now();
    preact.render(jsx.jsx(LiveParts as never, { version, failed: (error: Error) => wrong.push(`it threw: ${error.message}`), children: [state.draw(), jsx.jsx(kit.Tips as never, {})] } as never) as never, holder);
    void holder.offsetHeight;
    if (first) took = performance.now() - began;
    if (first && state.then) {
      try {
        // Measured first: what is drawn to its room is there only then.
        await settled();
        const before = stood();
        await state.then(handsOn(holder));
        await settled();
        const after = stood();
        if (before[0] !== null && before.length === after.length && before.every((one, n) => one === after[n])) wrong.push('what states.tsx does to come to this state changed nothing that is seen');
      } catch (error) {
        wrong.push(`what states.tsx does to come to this state failed: ${(error as Error).message}`);
      }
    }
    await settled();
  })();
}

(window as unknown as { bench: unknown }).bench = {
  show,
  /** Once it has come to its state; nothing before it is first drawn. */
  came: () => (version ? drawn : null),
  light: () => applyLight(root, true),
  stands: async () => {
    await drawn;
    return { took: Math.round(took * 10) / 10, ...examined(holder), looks: looks(), wrong: [...new Set(wrong)] };
  },
  /** Where the keyboard is, once what a key did is drawn: the element's name, or null for nowhere. */
  keyboard: async () => {
    await settled();
    const one = document.activeElement;
    return !one || one === document.body ? null : called(one);
  },
};
