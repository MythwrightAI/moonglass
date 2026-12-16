// A paint recipe written as lines of words (moonglass-165): what is wrong with it is said as it is written, each on its line,
// and gone to by F8 or a press. Under it the oven as it was measured, against the band a coat dries in and the most it may be.

import { useMemo, useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import type { CodeProblem } from '../src/core/code.ts';
import type { PlotLimit } from '../src/preact/index.ts';
import { CodeView, Plot } from '../src/preact/index.ts';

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

function Recipe() {
  const [text, setText] = useState(RECIPE);
  const problems = useMemo(() => problemsOf(text), [text]);
  return (
    <div class="demo-changes">
      <h2 class="demo-run-head">A paint recipe</h2>
      <CodeView text={text} label="The recipe" editable onChange={setText} problems={problems} tall="260px" />
      <h2 class="demo-run-head">The oven, as it was measured</h2>
      <Plot title="The oven" head={false} width={620} height={190} labels={OVEN.map((_, at) => `${at * 5} min`)} series={[{ name: 'Heat', values: OVEN, unit: '°C' }]} limits={LIMITS} />
    </div>
  );
}

export function addRecipe(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.recipe', name: 'Open view: Recipe', paletteOnly: true, run: () => app.openView('recipe') });
  app.views.add({ id: 'recipe', title: 'Recipe', glyph: 'list', home: 'main', body: { kind: 'custom', component: Recipe } });
}
