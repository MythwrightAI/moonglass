// The image editor template: its data (info.ts) and its parts, which register the panels, the tools (each with its
// letter, as image editors key them), the commands for layers, the brush and history, and the menus.

import type { MoonGlass } from '../../core/app.ts';
import type { Kit, Parts, Template } from '../kit.tsx';
import type { ImageOptions } from './info.ts';
import { ADJUSTMENT_IDS, imageInfo, SHAPES, TOOL_IDS, TOOLS } from './info.ts';
import type { AdjustmentId, ShapeKind, ToolId } from './info.ts';
import { ImageModel } from './model.ts';
import { adjustmentsPanel, AdjustmentsView, CanvasView, HistoryView, LayersView, OptionsBar, propertiesGrid, resetAdjustments, ToolsRail } from './panels.tsx';

function parts(app: MoonGlass, options: ImageOptions, kit: Kit): Parts {
  const model = new ImageModel(app, options);
  // The adjustments shown are the ones asked for, in the order asked, those it does not know left out.
  // The lists are as optionsOf kept them; a name is checked again here for a template mounted with options of its own.
  const adjust = adjustmentsPanel(model, options.adjustments.filter((one): one is AdjustmentId => (ADJUSTMENT_IDS as readonly string[]).includes(one)));
  const shapes = options.shapes.filter((one): one is ShapeKind => (SHAPES as readonly string[]).includes(one));
  if (shapes.length) model.shape = shapes[0]!;
  const title = (id: string) => imageInfo.panels.find((one) => one.id === id)!.title;
  app.views.add({ id: 'canvas', title: options.document.name, home: 'main', body: { kind: 'custom', component: () => <CanvasView app={app} model={model} say={kit.say} /> } });
  app.views.add({ id: 'adjustments', title: title('adjustments'), home: 'upper', body: { kind: 'custom', component: () => <AdjustmentsView app={app} model={model} adjust={adjust} /> } });
  app.views.add({ id: 'properties', title: title('properties'), home: 'upper', body: { kind: 'props', grid: propertiesGrid(model) } });
  app.views.add({ id: 'layers', title: title('layers'), home: 'lower', body: { kind: 'custom', component: () => <LayersView app={app} model={model} /> } });
  app.views.add({ id: 'history', title: title('history'), home: 'lower', body: { kind: 'custom', component: () => <HistoryView model={model} /> } });

  const tools = options.tools.filter((one): one is ToolId => (TOOL_IDS as readonly string[]).includes(one));
  for (const id of tools.length ? tools : TOOL_IDS) app.tools.add({ id, name: TOOLS[id].name, key: TOOLS[id].key });
  app.useTool(tools.includes('brush') || !tools.length ? 'brush' : tools[0]!);

  const pickLayer = (by: number) => () => {
    const at = model.state.layers.findIndex((one) => one.id === model.active?.id);
    const next = model.state.layers[at + by];
    if (!next) return false;
    app.selection.select(`layer:${next.id}`, 'keys');
  };
  const commands: [string, string, () => boolean | void][] = [
    ['image.undo', 'Undo', () => model.undo()],
    ['image.redo', 'Redo', () => model.redo()],
    ['image.layer.new', 'New layer', () => model.addLayer(false)],
    ['image.layer.duplicate', 'Duplicate the layer', () => model.addLayer(true)],
    ['image.layer.delete', 'Delete the layer', () => model.removeLayer()],
    ['image.layer.up', 'Move the layer up', () => model.moveLayer(-1)],
    ['image.layer.down', 'Move the layer down', () => model.moveLayer(1)],
    ['image.layer.above', 'Select the layer above', pickLayer(-1)],
    ['image.layer.below', 'Select the layer below', pickLayer(1)],
    ['image.layer.visible', 'Show or hide the layer', () => (model.active ? model.changeLayer(model.active.id, { visible: !model.active.visible }, model.active.visible ? 'Hide layer' : 'Show layer') : false)],
    ['image.brush.bigger', 'Bigger brush', () => ((model.brush.size = Math.min(300, Math.round(model.brush.size * 1.2 + 1))), model.tell(false))],
    ['image.brush.smaller', 'Smaller brush', () => ((model.brush.size = Math.max(1, Math.round(model.brush.size / 1.2 - 1))), model.tell(false))],
    ['image.colours.swap', 'Swap the brush and background colours', () => (([model.brush.colour, model.brush.back] = [model.brush.back, model.brush.colour]), model.tell(false))],
    ['image.colours.reset', 'Default colours', () => ((model.brush.colour = '#f4efe6'), (model.brush.back = '#1b1f2a'), model.tell(false))],
    ['image.select.all', 'Select all', () => ((model.marquee = { x: 0, y: 0, width: model.width, height: model.height }), model.tell(false))],
    ['image.select.none', 'Deselect, or put back the crop being set', () => (model.cropActions?.cancel() ? true : model.selection ? ((model.selection = null), model.tell(false)) : false)],
    ['image.crop.apply', 'Apply the crop', () => (app.tool === 'crop' ? (model.cropActions?.apply() ?? false) : false)],
    ['image.crop.reset', 'Take the crop away (the whole picture again)', () => (model.state.crop ? (model.commit({ ...model.state, crop: null }, 'Uncrop'), true) : false)],
    ['image.wand.wider', 'Magic wand: take more like colours', () => ((model.tolerance = Math.min(255, model.tolerance + 8)), model.tell(false))],
    ['image.wand.narrower', 'Magic wand: take fewer like colours', () => ((model.tolerance = Math.max(0, model.tolerance - 8)), model.tell(false))],
    ['image.clear', 'Clear the selection on the layer', () => model.clearMarquee()],
    ['image.adjust.reset', 'Reset the adjustments', () => resetAdjustments(model, adjust)],
    ['image.export', 'Export as PNG', () => kit.say('Export: a label in this prototype; nothing is saved.')],
    ['image.new', 'New document', () => kit.say('New document: a label in this prototype.')],
  ];
  for (const [id, name, run] of commands) app.commands.add({ id, name, run });
  kit.bind(
    {
      'mod+z': 'image.undo',
      'mod+shift+z': 'image.redo',
      'mod+y': 'image.redo',
      'mod+shift+n': 'image.layer.new',
      'mod+j': 'image.layer.duplicate',
      'mod+backspace': 'image.layer.delete',
      'mod+]': 'image.layer.up',
      'mod+[': 'image.layer.down',
      'alt+]': 'image.layer.above',
      'alt+[': 'image.layer.below',
      'mod+,': 'image.layer.visible',
      ']': 'image.brush.bigger',
      '[': 'image.brush.smaller',
      x: 'image.colours.swap',
      d: 'image.colours.reset',
      'mod+a': 'image.select.all',
      'mod+d': 'image.select.none',
      escape: 'image.select.none',
      enter: 'image.crop.apply',
      'alt+shift+c': 'image.crop.reset',
      '}': 'image.wand.wider',
      '{': 'image.wand.narrower',
      delete: 'image.clear',
      backspace: 'image.clear',
      'alt+r': 'image.adjust.reset',
      'mod+shift+e': 'image.export',
      'mod+alt+n': 'image.new',
    },
    'not-typing',
  );
  return {
    menus: [
      { name: 'File', items: ['image.new', 'image.export'] },
      { name: 'Edit', items: ['image.undo', 'image.redo', '-', 'image.clear', 'image.colours.swap', 'image.colours.reset'] },
      { name: 'Select', items: ['image.select.all', 'image.select.none', '-', 'image.wand.wider', 'image.wand.narrower'] },
      { name: 'Layer', items: ['image.layer.new', 'image.layer.duplicate', 'image.layer.delete', '-', 'image.layer.up', 'image.layer.down', 'image.layer.above', 'image.layer.below', 'image.layer.visible'] },
      { name: 'Image', items: ['image.crop.apply', 'image.crop.reset', '-', 'image.adjust.reset', 'image.brush.bigger', 'image.brush.smaller'] },
    ],
    tools: () => <ToolsRail app={app} model={model} />,
    options: () => <OptionsBar app={app} model={model} swatches={options.swatches} shapes={shapes.length ? shapes : [...SHAPES]} />,
  };
}

export const imageEditor: Template<ImageOptions> = { ...imageInfo, parts };
