// The demo's Stage (moonglass-448, decision 0237): `StagePicks` over two stages. A `SceneView` whose things go round and
// can be played and stopped, where carrying one moves what it goes round; and an SVG of the app's own, in a field 1.6 by
// 1 moved in hundredths, with a turned thing, a locked one, a slanting line and a grey strip where nothing may stand.
// Undo takes back a change to either as one step. Its check reads what the app holds, written out under the stages.

import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import type { FrameChange, Mark, MarkPlace, SnapBox, StageThing } from '../src/preact/index.ts';
import { SceneView, StagePicks } from '../src/preact/index.ts';
import { ZoomArea } from '../src/nav/index.ts';

const DROPPED = 'text/x-demo-thing';
const FIELD = { width: 1.6, height: 1 };
const SHEET = { x: 0, y: 0, width: 640, height: 400 };

/** A thing of the scene: where the middle of what it goes round is, how far from it, and its size. */
interface Goer {
  x: number;
  y: number;
  round: number;
  width: number;
  height: number;
}

interface Model {
  scene: Record<string, Goer>;
  sheet: StageThing[];
}

const GOERS: Record<string, { kind: 'circle' | 'box' | 'text' | 'bar'; words: string }> = {
  post: { kind: 'bar', words: 'Post' },
  ball: { kind: 'circle', words: 'Ball' },
  crate: { kind: 'box', words: 'Crate' },
  sign: { kind: 'text', words: 'Sign' },
};

/** From one end of the slanting line to the other, in the SVG's field. */
const slant = (box: SnapBox) => (point: { x: number; y: number }) => {
  const along = Math.max(0, Math.min(1, ((point.x - box.x) * box.width - (point.y - box.y - box.height) * box.height) / (box.width ** 2 + box.height ** 2)));
  return Math.max(0, Math.hypot(point.x - box.x - along * box.width, point.y - box.y - box.height + along * box.height) - 0.005);
};

const line = (box: SnapBox): StageThing => ({ id: 'wire', name: 'Wire', box, distance: slant(box) });

const START: Model = {
  scene: {
    post: { x: 850, y: 300, round: 0, width: 50, height: 220 },
    ball: { x: 250, y: 220, round: 110, width: 90, height: 90 },
    crate: { x: 520, y: 380, round: 90, width: 150, height: 100 },
    sign: { x: 520, y: 100, round: 40, width: 44, height: 44 },
  },
  sheet: [
    { id: 'card', name: 'Card', box: { x: 0.3, y: 0.12, width: 0.4, height: 0.28 } },
    { id: 'tilted', name: 'Tilted', box: { x: 0.9, y: 0.16, width: 0.44, height: 0.2 }, angle: 0.5 },
    { id: 'disc', name: 'Disc', box: { x: 0.34, y: 0.6, width: 0.24, height: 0.24 }, even: true },
    line({ x: 0.74, y: 0.6, width: 0.34, height: 0.3 }),
    { id: 'pin', name: 'Pin', box: { x: 1.32, y: 0.68, width: 0.16, height: 0.16 }, locked: true },
  ],
};

const STRIP = 'Nothing may stand in the grey strip.';

function Stages({ app }: { app: MoonGlass }) {
  const [model, setModel] = useState(START);
  const [past, setPast] = useState<Model[]>([]);
  const [chosen, choose] = useState<string[]>([]);
  const [marked, mark] = useState<string[]>([]);
  const [shown, show] = useState<FrameChange[] | null>(null);
  const [drawn, draw] = useState<FrameChange[] | null>(null);
  const [playing, play] = useState(false);
  const [time, setTime] = useState(0);
  const [late, setLate] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const [log, setLog] = useState<string[]>([]);
  const latest = useRef({ model, time });
  latest.current = { model, time };
  const places = useRef<() => MarkPlace[]>(() => []);
  const scene = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const area = useRef<ZoomArea | null>(null);

  useEffect(() => {
    if (!playing) return;
    const stop = app.frames.onFrame((dt) => {
      setTime((was) => was + dt);
      app.frames.invalidate();
    });
    app.frames.invalidate();
    return stop;
  }, [playing]);

  useEffect(() => {
    if (!zoomed) return;
    const made = new ZoomArea(app, frame.current!, content.current!, { bounds: () => SHEET, limits: { min: 0.25, max: 4 }, fitMost: 1 });
    area.current = made;
    return () => made.dispose();
  }, [zoomed]);

  // Read by the Stage's check: where the scene's marks are, and how often the part asks.
  useLayoutEffect(() => {
    Object.assign(scene.current!, { places: () => places.current(), asked: (scene.current as unknown as { asked?: number }).asked ?? 0 });
  }, []);

  /** Where a goer is at a time, from what it goes round. */
  const about = (goer: Goer, at: number) => ({ x: goer.x + goer.round * Math.cos(at), y: goer.y + goer.round * Math.sin(at) });

  const marks: Mark[] = Object.entries(model.scene).map(([id, goer]) => {
    const held = shown?.find((one) => one.id === id)?.box;
    const at = held ? { x: held.x + held.width / 2, y: held.y + held.height / 2 } : about(goer, time);
    const { kind, words } = GOERS[id]!;
    const width = held?.width ?? goer.width;
    const height = held?.height ?? goer.height;
    return { key: id, kind, words, x: at.x, y: at.y, size: kind === 'text' ? height : width, height, value: words, tone: id === 'post' ? 'dim' : 'accent' };
  });

  /** Keeps the model as one step of Undo. */
  const keep = (next: (was: Model) => Model) => {
    setPast((was) => [...was, latest.current.model]);
    setModel((was) => (latest.current.model = next(was)));
  };

  /** Now, or a second and a half on where answers are late. */
  const answer = (then: () => string | void) => (late ? new Promise<string | void>((resolve) => setTimeout(() => resolve(then()), 1500)) : then());
  const told = (changes: FrameChange[], what: string) => setLog((was) => [...was, `${what} ${changes.map((one) => one.id).join(' ')}`]);

  const keepScene = (changes: FrameChange[], what: string) => {
    told(changes, what);
    const at = latest.current.time;
    return answer(() =>
      keep((was) => {
        const next = { ...was.scene };
        for (const { id, box } of changes) {
          const goer = next[id]!;
          const now = about(goer, at);
          next[id] = { ...goer, x: goer.x + box.x + box.width / 2 - now.x, y: goer.y + box.y + box.height / 2 - now.y, width: box.width, height: box.height };
        }
        return { ...was, scene: next };
      }),
    );
  };

  const keepSheet = (changes: FrameChange[], what: string) => {
    told(changes, what);
    // Set by the Stage's check, to refuse one change of several and keep the rest.
    const check = scene.current as unknown as { refuseNext?: boolean };
    const refuse = check.refuseNext;
    check.refuseNext = false;
    return answer(() => {
      if (refuse) return 'Not this one.';
      if (changes.some((one) => one.box.x < 0.15)) return STRIP;
      keep((was) => ({
        ...was,
        sheet: was.sheet.map((one) => {
          const box = changes.find((each) => each.id === one.id)?.box;
          return !box ? one : one.id === 'wire' ? line(box) : { ...one, box };
        }),
      }));
    });
  };

  const sheet = model.sheet.map((one) => ({ ...one, box: drawn?.find((each) => each.id === one.id)?.box ?? one.box }));
  const picture = (
    <svg class="demo-stage-svg" viewBox={`0 0 ${FIELD.width} ${FIELD.height}`} aria-hidden="true">
      <rect class="demo-stage-ground" x="0" y="0" width={FIELD.width} height={FIELD.height} />
      <rect class="demo-stage-strip" x="0" y="0" width="0.15" height={FIELD.height} />
      {sheet.map(({ id, box, angle }) => {
        const { x, y, width, height } = box;
        if (id === 'wire') return <line key={id} class="demo-stage-wire" data-thing={id} x1={x} y1={y + height} x2={x + width} y2={y} />;
        const turn = angle ? `rotate(${(angle * 180) / Math.PI} ${x + width / 2} ${y + height / 2})` : undefined;
        return id === 'disc' || id.startsWith('dot') ? (
          <ellipse key={id} class="demo-stage-thing" data-thing={id} cx={x + width / 2} cy={y + height / 2} rx={width / 2} ry={height / 2} />
        ) : (
          <rect key={id} class={`demo-stage-thing ${id === 'pin' ? 'is-locked' : ''}`} data-thing={id} x={x} y={y} width={width} height={height} transform={turn} />
        );
      })}
    </svg>
  );
  const picks = (
    <StagePicks
      app={app}
      label="Sheet"
      field={FIELD}
      step={0.01}
      things={() => latest.current.model.sheet}
      chosen={marked}
      onChoose={mark}
      onShow={draw}
      onChange={keepSheet}
      accepts={DROPPED}
      onDropped={(name, point, on) => {
        const id = `dot${latest.current.model.sheet.length}`;
        setLog((was) => [...was, `Drop ${name} on ${on ?? 'the ground'}`]);
        keep((was) => ({ ...was, sheet: [...was.sheet, { id, name, even: true, box: { x: +(point.x - 0.06).toFixed(2), y: +(point.y - 0.06).toFixed(2), width: 0.12, height: 0.12 } }] }));
      }}
    >
      {picture}
    </StagePicks>
  );

  return (
    <div class="demo-stage">
      <div class="demo-stage-acts">
        <button type="button" class="mg-button" data-act="play" aria-pressed={playing} onClick={() => play(!playing)}>
          {playing ? 'Stop' : 'Play'}
        </button>
        <button
          type="button"
          class="mg-button"
          data-act="undo"
          disabled={!past.length}
          onClick={() => {
            setModel((latest.current.model = past.at(-1)!));
            setPast(past.slice(0, -1));
          }}
        >
          Undo
        </button>
        <span class="demo-stage-chip" data-act="chip" draggable onDragStart={(event) => event.dataTransfer?.setData(DROPPED, 'Dot')}>
          Drag a dot onto the sheet
        </span>
        <label>
          <input type="checkbox" data-act="late" checked={late} onChange={(event) => setLate(event.currentTarget.checked)} /> Answer late
        </label>
        <label>
          <input type="checkbox" data-act="zoomed" checked={zoomed} onChange={(event) => setZoomed(event.currentTarget.checked)} /> In a zoom area
        </label>
        {zoomed &&
          [0.5, 1, 2].map((scale) => (
            <button type="button" class="mg-button quiet" data-zoom={scale} onClick={() => area.current && area.current.zoomBy(scale / area.current.view.scale)}>
              {scale * 100}%
            </button>
          ))}
      </div>
      <div class="demo-stage-pair">
        <div class="demo-stage-box demo-stage-scene" ref={scene}>
          <StagePicks
            app={app}
            label="Scene"
            field={{ width: 1000, height: 600 }}
            things={() => {
              const element = scene.current as unknown as { asked: number };
              element.asked += 1;
              return places.current();
            }}
            chosen={chosen}
            onChoose={choose}
            onShow={show}
            onChange={keepScene}
            plays={playing}
          >
            <SceneView app={app} label="Things going round" marks={marks} glide={{ ms: 0 }} onReady={(ask) => (places.current = ask)} />
          </StagePicks>
        </div>
        {zoomed ? (
          <div key="zoomed" class="demo-stage-box demo-stage-area" ref={frame}>
            <div class="demo-stage-content" ref={content}>
              {picks}
            </div>
          </div>
        ) : (
          <div key="plain" class="demo-stage-box">
            {picks}
          </div>
        )}
      </div>
      <pre class="demo-stage-said" data-said="model">
        {JSON.stringify({ scene: model.scene, sheet: model.sheet.map(({ id, box }) => ({ id, box })), steps: past.length })}
      </pre>
      <pre class="demo-stage-said" data-said="log">
        {JSON.stringify(log)}
      </pre>
    </div>
  );
}

export function addStage(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.stage', name: 'Open view: Stage', paletteOnly: true, run: () => app.openView('stage') });
  app.views.add({ id: 'stage', title: 'Stage', glyph: 'select', home: 'main', body: { kind: 'custom', component: () => <Stages app={app} /> } });
}
