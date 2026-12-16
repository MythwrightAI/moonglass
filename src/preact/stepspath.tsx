// A path of steps drawn (decision 0139, gap 169), as Mythwright draws a card's path: where something has been (solid
// boxes), where it is now (marked), where it is expected to go (dashed), joined by arrows down a line with the words of
// each turn beside it, and the steps off the line beside the box they leave, or under it where the width is narrow. Laid
// out by `layPath` to the width it has, as that changes. Its steps are one list of tabs: ↑ ↓ (and ← →), Home and End
// along them, Enter, Space or a press to choose one and again to let it go, Esc to let it go. What a chosen step opens
// is the app's (`opened`): under the drawing, or in place under the step where the width is narrow.
//
//   <PathSteps label="Its path" steps={steps} chosen={chosen} onChoose={setChosen} opened={chosen && <What id={chosen} />} />

import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { PathStep } from '../core/stepspath.ts';
import { layPath } from '../core/stepspath.ts';

export interface PathStepsProps {
  /** What the drawing is called, for those who cannot see it. */
  label: string;
  steps: readonly PathStep[];
  /** The step chosen, by its id. */
  chosen?: string | null;
  /** Told a step chosen, or none (the one chosen pressed again, or Esc). Without it the steps are only read. */
  onChoose?: (id: string | null) => void;
  /** What the chosen step opens, the app's. */
  opened?: ComponentChildren;
  /**
   * What the path's strokes mean, said under it (gap 234, Mythwright's Stages): a solid stroke before `past`, a dashed one
   * before `ahead`, and `more` after them.
   */
  legend?: { past: string; ahead: string; more?: string };
}

let made = 0;

const MOVES: Readonly<Record<string, (at: number, of: number) => number>> = {
  ArrowDown: (at, of) => Math.min(of - 1, at + 1),
  ArrowRight: (at, of) => Math.min(of - 1, at + 1),
  ArrowUp: (at) => Math.max(0, at - 1),
  ArrowLeft: (at) => Math.max(0, at - 1),
  Home: () => 0,
  End: (_, of) => of - 1,
};

/**
 * The path a thing takes through its steps, as boxes and arrows: where it has been, is now and is expected to go.
 * @panel
 * @also progress, stages, workflow, history of a card
 */
export function PathSteps({ label, steps, chosen = null, onChoose, opened, legend }: PathStepsProps) {
  const holder = useRef<HTMLDivElement>(null);
  const roomRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [size, setSize] = useState(1);
  const [roomFor, setRoomFor] = useState(0);
  const [focused, setFocused] = useState<string | null>(null);
  const own = useMemo(() => (made += 1), []);
  const marker = `mg-path-arrow-${own}`;
  const panel = `mg-path-opened-${own}`;

  useLayoutEffect(() => {
    const at = holder.current;
    if (!at) return;
    const measure = () => {
      setWidth(Math.floor(at.clientWidth));
      setSize(parseFloat(getComputedStyle(at).getPropertyValue('--mg-size')) || 1);
    };
    measure();
    const seen = new ResizeObserver(measure);
    seen.observe(at);
    return () => seen.disconnect();
  }, []);

  const ids = steps.flatMap((step) => [step.id, ...(step.branches ?? []).map((one) => one.id)]);
  const open = chosen && ids.includes(chosen) ? chosen : null;
  const narrowNow = width > 0 && width < 440;
  const laid = width > 0 ? layPath(steps, width, { size, room: open && opened && narrowNow ? { id: open, height: roomFor } : null }) : null;
  const order = laid ? laid.boxes.map((box) => box.step.id) : [];
  const current = focused && order.includes(focused) ? focused : (open ?? laid?.boxes.find((box) => box.step.tense === 'now')?.step.id ?? order[0] ?? null);

  // What opens in place is measured as it is drawn and as it changes, so the steps under it stand clear of it.
  useLayoutEffect(() => {
    const at = roomRef.current;
    if (!at) return;
    const measure = () => setRoomFor(at.offsetHeight);
    measure();
    const seen = new ResizeObserver(measure);
    seen.observe(at);
    return () => seen.disconnect();
  }, [open, laid?.narrow]);

  const focus = (id: string) => {
    setFocused(id);
    holder.current?.querySelector<HTMLElement>(`[data-step="${CSS.escape(id)}"]`)?.focus();
  };
  const choose = (id: string) => {
    setFocused(id);
    onChoose?.(open === id ? null : id);
  };
  const keys = (event: KeyboardEvent, id: string) => {
    const move = MOVES[event.key];
    if (move) {
      event.preventDefault();
      const to = order[move(order.indexOf(id), order.length)];
      if (to) focus(to);
    } else if ((event.key === 'Enter' || event.key === ' ') && onChoose) {
      event.preventDefault();
      choose(id);
    } else if (event.key === 'Escape' && open && onChoose) {
      event.preventDefault();
      event.stopPropagation();
      onChoose(null);
    }
  };
  // Esc inside what a step opens lets it go and gives the keyboard back to the step.
  const fromOpened = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || !open || !onChoose) return;
    event.preventDefault();
    event.stopPropagation();
    onChoose(null);
    focus(open);
  };
  const what = open && opened && (
    <div ref={roomRef} id={panel} class="mg-path-opened" role="tabpanel" onKeyDown={fromOpened} style={laid?.room ? { position: 'absolute', left: `${laid.room.x}px`, top: `${laid.room.y}px`, width: `${laid.room.w}px` } : undefined}>
      {opened}
    </div>
  );

  return (
    <>
      <div class="mg-path" ref={holder} data-narrow={laid?.narrow || undefined} style={laid ? { height: `${laid.height}px` } : undefined}>
        {laid && (
          <>
            <svg class="mg-path-lines" width={laid.width} height={laid.height} viewBox={`0 0 ${laid.width} ${laid.height}`} aria-hidden="true">
              <defs>
                <marker id={marker} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                  <path class="mg-path-arrow" d="M0 0L8 4L0 8z" />
                </marker>
              </defs>
              {laid.lines.map((line) => (
                <g key={line.key} class="mg-path-line" data-ahead={line.dashed || undefined}>
                  <path d={line.d} marker-end={`url(#${marker})`} />
                  {line.label.map((words, at) => (
                    <text key={at} x={line.lx} y={line.ly + at * 13 * size} class="mg-path-when">
                      {words}
                    </text>
                  ))}
                </g>
              ))}
            </svg>
            <div role="tablist" aria-orientation="vertical" aria-label={label}>
              {laid.boxes.map(({ step, branch, x, y, w, h }) => (
                <div
                  key={step.id}
                  class="mg-path-step"
                  role="tab"
                  data-step={step.id}
                  data-tense={step.tense}
                  data-branch={branch || undefined}
                  data-tone={step.tone}
                  aria-selected={step.id === open}
                  aria-controls={step.id === open && opened ? panel : undefined}
                  aria-label={step.full ?? [step.title, step.right, step.sub, step.mark, step.said].filter(Boolean).join(', ')}
                  tabIndex={step.id === current ? 0 : -1}
                  style={{ left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` }}
                  onClick={() => onChoose && choose(step.id)}
                  onFocus={() => setFocused(step.id)}
                  onKeyDown={(event) => keys(event, step.id)}
                >
                  <span class="mg-path-head">
                    <span class="mg-path-title">{step.title}</span>
                    {step.right && <span class="mg-path-right">{step.right}</span>}
                  </span>
                  {(step.sub || step.mark) && (
                    <span class="mg-path-sub">
                      {step.sub}
                      {step.mark && <strong class="mg-path-mark">{step.mark}</strong>}
                    </span>
                  )}
                  {step.said && <span class="mg-path-said">{step.said}</span>}
                  {step.live && <span class="mg-path-pulse" aria-hidden="true" />}
                </div>
              ))}
            </div>
          </>
        )}
        {laid?.narrow && what}
      </div>
      {legend && (
        <p class="mg-path-legend">
          <span class="mg-path-stroke" aria-hidden="true" /> {legend.past} <span class="mg-path-stroke is-ahead" aria-hidden="true" /> {legend.ahead}
          {legend.more}
        </p>
      )}
      {laid && !laid.narrow && what}
    </>
  );
}
