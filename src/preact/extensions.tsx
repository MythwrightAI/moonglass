// The extensions an app offers, drawn: each with what it does, what it reaches and may do, a field for each thing it
// asks for, Turn on and Turn off, and its settings while it is on. Every rule is the core's (`core/extensions.ts`);
// this draws and listens.

import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import type { MoonGlass } from '../core/app.ts';
import type { Extension } from '../core/extensions.ts';
import { PERMISSION_NAMES } from '../core/extensions.ts';
import type { Setting } from '../core/settings.ts';
import { useHeard } from './workbench.tsx';

const sentence = (error: unknown) => (error instanceof Error ? error.message : String(error));

/**
 * The extensions an app offers, each turned on or off with its settings. The extensions offered. `empty` is what is
 * said where there are none: words, or what the app draws, as how one comes to be there.
 * @panel
 * @also plugins, integrations, add-ons, connect a service
 */
export function ExtensionsView({ app, empty = 'No extensions are offered here.' }: { app: MoonGlass; empty?: ComponentChildren }) {
  useHeard((heard) => {
    const unlisten = [app.extensions.listen(heard), app.extensions.available.listen(heard), app.settings.listen(heard), app.settingValues.listen(heard)];
    return () => unlisten.forEach((one) => one());
  });
  const offered = app.extensions.available.list();
  if (offered.length === 0) return <div class="mg-extensions">{typeof empty === 'string' ? <p class="mg-ext-none">{empty}</p> : empty}</div>;
  return (
    <div class="mg-extensions" role="list" aria-label="Extensions">
      {offered.map((extension) => (
        <ExtensionCard key={extension.id} app={app} extension={extension} />
      ))}
    </div>
  );
}

function ExtensionCard({ app, extension }: { app: MoonGlass; extension: Extension }) {
  const state = app.extensions.state(extension.id);
  const [given, setGiven] = useState<Record<string, string>>({});
  const [said, setSaid] = useState<string | null>(null);
  const on = state.status === 'on';
  const turnOn = async (event: Event) => {
    event.preventDefault();
    setSaid(null);
    try {
      await app.extensions.turnOn(extension.id, given);
      setGiven({});
    } catch (error) {
      setSaid(sentence(error));
    }
  };
  const { origins = [], permissions = [], asks = [] } = extension.needs;
  const settings = app.settings.list().filter((one) => one.owner === extension.id);
  const told = said ?? state.said;
  const field = (id: string) => ({
    class: 'mg-prop-input mg-prop-text',
    name: id,
    autocomplete: 'off',
    spellcheck: false,
    value: given[id] ?? '',
    onInput: (event: Event) => setGiven({ ...given, [id]: (event.currentTarget as HTMLInputElement).value }),
  });
  return (
    <section class="mg-ext" role="listitem" data-extension={extension.id} aria-label={extension.name}>
      <header class="mg-ext-head">
        <h3>{extension.name}</h3>
        <span class={`mg-ext-status mg-ext-${state.status.replace(' ', '-')}`}>{state.status}</span>
      </header>
      <p class="mg-ext-summary">{extension.summary}</p>
      {(origins.length > 0 || permissions.length > 0) && (
        <ul class="mg-ext-needs">
          {permissions.map((one) => (
            <li key={one}>{PERMISSION_NAMES[one]}</li>
          ))}
          {origins.length > 0 && <li>Reaches {origins.join(', ')}</li>}
        </ul>
      )}
      {on ? (
        <div class="mg-ext-on">
          {settings.map((setting) => (
            <SettingField key={setting.id} app={app} setting={setting} />
          ))}
          <button type="button" class="mg-ext-button" onClick={() => app.extensions.turnOff(extension.id)}>
            Turn off
          </button>
        </div>
      ) : (
        <form class="mg-ext-form" onSubmit={turnOn}>
          {asks.map((ask) => (
            <label key={ask.id} class="mg-ext-ask">
              <span>{ask.label[0]!.toUpperCase() + ask.label.slice(1)}</span>
              {ask.secret ? <input type="password" {...field(ask.id)} /> : <input type="text" {...field(ask.id)} />}
              {ask.hint && <small>{ask.hint[0]!.toUpperCase() + ask.hint.slice(1)}</small>}
            </label>
          ))}
          <button type="submit" class="mg-ext-button mg-ext-primary" disabled={state.status === 'turning on'}>
            Turn on
          </button>
        </form>
      )}
      {told && (
        <p class="mg-ext-said" role="alert">
          {told}
        </p>
      )}
    </section>
  );
}

/**
 * One setting's field: a choice, a switch, a number or text, bound to `app.settingValues`.
 * @also switch, checkbox, toggle, number field, preference
 */
export function SettingField({ app, setting }: { app: MoonGlass; setting: Setting }) {
  const [said, setSaid] = useState<string | null>(null);
  const value = app.settingValues.get(setting.id);
  const set = (next: string | number | boolean) => {
    try {
      app.settingValues.set(setting.id, next);
      setSaid(null);
    } catch (error) {
      setSaid(sentence(error));
    }
  };
  const read = (event: Event) => (event.currentTarget as HTMLInputElement | HTMLSelectElement).value;
  let field;
  if (setting.choices) {
    field = (
      <select class="mg-prop-select" value={String(value)} onChange={(event) => set(read(event))}>
        {setting.choices.map((one) => (
          <option key={one} value={one}>
            {one}
          </option>
        ))}
      </select>
    );
  } else if (typeof setting.init === 'boolean') {
    field = <input type="checkbox" checked={Boolean(value)} onChange={(event) => set((event.currentTarget as HTMLInputElement).checked)} />;
  } else if (typeof setting.init === 'number') {
    field = <input class="mg-prop-input" type="number" min={setting.min} max={setting.max} value={Number(value)} onChange={(event) => set(Number(read(event)))} />;
  } else {
    field = <input spellcheck={false} class="mg-prop-input mg-prop-text" value={String(value)} onChange={(event) => set(read(event))} />;
  }
  return (
    <label class="mg-ext-ask" data-setting={setting.id}>
      <span>{setting.name}</span>
      {field}
      {setting.hint && <small>{setting.hint}</small>}
      {said && <small role="alert">{said}</small>}
    </label>
  );
}
