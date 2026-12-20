// An immediate-style panel drawn as real HTML controls: a range, a switch, a button, a group of choices, read-outs.
// Each is reachable by keyboard and named for a screen reader. The panel is described again whenever a value changes.

import { focusLater } from '../core/keyboard.ts';
import type { Control, ImmediatePanel } from '../core/immediate.ts';
import { describe, rounded } from '../core/immediate.ts';
import { useHeard } from './workbench.tsx';
import { tooltip } from '../core/tooltip.ts';
import { Select } from './fields.tsx';
import { Glide } from './glide.tsx';

const shown = (value: number, step: number) => value.toFixed(Math.min(4, (String(step).split('.')[1] ?? '').length));

/**
 * A panel of controls described in a few lines of code: sliders, switches, buttons, choices and read-outs over the
 * app's values.
 * @panel
 * @also slider, switch, checkbox, toggle, knob, number, controls, tweak, parameters
 */
export function ImmediateView({ panel }: { panel: ImmediatePanel }) {
  useHeard((heard) => panel.state.listen(heard));
  const controls = describe(panel);
  return (
    <div class="mg-immediate" role="group" aria-label={panel.title}>
      {controls.map((control, at) => (
        <ControlView key={`${control.kind}:${control.label}:${at}`} panel={panel} control={control} />
      ))}
    </div>
  );
}

function ControlView({ panel, control }: { panel: ImmediatePanel; control: Control }) {
  const { state } = panel;
  const { label, value, options } = control;
  switch (control.kind) {
    case 'heading':
      return <h3 class="mg-heading">{label}</h3>;
    case 'slider': {
      const min = options.min as number;
      const max = options.max as number;
      const step = options.step as number;
      const fill = ((value as number) - min) / (max - min || 1);
      const released = options.released as ((value: number) => void) | undefined;
      const letGo = (now: number) => {
        state.release(label);
        released?.(now);
      };
      return (
        <label class="mg-control mg-slider" style={{ '--fill': fill }} {...tooltip('Double-click to reset')}>
          <span class="mg-label">{label}</span>
          <span class="mg-control-value" aria-hidden="true">{shown(value as number, step)}</span>
          <input
            type="range"
            min={min}
            max={max}
            step={step}
            value={value as number}
            onInput={(event) => state.set(label, rounded(Number(event.currentTarget.value), min, max, step))}
            onChange={(event) => letGo(rounded(Number(event.currentTarget.value), min, max, step))}
            onDblClick={() => {
              const reset = options.reset as number;
              state.set(label, reset);
              letGo(reset);
            }}
          />
        </label>
      );
    }
    case 'toggle':
      return (
        <button type="button" class="mg-control mg-switch" role="switch" aria-checked={value as boolean} onClick={() => state.set(label, !value)}>
          <span class="mg-label">{label}</span>
          <span class="mg-knob" aria-hidden="true" />
        </button>
      );
    case 'button':
      return (
        <button type="button" class="mg-control mg-button" onClick={() => state.press(label)}>
          {label}
        </button>
      );
    case 'choice': {
      const list = options.options as string[];
      const pick = (one: string, focus: boolean, from?: HTMLElement) => {
        state.set(label, one);
        if (focus) focusLater(() => from?.parentElement?.querySelector<HTMLElement>('[aria-checked="true"]'));
      };
      const onKeyDown = (event: KeyboardEvent) => {
        const step = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[event.key];
        if (!step) return;
        event.preventDefault();
        const at = list.indexOf(value as string);
        pick(list[(at + step + list.length) % list.length]!, true, event.currentTarget as HTMLElement);
      };
      // Five choices or more are a list that opens, as a select: a row of them would not fit a panel's width.
      if (list.length > 4) {
        return (
          <div class="mg-control mg-control-choice mg-choice-list">
            <span class="mg-label" id={`choice-${panel.id}-${label}`}>
              {label}
            </span>
            <Select label={label} value={value as string} options={list} onChange={(one) => state.set(label, one)} />
          </div>
        );
      }
      return (
        <div class="mg-control mg-control-choice">
          <span class="mg-label" id={`choice-${panel.id}-${label}`}>
            {label}
          </span>
          <div class="mg-segments" role="radiogroup" aria-labelledby={`choice-${panel.id}-${label}`}>
            <Glide chosen='[aria-checked="true"]' class="mg-segments-mark" focus />
            {list.map((one) => (
              <button key={one} type="button" role="radio" aria-checked={one === value} tabIndex={one === value ? 0 : -1} onClick={() => pick(one, false)} onKeyDown={onKeyDown}>
                {one}
              </button>
            ))}
          </div>
        </div>
      );
    }
    case 'readout':
      return (
        <div class="mg-control mg-readout">
          <span class="mg-label">{label}</span>
          <span class="mg-control-value">{String(value)}</span>
        </div>
      );
    default:
      return null;
  }
}
