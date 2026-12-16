// A paint recipe written as lines of words (moonglass-165): what is wrong with it is said as it is written, each on its line,
// and gone to by F8 or a press. Its steps are gone through one at a time, the one being run marked; it is renamed and emptied by
// a question (moonglass-171). Under it the oven as it was measured, against the band a coat dries in and the most it may be.

import { useMemo, useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import type { CodeProblem } from '../src/core/code.ts';
import type { PlotLimit } from '../src/preact/index.ts';
import { askSure, askWords, CodeView, Legend, Plot } from '../src/preact/index.ts';

const RECIPE = `# Harbour blue, two coats
heat 140
hold 20

coat blue
  hold 12
coat blu
heat 260
wait
`;
const COLOURS = ['blue', 'white', 'red', 'clear'];

/** What is wrong with a recipe: the words it knows, and the limits of the oven. */
export function problemsOf(text: string): CodeProblem[] {
  return text.split('\n').flatMap((words, at): CodeProblem[] => {
    const line = at + 1;
    const found = /^(\s*)(\w+)(\s*)(\S*)/.exec(words);
    if (!found || words.trim().startsWith('#')) return [];
    const [, indent, word, gap, given] = found as unknown as [string, string, string, string, string];
    const from = indent.length + word.length + gap.length + 1;
    const its = { line, from, to: from + given.length };
    if (word === 'coat') return COLOURS.includes(given) ? [] : [{ ...its, says: `There is no paint called “${given}”: ${COLOURS.join(', ')}.` }];
    if (word === 'heat') return Number(given) <= 220 ? [] : [{ ...its, says: `The oven goes to 220 °C, and this asks for ${given || 'nothing'}.` }];
    if (word === 'hold') return Number(given) >= 15 ? [] : [{ ...its, kind: 'warn', says: 'Under 15 minutes a coat may not be dry.' }];
    return [{ line, says: `“${word}” is not a step: heat, hold or coat.` }];
  });
}

/** The oven each five minutes, warmed, a coat put in, and once too hot. */
const OVEN = [22, 61, 98, 127, 139, 141, 118, 124, 136, 143, 152, 171, 158, 146, 141, 139, 140, 138, 104, 66];
const LIMITS: PlotLimit[] = [
  { at: 130, to: 150, says: 'Dries a coat', tone: 'good' },
  { at: 165, says: 'The most', tone: 'error' },
];

/** What the oven was doing, in fives of minutes: a strip drawn by the app itself, with the kit's legend beside it. */
const DOING: { name: string; tone: number; long: number }[] = [
  { name: 'Warming', tone: 3, long: 4 },
  { name: 'Drying', tone: 2, long: 6 },
  { name: 'Too hot', tone: 8, long: 3 },
  { name: 'Drying', tone: 2, long: 5 },
  { name: 'Cooling', tone: 1, long: 2 },
];
const KINDS = ['Warming', 'Drying', 'Too hot', 'Cooling'].map((name) => {
  const its = DOING.filter((one) => one.name === name);
  return { name, tone: its[0]!.tone, says: `${its.reduce((sum, one) => sum + one.long, 0) * 5} min` };
});

function Recipe() {
  const [text, setText] = useState(RECIPE);
  const [name, setName] = useState('A paint recipe');
  const [running, setRunning] = useState(0);
  const [off, setOff] = useState<ReadonlySet<string>>(new Set());
  const steps = text.split('\n').flatMap((words, at) => (words.trim() && !words.trim().startsWith('#') ? [at + 1] : []));
  const problems = useMemo(() => problemsOf(text), [text]);
  return (
    <div class="demo-changes">
      <h2 class="demo-run-head">{name}</h2>
      <CodeView text={text} label="The recipe" editable onChange={setText} problems={problems} marks={running ? [{ line: running, says: 'Being run' }] : undefined} tall="260px" />
      <div class="demo-recipe-does">
        <button type="button" class="mg-control mg-button" onClick={() => setRunning(steps.find((line) => line > running) ?? 0)}>
          Next step
        </button>
        <button type="button" class="mg-control mg-button" onClick={async () => setName((await askWords({ title: 'Rename the recipe', label: 'Name', value: name, does: 'Rename', refuse: (words) => (words.length > 40 ? 'Forty letters at the most.' : null) })) ?? name)}>
          Rename
        </button>
        <button type="button" class="mg-control mg-button" onClick={async () => (await askSure({ title: 'Remove every step?', says: 'The recipe stays, with nothing in it.', does: 'Remove', danger: true })) && setText('')}>
          Remove the steps
        </button>
      </div>
      <h2 class="demo-run-head">The oven, as it was measured</h2>
      <div class="demo-recipe-strip" aria-hidden="true">
        {DOING.map((one, at) => (
          <i key={at} style={{ flexGrow: one.long, background: off.has(one.name) ? 'none' : `var(--mg-cat-${one.tone})` }} />
        ))}
      </div>
      <Legend label="What the oven was doing" items={KINDS} off={off} onToggle={(one) => setOff((was) => new Set(was.has(one) ? [...was].filter((name) => name !== one) : [...was, one]))} />
      <Plot title="The oven" head={false} width={620} height={190} labels={OVEN.map((_, at) => `${at * 5} min`)} series={[{ name: 'Heat', values: OVEN, unit: '°C' }]} limits={LIMITS} />
    </div>
  );
}

export function addRecipe(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.recipe', name: 'Open view: Recipe', paletteOnly: true, run: () => app.openView('recipe') });
  app.views.add({ id: 'recipe', title: 'Recipe', glyph: 'list', home: 'main', body: { kind: 'custom', component: Recipe } });
}
