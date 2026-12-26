// A transport bar: back, play and pause, step, the speeds, and a timeline to scrub, over a `TransportModel`
// (`core/transport.ts`). Each button names its command's keys in its title where the app registered the commands.

import type { MoonGlass } from '../core/app.ts';
import { keysOf } from '../core/commands.ts';
import type { TransportModel } from '../core/transport.ts';
import { Glyph } from './glyphs.tsx';
import { mac } from './palette.tsx';
import { useHeard } from './workbench.tsx';
import { tooltip } from '../core/tooltip.ts';

/**
 * Play, pause, step, a speed and a place along a length of time: the bar under anything that plays.
 * @also player, playback, scrub, timeline, time line, stop, seek, speed
 * @not the buttons and the time line only: what plays, and its sound, is the app's.
 */
export function TransportBar({ model, app, prefix = 'transport', label = 'Playback' }: { model: TransportModel; app?: MoonGlass; prefix?: string; label?: string }) {
  useHeard((heard) => model.listen(heard));
  const bindings = app?.bindings() ?? [];
  const tip = (name: string, command: string) => tooltip(name, keysOf(bindings, `${prefix}.${command}`, mac)[0]);
  const playing = model.playing();
  const line = model.timeline;
  const shown = (speed: number) => `${speed}×`;
  return (
    <div class="mg-transport" role="group" aria-label={label}>
      {model.restart && (
        <button type="button" class="mg-tbtn" aria-label="Start again" {...tip('Start again', 'restart')} onClick={() => model.restart!()}>
          <Glyph name="sync" />
        </button>
      )}
      {model.back && (
        <button type="button" class="mg-tbtn" aria-label="Step back" {...tip('Step back', 'back')} onClick={() => model.back!()}>
          <Glyph name="back" />
        </button>
      )}
      <button type="button" class="mg-tbtn mg-tbtn-play" aria-label={playing ? 'Pause' : 'Play'} aria-pressed={playing} {...tip(playing ? 'Pause' : 'Play', 'play')} onClick={() => model.play(!playing)}>
        <Glyph name={playing ? 'pause' : 'play'} />
      </button>
      <button type="button" class="mg-tbtn" aria-label="Step forward" {...tip('Step forward', 'step')} onClick={() => model.step()}>
        <Glyph name="step" />
      </button>
      <div class="mg-speeds" role="radiogroup" aria-label="Speed">
        {model.speeds.map((speed) => (
          <button key={speed} type="button" role="radio" aria-checked={Math.abs(model.speed() - speed) < 1e-9} onClick={() => model.setSpeed(speed)}>
            {shown(speed)}
          </button>
        ))}
      </div>
      {line && (
        <label class="mg-scrub" {...tooltip('Drag to go back; it plays on from there')}>
          <input
            type="range"
            min={line.from()}
            max={Math.max(line.from(), line.to())}
            step={line.step ?? 'any'}
            value={line.at()}
            aria-label="Timeline"
            aria-valuetext={line.label?.(line.at())}
            onInput={(event) => line.seek(Number(event.currentTarget.value), false)}
            onChange={(event) => line.seek(Number(event.currentTarget.value), true)}
          />
          <span class="mg-scrub-at">{line.label ? line.label(line.at()) : Math.round(line.at())}</span>
        </label>
      )}
    </div>
  );
}
