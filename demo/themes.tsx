// The demo's Themes (from the palette): themes to choose from, each drawn small in its own colours whatever the page
// wears (gaps 145 and 188), as Mythwright's Settings lists them: the line's own three first, then those offered to
// everybody under a small heading, each with Save as a file under its card, and Withdraw under one the reader offered.

import { useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import type { ThemeGroup, ThemeSample } from '../src/preact/index.ts';
import { ThemeSamples } from '../src/preact/index.ts';

/** A theme's colours as the kit's variables, and its six dots: accent, good, info, an agent's, a card's, an error's. */
function worn(bg: string, panel: string, raised: string, line: string, strong: string, text: string, dim: string, faint: string, dots: string[]): Pick<ThemeSample, 'colours' | 'dots'> {
  return {
    colours: { '--mg-bg': bg, '--mg-page-ground': bg, '--mg-panel-solid': panel, '--mg-raised-solid': raised, '--mg-line': line, '--mg-line-strong': strong, '--mg-text': text, '--mg-dim': dim, '--mg-faint': faint },
    dots,
  };
}

const IRON = worn('#0c0c0c', '#141414', '#1b1b1b', '#252525', '#3a3a3a', '#e9e9e9', '#a5a5a5', '#6f6f6f', ['#dc7b32', '#58c08a', '#6aaaf0', '#b48ef0', '#f2c230', '#f0585c']);
const ROSE = worn('#191724', '#1f1d2e', '#26233a', '#2a2738', '#403d52', '#e0def4', '#908caa', '#6e6a86', ['#ebbcba', '#9ccfd8', '#31748f', '#c4a7e7', '#f6c177', '#eb6f92']);
const TOKYO = worn('#1a1b26', '#1f2335', '#24283b', '#292e42', '#3b4261', '#c0caf5', '#a9b1d6', '#565f89', ['#7aa2f7', '#9ece6a', '#7dcfff', '#bb9af7', '#e0af68', '#f7768e']);
const HARBOUR = worn('#eef1f4', '#f8fafb', '#e3e8ec', '#d5dce2', '#b7c2cc', '#1d2731', '#4f5d6a', '#7d8994', ['#2f6fb0', '#3d8f5f', '#2b8fa6', '#7a5cc0', '#c08a1e', '#c0453f']);
const KILN = worn('#1c1410', '#241a15', '#2d211a', '#33261e', '#4a382c', '#f1e4d8', '#c4ad99', '#8d7764', ['#e0763a', '#8fb36b', '#6fa5c9', '#c08bd0', '#e3b54e', '#e0584f']);

function Themes({ app }: { app: MoonGlass }) {
  const [now, setNow] = useState('grid-iron');
  const [offered, setOffered] = useState(['part-loom-harbour', 'kiln']);
  const save = (name: string) => ({ label: 'Save as a file', tip: `Save ${name}'s colours as a file`, run: () => app.toasts.add(`${name} saved as a file`) });
  const groups: ThemeGroup[] = [
    {
      samples: [
        { id: 'grid-iron', name: 'Grid iron', says: 'Greys and blacks, and a burnt orange for what is live.', ...IRON, acts: [save('Grid iron')] },
        { id: 'rose-pine', name: 'Rosé pine', says: 'Muted purples with soft rose and pine.', ...ROSE, acts: [save('Rosé pine')] },
        { id: 'tokyo-midnight', name: 'Tokyo midnight', says: 'A night in deep blues and neon.', ...TOKYO, acts: [save('Tokyo midnight')] },
      ],
    },
    {
      heading: 'Offered to everybody',
      samples: [
        { id: 'part-loom-harbour', name: 'Loom harbour', says: 'Offered by Rowan Hale.', ...HARBOUR, acts: [save('Loom harbour')] },
        { id: 'kiln', name: 'Kiln', says: 'Offered by you.', ...KILN, acts: [save('Kiln'), { label: 'Withdraw', run: () => setOffered(offered.filter((one) => one !== 'kiln')) }] },
      ].filter((one) => offered.includes(one.id)),
    },
  ];
  return (
    <div class="demo-themes">
      <ThemeSamples label="Theme" groups={groups} value={now} onChoose={(id) => (setNow(id), app.toasts.add(`${id} chosen`))} />
    </div>
  );
}

export function addThemes(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.themes', name: 'Open view: Themes', paletteOnly: true, run: () => app.openView('themes') });
  app.views.add({ id: 'themes', title: 'Themes', glyph: 'grid', home: 'main', body: { kind: 'custom', component: () => <Themes app={app} /> } });
}
