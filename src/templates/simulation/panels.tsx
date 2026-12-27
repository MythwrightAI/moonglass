// The Simulation template's panels: the stage (an app's own stage drawing its state, or the sample's station, or the
// measures large; the step it is at and the transport under it), the parameters and seed (the kit's Inspector, a value that does not fit refused in a
// sentence), and the measures (each one's figure now, and a chart of the ones charted, step by step).

import { useLayoutEffect, useRef } from 'preact/hooks';
import type { MoonGlass } from '../../core/app.ts';
import type { QueueState } from '../../core/simqueue.ts';
import type { SimStage } from '../../core/simstage.ts';
import type { SimParam, SimValue } from '../../core/simulation.ts';
import { paramRead } from '../../core/simulation.ts';
import type { InspectField } from '../../preact/index.ts';
import { Inspector, Plot, TransportBar, useHeard } from '../../preact/index.ts';
import type { SimPlayer } from './model.ts';
import { StageDrawn } from './stage.tsx';

const said = (value: SimValue) => (typeof value === 'boolean' ? (value ? 'On' : 'Off') : String(value));

/** The measures now, as words: what a stage that says nothing of itself is read as. */
const measuresSaid = (player: SimPlayer) => {
  const now = player.run.history.at(-1) ?? {};
  return player.model.meta.measures.map((one) => `${one.name} ${now[one.name] ?? 'not measured'}${one.unit ? ` ${one.unit}` : ''}`).join(', ');
};

export function StageView({ app, player, stage }: { app: MoonGlass; player: SimPlayer; stage: SimStage | null }) {
  useHeard((heard) => player.listen(heard));
  // Under the panels (decision 0164), the stage stands in the kept room between its head and its transport: their
  // heights, written for the stylesheet.
  const holder = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const stage = holder.current;
    if (!stage) return;
    const head = stage.querySelector<HTMLElement>(':scope > .sim-stage-head')?.offsetHeight ?? 0;
    const foot = stage.querySelector<HTMLElement>(':scope > .sim-transport')?.offsetHeight ?? 0;
    stage.style.setProperty('--sim-head', `${head}px`);
    stage.style.setProperty('--sim-foot', `${foot}px`);
  }, []);
  const state = player.run.state as Partial<QueueState>;
  const queue = !stage && Array.isArray(state.waiting) && Array.isArray(state.bays);
  const now = player.run.history.at(-1) ?? {};
  let said = '';
  if (stage) {
    try {
      said = stage.says?.(player.run.state) ?? '';
    } catch {
      said = '';
    }
  }
  return (
    <div class="sim-stage" data-sim-stage data-step={player.at()} ref={holder}>
      <div class="sim-stage-head">
        <span class="sim-stage-step" data-sim-step>
          {player.heading} {player.at()} of {player.length}
        </span>
        <span class="sim-stage-seed">Seed {player.run.seed}</span>
      </div>
      <div class={`sim-stage-body${stage ? ' is-drawn' : ''}`}>
        {stage ? (
          <StageDrawn app={app} player={player} stage={stage} label={said || measuresSaid(player)} />
        ) : queue ? (
          <div class="sim-station" role="img" aria-label={`${state.waiting!.length} waiting, ${state.bays!.filter(Boolean).length} of ${state.bays!.length} bays busy`}>
            <div class="sim-lane" data-sim-waiting={state.waiting!.length}>
              {state.waiting!.slice(-40).map((came) => (
                <span key={came} class="sim-car" />
              ))}
            </div>
            <div class="sim-bays">
              {state.bays!.map((bay, at) => (
                <span key={at} class="sim-bay" data-busy={bay ? 'true' : 'false'}>
                  {bay && <span class="sim-car is-worked" style={{ '--sim-left': String(bay.left / Math.max(1, state.service ?? 1)) }} />}
                </span>
              ))}
            </div>
          </div>
        ) : (
          <dl class="sim-figures-big">
            {player.model.meta.measures.map((one) => (
              <div key={one.name}>
                <dt>{one.name}</dt>
                <dd>{now[one.name] ?? '—'}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
      <div class="sim-transport">
        <TransportBar model={player} app={app} prefix="sim" label="Run" />
      </div>
    </div>
  );
}

function fieldOf(param: SimParam, value: SimValue): InspectField {
  if (param.kind === 'number') return { id: param.name, label: param.name, value: said(value), note: param.says };
  const options = param.kind === 'flag' ? ['On', 'Off'] : (param.options ?? []);
  return { id: param.name, label: param.name, value: said(value), kind: 'choice', options: options.map((one) => ({ value: one })), note: param.says };
}

export function ParametersView({ player }: { player: SimPlayer }) {
  useHeard((heard) => player.listen(heard));
  const params = player.model.meta.params;
  return (
    <div class="sim-params" data-sim-params>
      <Inspector
        // One run is shown: another writer of it leaves what is typed, and a run begun again writes its values in.
        thing="run"
        parts={[
          { title: 'Parameters', fields: params.map((one) => fieldOf(one, player.run.params[one.name] ?? one.default)) },
          {
            title: 'Run',
            fields: [
              { id: 'seed', label: 'Seed', value: String(player.run.seed), note: 'The same seed plays the same run' },
              { id: 'length', label: player.stepWord ? 'Run length' : 'Steps', value: String(player.length), fixed: true },
            ],
          },
        ]}
        onChange={(id, value) => {
          if (id === 'seed') return player.setSeed(value.trim() === '' ? Number.NaN : Number(value));
          const param = params.find((one) => one.name === id);
          return param ? player.setParam(id, paramRead(param, value)) : null;
        }}
      />
    </div>
  );
}

export function MeasuresView({ player, charts }: { player: SimPlayer; charts: readonly string[] }) {
  useHeard((heard) => player.listen(heard));
  const measures = player.model.meta.measures;
  // The measures charted that the model has; all of them where it has none of those named (another model's names).
  const named = measures.filter((one) => charts.includes(one.name));
  const charted = named.length ? named : measures;
  const history = player.run.history;
  const now = history.at(-1) ?? {};
  return (
    <div class="sim-measures" data-sim-measures>
      <div class="sim-figures">
        {measures.map((one) => (
          <div key={one.name} class="sim-figure" data-measure={one.name}>
            <span class="sim-figure-name">{one.name}</span>
            <span class="sim-figure-value">
              {now[one.name] ?? '—'}
              {one.unit && <span class="sim-figure-unit"> {one.unit}</span>}
            </span>
          </div>
        ))}
      </div>
      <div class="sim-chart">
        <Plot
          title={`Measures by ${player.unit}`}
          kind="line"
          width="fill"
          height="fill"
          labels={history.map((one) => String(one.step ?? ''))}
          series={charted.map((one) => ({ name: one.name, unit: one.unit, values: history.map((each) => each[one.name] ?? null) }))}
        />
      </div>
    </div>
  );
}
