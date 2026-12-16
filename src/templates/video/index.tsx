// The video editor template: its data (info.ts) and its parts, which register the panels, the commands and the keys
// an editor of the kind has (Space, J K L, S to split, R for ripple, the frame keys, undo), and its menus.

import type { MoonGlass } from '../../core/app.ts';
import { editPoints } from '../../core/timeline.ts';
import { transportCommands } from '../../core/transport.ts';
import type { Kit, Parts, Template } from '../kit.tsx';
import type { VideoOptions } from './info.ts';
import { videoInfo } from './info.ts';
import { VideoModel } from './model.ts';
import { EffectsView, inspectorGrid, MediaView, Meters, Preview } from './panels.tsx';
import { VideoTimeline } from './timeline.tsx';

function parts(app: MoonGlass, options: VideoOptions, kit: Kit): Parts {
  const model = new VideoModel(app, options);
  const panel = (id: string) => videoInfo.panels.find((one) => one.id === id)!;
  app.views.add({ id: 'media', title: panel('media').title, home: 'browser', body: { kind: 'custom', component: () => <MediaView app={app} model={model} /> } });
  app.views.add({ id: 'effects', title: panel('effects').title, home: 'browser', body: { kind: 'custom', component: () => <EffectsView app={app} model={model} /> } });
  app.views.add({ id: 'preview', title: panel('preview').title, home: 'viewer', body: { kind: 'custom', component: () => <Preview app={app} model={model} /> } });
  app.views.add({ id: 'inspector', title: panel('inspector').title, home: 'side', body: { kind: 'props', grid: inspectorGrid(model) } });
  app.views.add({ id: 'timeline', title: `${panel('timeline').title} · ${options.sequence}`, home: 'edit', body: { kind: 'custom', component: () => <VideoTimeline app={app} model={model} /> } });
  app.views.add({ id: 'meters', title: panel('meters').title, home: 'levels', body: { kind: 'custom', component: () => <Meters app={app} model={model} /> } });

  transportCommands(app, model, 'video');
  const jump = (way: 1 | -1) => () => {
    const points = editPoints(model.line);
    const next = way > 0 ? points.find((one) => one > model.at + 1e-6) : [...points].reverse().find((one) => one < model.at - 1e-6);
    if (next === undefined) return false;
    model.seek(next);
  };
  const pickClip = (way: 1 | -1) => () => {
    const clips = [...model.line.clips].sort((a, b) => a.start - b.start || a.track.localeCompare(b.track));
    if (!clips.length) return false;
    const at = clips.findIndex((one) => one.id === model.chosen?.id);
    const next = clips[at < 0 ? 0 : (at + way + clips.length) % clips.length]!;
    app.selection.select(`clip:${next.id}`, 'keys');
  };
  const say = (text: string) => () => kit.say(text);
  const commands: [string, string, () => boolean | void][] = [
    ['video.split', 'Split at the playhead', () => model.split()],
    ['video.delete', 'Delete the selected clip', () => model.remove(false)],
    ['video.ripple-delete', 'Ripple delete the selected clip', () => model.remove(true)],
    ['video.ripple', 'Turn ripple edits on or off', () => ((model.mode = model.mode === 'ripple' ? 'free' : 'ripple'), model.tell(), kit.say(model.mode === 'ripple' ? 'Ripple edits: on' : 'Ripple edits: off (free)'))],
    ['video.snapping', 'Turn snapping on or off', () => ((model.snapping = !model.snapping), model.tell(), kit.say(model.snapping ? 'Snapping: on' : 'Snapping: off'))],
    ['video.undo', 'Undo', () => model.undo()],
    ['video.redo', 'Redo', () => model.redo()],
    ['video.reverse', 'Play backwards (J)', () => model.shuttle(-1)],
    ['video.stop', 'Stop (K)', () => model.shuttle(0)],
    ['video.forward', 'Play forwards (L)', () => model.shuttle(1)],
    ['video.start', 'Go to the start', () => model.seek(0)],
    ['video.end', 'Go to the end', () => model.seek(model.end)],
    ['video.next-edit', 'Go to the next edit', jump(1)],
    ['video.previous-edit', 'Go to the previous edit', jump(-1)],
    ['video.next-clip', 'Select the next clip', pickClip(1)],
    ['video.previous-clip', 'Select the previous clip', pickClip(-1)],
    ['video.insert', 'Insert the selected media at the playhead', () => (app.selection.kind() === 'media' ? model.insert(app.selection.current!.slice(6)) : false)],
    ['video.deselect', 'Select nothing', () => (app.selection.current ? app.selection.select(null) : false)],
    ['video.export', 'Export the sequence', say('Export: a label in this prototype; it renders nothing.')],
    ['video.import', 'Import media', say('Import: a label in this prototype; the library holds sample media.')],
  ];
  for (const [id, name, run] of commands) app.commands.add({ id, name, run });
  kit.bind(
    {
      space: 'video.play',
      j: 'video.reverse',
      k: 'video.stop',
      l: 'video.forward',
      ',': 'video.back',
      '.': 'video.step',
      home: 'video.start',
      end: 'video.end',
      up: 'video.previous-edit',
      down: 'video.next-edit',
      s: 'video.split',
      'mod+b': 'video.split',
      delete: 'video.delete',
      backspace: 'video.delete',
      'shift+delete': 'video.ripple-delete',
      'shift+backspace': 'video.ripple-delete',
      r: 'video.ripple',
      n: 'video.snapping',
      'mod+z': 'video.undo',
      'mod+shift+z': 'video.redo',
      'mod+y': 'video.redo',
      ']': 'video.next-clip',
      '[': 'video.previous-clip',
      i: 'video.insert',
      escape: 'video.deselect',
      'mod+m': 'video.export',
      'mod+i': 'video.import',
    },
    'not-typing',
  );
  // `.` and `,` with Shift are `>` and `<` as typed.
  kit.bind({ '>': 'video.faster', '<': 'video.slower' }, 'not-typing');
  return {
    menus: [
      { name: 'File', items: ['video.import', 'video.export'] },
      { name: 'Edit', items: ['video.undo', 'video.redo', '-', 'video.split', 'video.delete', 'video.ripple-delete', '-', 'video.insert', 'video.deselect'] },
      { name: 'Sequence', items: ['video.ripple', 'video.snapping', '-', 'video.next-clip', 'video.previous-clip'] },
      { name: 'Playback', items: ['video.play', 'video.reverse', 'video.stop', 'video.forward', '-', 'video.back', 'video.step', 'video.start', 'video.end', 'video.next-edit', 'video.previous-edit', '-', 'video.faster', 'video.slower'] },
    ],
  };
}

export const videoEditor: Template<VideoOptions> = { ...videoInfo, parts };
