// The agent over a composer (decision 0209): one small line at the box's right end, so the box never moves as it changes. A
// dot lit while the agent listens and breathing while it works, then two quiet pickers: the agent by its name, which opens
// the agents there are to switch to and Disconnect, and the model it runs on, which opens the models it offers with the one
// that runs checked. "working…" stands alone at the line's left end while it is at work. Everything it shows is plain
// values the app gives; every choice is told the app, which says who the agent is, what it offers and what a choice does.
//
//   <AgentLine name="Helper" state="listening" model="Large 2" models={offered} agents={others} onModel={choose} onSwitch={switchTo} onDisconnect={leave} />
//   <Composer … />

import { useEffect, useRef, useState } from 'preact/hooks';
import { focusLater } from '../core/keyboard.ts';
import { tooltip } from '../core/tooltip.ts';
import { Popover } from './fields.tsx';
import { pressed } from './opener.ts';

/** Where the agent stands: listening for what is sent, at work on what it was handed, or not listening now. */
export type AgentState = 'listening' | 'working' | 'inactive';

/** A model the agent offers. */
export interface AgentModel {
  id: string;
  /** Its name and version, as the agent said them. */
  name: string;
  /** Faint words under its name: what it is for. */
  about?: string;
  /** "(default)" after its name: the one the agent's own default stands for. */
  isDefault?: boolean;
  /** The one that runs, checked. */
  chosen?: boolean;
}

/** An agent there is to switch to; the one in use among them, `chosen`. */
export interface AgentOffered {
  id: string;
  name: string;
  chosen?: boolean;
}

/** Which of the line's two pickers is open. */
export type AgentPicker = 'agent' | 'models';

export interface AgentLineProps {
  /** What the agent's button says (a short name). */
  name: string;
  /** Its whole name, in tips and the pickers' heads; `name` where none is given. */
  title?: string;
  state: AgentState;
  /** What the dot says to a screen reader and in its tip; the kit's words for the state where none are given. */
  stateSaid?: string;
  /** The model it runs on; none where nothing is known of one, and then no model's button. */
  model?: string | null;
  /** The models it offers, the one that runs `chosen`. */
  models?: readonly AgentModel[];
  /** Said under the models in place of choosing one (an agent that chooses its own); the models may then not be pressed. */
  modelsNote?: string;
  /** The agents there are to switch to, the one in use among them; where it is not, it is listed checked, alone. */
  agents?: readonly AgentOffered[];
  /** Told a model chosen that is not the one that runs. */
  onModel?: (id: string) => void;
  /** Told an agent chosen that is not the one in use. */
  onSwitch?: (id: string) => void;
  /** Told Disconnect pressed; whether to ask first, and what it does, are the app's. With none, no Disconnect. */
  onDisconnect?: () => void;
  /** The keys the app binds to open the agent's picker and to Disconnect, as they are said (`Alt+Shift+Enter`). */
  switchKeys?: string;
  disconnectKeys?: string;
  /** Given the way to open a picker, for the app's own keys: called with the line's opener, and with null as it goes. */
  onOpener?: (open: ((which: AgentPicker) => void) | null) => void;
}

/** A picker's line that may be pressed. */
const LIVE = ':not(:disabled):not([aria-disabled])';

const SAID: Record<AgentState, (title: string) => string> = {
  listening: (title) => `${title} is listening`,
  working: (title) => `${title} is working; it reads what you send when it next listens`,
  inactive: () => 'Inactive: not listening now',
};

/**
 * The agent and the model it runs on, over a composer: switch agent, choose a model, disconnect.
 * @also agent picker, model picker, model selector, which AI, choose the model, assistant status
 * @not the conversation; not the composer under it.
 */
export function AgentLine({ name, title: whole, state, stateSaid, model, models = [], modelsNote, agents = [], onModel, onSwitch, onDisconnect, switchKeys, disconnectKeys, onOpener }: AgentLineProps) {
  const title = whole ?? name;
  const [open, setOpen] = useState<AgentPicker | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const agent = useRef<HTMLButtonElement>(null);
  const modelButton = useRef<HTMLButtonElement>(null);
  const close = () => setOpen(null);
  /** Opened with its checked line given the keyboard: by the app's key, or ↓ on its button. */
  const openWithKeys = (which: AgentPicker) => {
    setOpen(which);
    focusLater(() => {
      const lines = root.current?.querySelector(`[data-picker="${which}"]`);
      return lines?.querySelector<HTMLElement>(`[aria-checked="true"]${LIVE}`) ?? lines?.querySelector<HTMLElement>(`[role^="menuitem"]${LIVE}`);
    });
  };
  useEffect(() => {
    onOpener?.(openWithKeys);
    return () => onOpener?.(null);
  }, []);
  // Esc puts the picker away, wherever the keyboard is, and gives the keyboard back to its button.
  useEffect(() => {
    if (!open) return;
    const button = open === 'agent' ? agent.current : modelButton.current;
    const key = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      event.preventDefault();
      event.stopPropagation();
      close();
      button?.focus();
    };
    document.addEventListener('keydown', key, true);
    return () => document.removeEventListener('keydown', key, true);
  }, [open]);
  const turn = (which: AgentPicker) => {
    if (open === which) return close();
    if (pressed()?.by === 'arrow') return openWithKeys(which);
    setOpen(which);
  };
  const said = stateSaid ?? SAID[state](title);
  const others = agents.some((one) => one.chosen) ? agents : [...agents, { id: '', name: title, chosen: true }];
  // ↑ ↓ Home End along a picker's lines.
  const onKeyDown = (event: KeyboardEvent) => {
    const lines = [...(root.current?.querySelector(`[data-picker="${open}"]`)?.querySelectorAll<HTMLElement>(`[role^="menuitem"]${LIVE}`) ?? [])];
    const at = lines.indexOf(document.activeElement as HTMLElement);
    const to = { ArrowDown: at + 1, ArrowUp: at < 0 ? lines.length - 1 : at - 1, Home: 0, End: lines.length - 1 }[event.key];
    if (to === undefined || !lines.length) return;
    event.preventDefault();
    lines[(to + lines.length) % lines.length]?.focus();
  };
  return (
    <div ref={root} class={`mg-agent-line is-${state}`} data-state={state}>
      {state === 'working' && (
        <span class="mg-agent-line-state" role="status">
          working<span class="mg-agent-line-dots" aria-hidden="true">…</span>
        </span>
      )}
      <span class="mg-agent-line-dot" role="img" aria-label={said} {...tooltip(said)} />
      <button ref={agent} type="button" class="mg-agent-line-name" aria-expanded={open === 'agent'} aria-haspopup="menu" aria-label={`${title}: switch to another agent${onDisconnect ? ' or disconnect' : ''}`} {...tooltip(`${title}: switch${onDisconnect ? ' or disconnect' : ''}`, switchKeys)} onClick={() => turn('agent')}>
        {name}
        <span class="mg-agent-line-twist" aria-hidden="true">
          ▾
        </span>
      </button>
      {model && (
        <button ref={modelButton} type="button" class="mg-agent-line-model" aria-expanded={open === 'models'} aria-haspopup="menu" aria-label={`${model}: the models ${title} offers`} {...tooltip(`${title} runs on ${model}`)} onClick={() => turn('models')}>
          {model}
          <span class="mg-agent-line-twist" aria-hidden="true">
            ▾
          </span>
        </button>
      )}
      <Popover open={open === 'agent'} anchor={() => agent.current} close={close} class="mg-agent-pop" label="Agents" role="menu">
        <div data-picker="agent" class="mg-agent-pop-lines" onKeyDown={onKeyDown}>
          <p class="mg-agent-pop-head">Agents</p>
          {others.map((one) =>
            one.id ? (
              <button key={one.id} type="button" role="menuitemradio" aria-checked={Boolean(one.chosen)} class="mg-agent-pop-item" onClick={() => (close(), !one.chosen && onSwitch?.(one.id))}>
                <span>{one.name}</span>
                {one.chosen && <span aria-hidden="true">✓</span>}
              </button>
            ) : (
              <span key="in-use" role="menuitemradio" aria-checked="true" aria-disabled="true" class="mg-agent-pop-item is-alone">
                <span>{one.name}</span>
                <span aria-hidden="true">✓</span>
              </span>
            ),
          )}
          {onDisconnect && (
            <>
              <span class="mg-agent-pop-rule" role="separator" />
              <button type="button" role="menuitem" class="mg-agent-pop-item" onClick={() => (close(), onDisconnect())}>
                <span>Disconnect</span>
                {disconnectKeys && <kbd>{disconnectKeys}</kbd>}
              </button>
            </>
          )}
        </div>
      </Popover>
      <Popover open={open === 'models'} anchor={() => modelButton.current} close={close} class="mg-agent-pop" label={`The models ${title} offers`} role="menu">
        <div data-picker="models" class="mg-agent-pop-lines" onKeyDown={onKeyDown}>
          <p class="mg-agent-pop-head">The models {title} offers</p>
          {models.map((one) => (
            <button key={one.id} type="button" role="menuitemradio" aria-checked={Boolean(one.chosen)} class="mg-agent-pop-item is-offered" disabled={Boolean(modelsNote)} onClick={() => (close(), !one.chosen && onModel?.(one.id))}>
              <span class="mg-agent-pop-model">
                <span>
                  {one.name}
                  {one.isDefault && <span class="mg-agent-pop-faint"> (default)</span>}
                </span>
                {one.about && <span class="mg-agent-pop-about">{one.about}</span>}
              </span>
              {one.chosen && <span aria-hidden="true">✓</span>}
            </button>
          ))}
          {modelsNote && <p class="mg-agent-pop-note">{modelsNote}</p>}
          {!models.length && !modelsNote && (
            <p class="mg-agent-pop-note">
              {title} runs on {model}, and has said no others it offers.
            </p>
          )}
        </div>
      </Popover>
    </div>
  );
}
