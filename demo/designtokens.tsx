// The demo's Design tokens (from the palette): a design library's tokens in a table of Light and Dark, each value drawn by
// its kind as Mythwright's tokens table draws it (gap 130): a colour's swatch, a length's bar, a radius's corner, a family
// and a weight in themselves, a type style's sample over what it comes to, a shadow, a curve; a value that points at
// another token a chip naming it; Dark said only where it differs. A Light value is pressed to write it, here a toast.

import type { MoonGlass } from '../src/core/app.ts';
import type { TokenShownKind, TokenValueProps } from '../src/preact/index.ts';
import { FigureTable, TokenValue } from '../src/preact/index.ts';

interface Shown {
  kind: TokenShownKind;
  css?: string;
  said: string;
  reference?: string;
  type?: TokenValueProps['type'];
  sample?: string;
  curve?: readonly number[];
  noBar?: boolean;
}

interface Row {
  token: string;
  light: Shown;
  dark?: Shown;
}

const ROWS: Row[] = [
  { token: 'color.accent', light: { kind: 'colour', css: '#d9480f', said: '#d9480f' }, dark: { kind: 'colour', css: '#ff8a3d', said: '#ff8a3d' } },
  { token: 'color.ink', light: { kind: 'colour', css: '#1c1c1e', said: '#1c1c1e' }, dark: { kind: 'colour', css: '#e7ecfb', said: '#e7ecfb' } },
  { token: 'color.button', light: { kind: 'colour', css: '#d9480f', said: '{color.accent}', reference: 'accent' }, dark: { kind: 'colour', css: '#ff8a3d', said: '{color.accent}', reference: 'accent' } },
  { token: 'space.2', light: { kind: 'length', css: '8px', said: '8px' } },
  { token: 'space.6', light: { kind: 'length', css: '24px', said: '24px' } },
  { token: 'width.page', light: { kind: 'length', css: '1200px', said: '1200px', noBar: true } },
  { token: 'radius.small', light: { kind: 'radius', css: '4px', said: '4px' } },
  { token: 'radius.card', light: { kind: 'radius', css: '12px', said: '{radius.large}', reference: 'large' } },
  { token: 'font.body', light: { kind: 'font', css: 'Georgia, serif', said: 'Georgia, serif' } },
  { token: 'font.bold', light: { kind: 'weight', css: '700', said: '700' } },
  { token: 'type.heading', light: { kind: 'type', type: { family: 'Georgia, serif', size: '20px', weight: '650', line: '28px' }, sample: 'Heading', said: 'Georgia 20/28 650' } },
  { token: 'shadow.raised', light: { kind: 'shadow', css: '0 2px 6px rgba(0, 0, 0, 0.35)', said: '0 2 6 · black 35%' }, dark: { kind: 'shadow', css: '0 2px 10px rgba(0, 0, 0, 0.7)', said: '0 2 10 · black 70%' } },
  { token: 'motion.ease', light: { kind: 'curve', curve: [0.2, 0, 0, 1], said: '0.2, 0, 0, 1' } },
];

function DesignTokens({ app }: { app: MoonGlass }) {
  return (
    <div class="demo-tokens">
      <FigureTable
        label="Design tokens"
        keyOf={(row) => String(row.token)}
        columns={[
          { key: 'token', name: 'Token', said: (value) => <span class="demo-tokens-name">{String(value)}</span> },
          {
            key: 'light',
            name: 'Light',
            said: (value, row) => <TokenValue {...(value as Shown)} label={`${String(row.token)} in Light`} onPress={() => app.toasts.add(`${String(row.token)} in Light: written in place`)} />,
          },
          { key: 'dark', name: 'Dark', said: (value) => (value ? <TokenValue {...(value as Shown)} /> : <span class="demo-tokens-same">—</span>) },
        ]}
        rows={ROWS as unknown as Record<string, unknown>[]}
      />
    </div>
  );
}

export function addDesignTokens(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.design-tokens', name: 'Open view: Design tokens', paletteOnly: true, run: () => app.openView('design-tokens') });
  app.views.add({ id: 'design-tokens', title: 'Design tokens', glyph: 'table', home: 'main', body: { kind: 'custom', component: () => <DesignTokens app={app} /> } });
}
