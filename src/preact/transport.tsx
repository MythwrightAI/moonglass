// A transport bar: back, play and pause, step, the speeds, and a timeline to scrub, over a `TransportModel`
// (`core/transport.ts`). Each button names its command's keys in its title where the app registered the commands.

import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { useFingerSlide } from './fingerslide.ts';
import { watchTransport } from './fittransport.ts';
import { usePutAway } from './opener.ts';
import type { MoonGlass } from '../core/app.ts';
import { keysOf } from '../core/commands.ts';
import { stepNames, type TransportModel } from '../core/transport.ts';
import { Glyph } from './glyphs.tsx';
import { mac } from './palette.tsx';
import { useHeard } from './workbench.tsx';
import { tooltip } from '../core/tooltip.ts';

/**
 * Play, pause, step, a speed and a place along a length of time: the bar under anything that plays.
 * @also player, playback, scrub, timeline, time line, stop, seek, speed
 * @not the buttons and the time line only: what plays, and its sound, is the app's.
 */
export function TransportBar({ model, app, prefix = 'transport', label = 'Playback', duration }: { model: TransportModel; app?: MoonGlass; prefix?: string; label?: string;
  /** The whole length spoken with the timeline position, even when the length beside the bar is hidden. */
  duration?: string;
}) {
  useHeard((heard) => model.listen(heard));
  const bindings = app?.bindings() ?? [];
  const tip = (name: string, command: string) => tooltip(name, keysOf(bindings, `${prefix}.${command}`, mac)[0]);
  const names = stepNames(model.stepWord);
  const playing = model.playing();
  const line = model.timeline;
  const shown = (speed: number) => `${speed}×`;
  const bar = useRef<HTMLDivElement>(null);
  const now = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const [folded, setFolded] = useState(false);
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const slide = useFingerSlide(line);
  const share = line ? (line.at() - line.from()) / (line.to() - line.from() || 1) : 0;
  usePutAway(open, () => popup.current, close, undefined, () => now.current);
  useLayoutEffect(() => watchTransport(bar.current!, one => {
    setFolded(one);
    if (!one) close();
  }), [!!line, !!model.restart, !!model.back]);
  useLayoutEffect(() => {
    const list = popup.current;
    if (!list) return;
    list.showPopover();
    const place = () => {
      const anchor = now.current!.getBoundingClientRect();
      list.style.left = Math.max(0, Math.min(anchor.left, innerWidth - list.offsetWidth)) + 'px';
      list.style.top = Math.max(0, anchor.bottom + list.offsetHeight <= innerHeight ? anchor.bottom : anchor.top - list.offsetHeight) + 'px';
    };
    place();
    (list.querySelector<HTMLElement>('[aria-checked=true]') ?? list.querySelector('button'))?.focus({ preventScroll: true });
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [open]);
  const done = () => {
    close();
    now.current?.focus({ preventScroll: true });
  };
  const choices = model.speeds.map((speed, index) => (
    <button key={speed} type="button" role="radio" tabIndex={open && model.speed() !== speed ? -1 : 0} aria-checked={Math.abs(model.speed() - speed) < 1e-9}
      onKeyDown={event => {
        if (!open) return;
        if (event.key === 'Escape') {
          event.stopPropagation();
          done();
          return;
        }
        const by = ['ArrowRight', 'ArrowDown'].includes(event.key) ? 1 : ['ArrowLeft', 'ArrowUp'].includes(event.key) ? -1 : 0;
        if (!by) return;
        event.preventDefault();
        event.stopPropagation();
        const next = (index + by + model.speeds.length) % model.speeds.length;
        (event.currentTarget.parentElement!.children[next] as HTMLElement).focus();
        model.setSpeed(model.speeds[next]!);
      }}
      onClick={() => { model.setSpeed(speed); if (open) done(); }}>
      {shown(speed)}
    </button>
  ));
  return (
    <div ref={bar} class="mg-transport" role="group" aria-label={label}>
      {model.restart && (
        <button type="button" class="mg-tbtn" aria-label="Start again" {...tip('Start again', 'restart')} onClick={() => model.restart!()}>
          <Glyph name="sync" />
        </button>
      )}
      {model.back && (
        <button type="button" class="mg-tbtn" aria-label={names.back} {...tip(names.back, 'back')} onClick={() => model.back!()}>
          <Glyph name="back" />
        </button>
      )}
      <button type="button" class="mg-tbtn mg-tbtn-play" aria-label={playing ? 'Pause' : 'Play'} aria-pressed={playing} {...tip(playing ? 'Pause' : 'Play', 'play')} onClick={() => model.play(!playing)}>
        <Glyph name={playing ? 'pause' : 'play'} />
      </button>
      <button type="button" class="mg-tbtn" aria-label={names.forward} {...tip(names.forward, 'step')} onClick={() => model.step()}>
        <Glyph name="step" />
      </button>
      <div class="mg-speeds" role="radiogroup" aria-label="Speed">
        {choices}
      </div>
      <button ref={now} class="mg-speed-now" type="button" aria-haspopup="dialog" aria-expanded={open}
        aria-label={`Speed ${shown(model.speed())}`} onClick={() => setOpen(!open)} data-speed={shown(model.speed())}>{folded && shown(model.speed())}</button>
      {open && <div ref={popup} popover="manual" class="mg-speed-popup" role="dialog" aria-label="Playback speed">
        <div class="mg-speeds" role="radiogroup" aria-label="Speed">{choices}</div>
      </div>}
      {line && (
        <label class="mg-scrub" {...tooltip('Drag to go back; it plays on from there')}>
          <input
            type="range"
            min={line.from()}
            max={Math.max(line.from(), line.to())}
            step={line.step ?? 'any'}
            value={line.at()}
            aria-label="Timeline"
            aria-valuetext={duration ? `${line.label?.(line.at()) ?? line.at()} of ${duration}` : line.label?.(line.at())}
            style={{ '--mg-share': Math.max(0, Math.min(1, share)) }}
            {...slide}
          />
          <span class="mg-scrub-at">{line.label ? line.label(line.at()) : Math.round(line.at())}</span>
        </label>
      )}
    </div>
  );
}
