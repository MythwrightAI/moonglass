// The spreadsheet template: its data (info.ts) and its parts, which register the sheet, the format panel and the
// chart, the keys a spreadsheet has (in the `sheet` context while the grid has the keyboard, and the formats and
// undo wherever nothing is being typed), and the menus.

import { focusLater } from '../../core/keyboard.ts';
import type { MoonGlass } from '../../core/app.ts';
import type { CellStyle } from './model.ts';
import { SheetModel } from './model.ts';
import type { Kit, Parts, Template } from '../kit.tsx';
import type { SheetOptions } from './info.ts';
import { CHART_KINDS, fillsOf, sheetInfo } from './info.ts';
import type { ChartKind } from './info.ts';
import { SheetView } from './grid.tsx';
import { ChartView, formatGrid } from './panels.tsx';

const typing = (at: Element | null) => Boolean(at && (at.tagName === 'INPUT' || at.tagName === 'TEXTAREA' || at.tagName === 'SELECT' || (at as HTMLElement).isContentEditable));

function parts(app: MoonGlass, options: SheetOptions, kit: Kit): Parts {
  const model = new SheetModel(options);
  const title = (id: string) => sheetInfo.panels.find((one) => one.id === id)!.title;
  app.views.add({ id: 'sheet', title: title('sheet'), home: 'main', body: { kind: 'custom', component: () => <SheetView app={app} model={model} /> } });
  app.views.add({ id: 'format', title: title('format'), home: 'side', body: { kind: 'props', grid: formatGrid(model, fillsOf(options.fills)) } });
  const kinds = options.charts.filter((one): one is ChartKind => (CHART_KINDS as readonly string[]).includes(one));
  app.views.add({ id: 'chart', title: title('chart'), home: 'below', body: { kind: 'custom', component: () => <ChartView model={model} kinds={kinds.length ? kinds : CHART_KINDS} /> } });

  app.contexts.add({ id: 'sheet', name: 'In the grid', depth: 2, applies: (at) => Boolean(at?.closest('[data-sheet-grid]')) && !typing(at) });

  const style = (label: string, change: (was: CellStyle) => CellStyle) => () => model.restyle(label, change);
  const grid: [string, string, () => boolean | void][] = [
    ['sheet.up', 'Up a cell', () => model.step(0, -1)],
    ['sheet.down', 'Down a cell', () => model.step(0, 1)],
    ['sheet.left', 'Left a cell', () => model.step(-1, 0)],
    ['sheet.right', 'Right a cell', () => model.step(1, 0)],
    ['sheet.extend.up', 'Select up', () => model.step(0, -1, true)],
    ['sheet.extend.down', 'Select down', () => model.step(0, 1, true)],
    ['sheet.extend.left', 'Select left', () => model.step(-1, 0, true)],
    ['sheet.extend.right', 'Select right', () => model.step(1, 0, true)],
    ['sheet.edge.up', 'To the top of the data', () => model.step(0, -1, false, true)],
    ['sheet.edge.down', 'To the bottom of the data', () => model.step(0, 1, false, true)],
    ['sheet.edge.left', 'To the left of the data', () => model.step(-1, 0, false, true)],
    ['sheet.edge.right', 'To the right of the data', () => model.step(1, 0, false, true)],
    ['sheet.page.down', 'Down a page', () => model.step(0, 20)],
    ['sheet.page.up', 'Up a page', () => model.step(0, -20)],
    ['sheet.home', 'To the start of the row', () => model.go({ col: 0, row: model.cursor.row })],
    ['sheet.top', 'To A1', () => model.go({ col: 0, row: 0 })],
    ['sheet.next', 'Right a cell (Tab)', () => model.step(1, 0)],
    ['sheet.previous', 'Left a cell (Shift+Tab)', () => model.step(-1, 0)],
    ['sheet.edit', 'Edit the cell', () => model.begin('edit', 'cell')],
    ['sheet.clear', 'Clear the cells', () => model.clear()],
    ['sheet.copy', 'Copy', () => model.copy(false)],
    ['sheet.cut', 'Cut', () => model.copy(true)],
    ['sheet.paste', 'Paste', () => model.paste()],
    ['sheet.all', 'Select the whole sheet', () => ((model.anchor = { col: 0, row: 0 }), model.go({ col: model.cols - 1, row: model.rows - 1 }, true))],
    ['sheet.fill.down', 'Fill down', () => model.fill(true)],
    ['sheet.fill.right', 'Fill right', () => model.fill(false)],
  ];
  const anywhere: [string, string, () => boolean | void][] = [
    ['sheet.undo', 'Undo', () => model.undo()],
    ['sheet.redo', 'Redo', () => model.redo()],
    ['sheet.bold', 'Bold', style('Bold', (was) => ({ ...was, bold: !was.bold }))],
    ['sheet.italic', 'Italic', style('Italic', (was) => ({ ...was, italic: !was.italic }))],
    ['sheet.align.left', 'Align left', style('Align', (was) => ({ ...was, align: 'left' }))],
    ['sheet.align.center', 'Align centre', style('Align', (was) => ({ ...was, align: 'center' }))],
    ['sheet.align.right', 'Align right', style('Align', (was) => ({ ...was, align: 'right' }))],
    ['sheet.format.general', 'Format: general', style('Number format', (was) => ({ ...was, format: 'general' }))],
    ['sheet.format.number', 'Format: number', style('Number format', (was) => ({ ...was, format: 'number', decimals: was.decimals ?? 2 }))],
    ['sheet.format.currency', 'Format: currency', style('Number format', (was) => ({ ...was, format: 'currency', decimals: was.decimals ?? 2 }))],
    ['sheet.format.percent', 'Format: percent', style('Number format', (was) => ({ ...was, format: 'percent', decimals: was.decimals ?? 1 }))],
    ['sheet.decimals.more', 'More decimals', style('Decimals', (was) => ({ ...was, format: was.format && was.format !== 'general' ? was.format : 'number', decimals: Math.min(6, (was.decimals ?? 2) + 1) }))],
    ['sheet.decimals.less', 'Fewer decimals', style('Decimals', (was) => ({ ...was, format: was.format && was.format !== 'general' ? was.format : 'number', decimals: Math.max(0, (was.decimals ?? 2) - 1) }))],
    ['sheet.sum', 'AutoSum', () => model.autoSum()],
    ['sheet.add', 'Add a sheet', () => model.addSheet()],
    ['sheet.sheet.next', 'Next sheet', () => model.show((model.active + 1) % model.sheets.length)],
    ['sheet.sheet.previous', 'Previous sheet', () => model.show((model.active - 1 + model.sheets.length) % model.sheets.length)],
    ['sheet.focus', 'Go to the grid', () => document.querySelector<HTMLElement>('[data-sheet-grid]')?.focus()],
    ['sheet.import', 'Import CSV', () => kit.say('Import CSV: a label in this prototype; nothing is read.')],
    ['sheet.download', 'Download as XLSX', () => kit.say('Download: a label in this prototype; nothing is written.')],
  ];
  for (const [id, name, run] of [...grid, ...anywhere]) app.commands.add({ id, name, run });
  kit.bind(
    {
      up: 'sheet.up',
      down: 'sheet.down',
      left: 'sheet.left',
      right: 'sheet.right',
      'shift+up': 'sheet.extend.up',
      'shift+down': 'sheet.extend.down',
      'shift+left': 'sheet.extend.left',
      'shift+right': 'sheet.extend.right',
      'mod+up': 'sheet.edge.up',
      'mod+down': 'sheet.edge.down',
      'mod+left': 'sheet.edge.left',
      'mod+right': 'sheet.edge.right',
      pagedown: 'sheet.page.down',
      pageup: 'sheet.page.up',
      home: 'sheet.home',
      'mod+home': 'sheet.top',
      tab: 'sheet.next',
      'shift+tab': 'sheet.previous',
      enter: 'sheet.edit',
      f2: 'sheet.edit',
      delete: 'sheet.clear',
      backspace: 'sheet.clear',
      'mod+c': 'sheet.copy',
      'mod+x': 'sheet.cut',
      'mod+v': 'sheet.paste',
      'mod+a': 'sheet.all',
      'mod+d': 'sheet.fill.down',
      'mod+r': 'sheet.fill.right',
    },
    'sheet',
  );
  kit.bind(
    {
      'mod+z': 'sheet.undo',
      'mod+shift+z': 'sheet.redo',
      'mod+y': 'sheet.redo',
      'mod+b': 'sheet.bold',
      'mod+i': 'sheet.italic',
      'mod+shift+l': 'sheet.align.left',
      'mod+shift+e': 'sheet.align.center',
      'mod+shift+r': 'sheet.align.right',
      'mod+shift+0': 'sheet.format.general',
      'mod+shift+1': 'sheet.format.number',
      'mod+shift+4': 'sheet.format.currency',
      'mod+shift+5': 'sheet.format.percent',
      'mod+.': 'sheet.decimals.more',
      'mod+,': 'sheet.decimals.less',
      'alt+=': 'sheet.sum',
      'shift+f11': 'sheet.add',
      'alt+shift+pagedown': 'sheet.sheet.next',
      'alt+shift+pageup': 'sheet.sheet.previous',
      'mod+g': 'sheet.focus',
      'mod+o': 'sheet.import',
      'mod+shift+s': 'sheet.download',
    },
    'not-typing',
  );
  focusLater(() => document.querySelector<HTMLElement>('[data-sheet-grid]'), { still: true });
  return {
    menus: [
      { name: 'File', items: ['sheet.import', 'sheet.download'] },
      { name: 'Edit', items: ['sheet.undo', 'sheet.redo', '-', 'sheet.cut', 'sheet.copy', 'sheet.paste', 'sheet.clear', '-', 'sheet.fill.down', 'sheet.fill.right', 'sheet.all'] },
      { name: 'Insert', items: ['sheet.sum', 'sheet.add'] },
      { name: 'Format', items: ['sheet.bold', 'sheet.italic', '-', 'sheet.format.general', 'sheet.format.number', 'sheet.format.currency', 'sheet.format.percent', 'sheet.decimals.more', 'sheet.decimals.less', '-', 'sheet.align.left', 'sheet.align.center', 'sheet.align.right'] },
      { name: 'Data', items: ['sheet.sheet.next', 'sheet.sheet.previous', 'sheet.focus'] },
    ],
  };
}

export const spreadsheet: Template<SheetOptions> = { ...sheetInfo, parts };
