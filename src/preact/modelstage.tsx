// A 3D model's stage (moonglass-126, M8; decision 0172), as Mythwright's client draws one (`views/modelview.tsx`,
// `files.css`): a bar 6 by 10 px in over a line, with Reset view, Fit and Floor (pressed while it shows) and the line
// saying how large the model is and how many triangles it has; under it the room on the page's ground the model is
// drawn in, as large as the stage gives it, drawn only while something moves. 0 resets the view. What draws it is the
// app's `ModelShown` (the three module's `modelIn3d`); while there is none the room says it is being read, or why it
// cannot be drawn. The kit fetches and decodes nothing.
//
//   <ModelStage model={shown} name="car.glb" />

import { useEffect, useRef, useState } from 'preact/hooks';
import type { ModelShown } from '../core/model.ts';
import { Presence } from './presence.tsx';

export interface ModelStageProps {
  /** What draws the model, or null while it is read or where it cannot be drawn. */
  model: ModelShown | null;
  /** Its name, for whoever hears the stage read. */
  name: string;
  /** Why it cannot be drawn, said in the room in place of it. */
  unable?: string | null;
  /** What the line says before it is drawn (its kind). */
  kind?: string;
}

/**
 * A 3D model shown in a panel: turned, zoomed, reset, on a floor, with its size and triangles.
 * @panel
 * @also 3D, mesh, glTF, model viewer
 */
export function ModelStage({ model, name, unable = null, kind = 'A 3D model' }: ModelStageProps) {
  const room = useRef<HTMLDivElement>(null);
  const [floor, setFloor] = useState(true);
  // The model is mounted into the room and told its size as the room changes; given up as it goes.
  useEffect(() => {
    const element = room.current;
    if (!model || !element) return;
    const surface = model.mount(element);
    const sized = () => surface.resize(Math.max(1, element.clientWidth), Math.max(1, element.clientHeight), window.devicePixelRatio || 1);
    const watching = new ResizeObserver(sized);
    watching.observe(element);
    sized();
    surface.shown(true);
    model.floor(floor);
    return () => {
      watching.disconnect();
      surface.dispose();
    };
  }, [model]);
  const ready = Boolean(model) && !unable;
  const state = unable ? 'unable' : model ? 'drawn' : 'reading';
  return (
    <div
      class="mg-model-stage"
      data-state={state}
      onKeyDown={(event) => {
        if (event.key !== '0' || !model || event.ctrlKey || event.metaKey || event.altKey) return;
        event.preventDefault();
        model.reset();
      }}
    >
      <div class="mg-model-bar" role="toolbar" aria-label="Model">
        <span class="mg-model-grow" />
        <button type="button" class="mg-button ghost" disabled={!ready} title="Seen again from where it was first seen (0)" onClick={() => model?.reset()}>
          Reset view
        </button>
        <button type="button" class="mg-button ghost" disabled={!ready} title="The whole of it in the room it has, from where it is seen now" onClick={() => model?.fit()}>
          Fit
        </button>
        <button
          type="button"
          class="mg-button ghost"
          disabled={!ready}
          aria-pressed={floor}
          title={floor ? 'Hide the floor under it' : 'Show the floor under it'}
          onClick={() => {
            setFloor(!floor);
            model?.floor(!floor);
          }}
        >
          Floor
        </button>
        <span class="mg-model-size" aria-label="Its size">
          {ready && model ? model.said : kind}
        </span>
      </div>
      <div class="mg-model-room">
        {/* The surface's own, and where its keys are heard: nothing of the stage's drawn in it. */}
        <div class="mg-model-canvas" ref={room} tabIndex={0} role="img" aria-label={`${name}, a 3D model: drag to turn it, the wheel to zoom, the right button to move it, 0 to see it as first seen`} />
        <Presence show={!ready} kind="fade">
          <p class="mg-model-said" role="status">
            {unable ?? `Reading ${name}`}
          </p>
        </Presence>
      </div>
    </div>
  );
}
