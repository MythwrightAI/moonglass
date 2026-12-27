// The Simulation template's stage drawn by an app's own stage (decision 0124): a 2D drawing on a canvas kept at the
// stage's size, or a stage of its own mounted into it (a three scene). It is drawn in the app's frames and only when
// something changed (the step, the size, the look), so a paused run asks for no frame; a drawing that fails is said in
// a sentence over the stage, and the run goes on.

import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { MoonGlass } from '../../core/app.ts';
import type { SimLook, SimStage } from '../../core/simstage.ts';
import { lookOf } from '../../core/simstage.ts';
import { SceneView } from '../../preact/scene.tsx';
import type { SimPlayer } from './model.ts';

const message = (error: unknown) => (error instanceof Error ? error.message : String(error));

/** The look as the stage's element wears it: its tokens, and its own ground where it has one. */
function lookAt(element: HTMLElement): SimLook {
  const css = getComputedStyle(element);
  const ground = css.backgroundColor && css.backgroundColor !== 'rgba(0, 0, 0, 0)' ? css.backgroundColor : css.getPropertyValue('--mg-panel-solid');
  return lookOf((name) => css.getPropertyValue(name), ground);
}

export function StageDrawn({ app, player, stage, label }: { app: MoonGlass; player: SimPlayer; stage: SimStage; label: string }) {
  const state = player.run.state;
  // Transport changes can render the same state again while its marks are still moving.
  const scene = useMemo(() => {
    if (stage.kind !== 'scene') return null;
    try {
      return { marks: stage.marks(state) };
    } catch (error) {
      return { problem: message(error) };
    }
  }, [stage, state]);
  if (stage.kind === 'scene') {
    if (!scene?.marks) return <div role="alert">The stage could not draw {player.unit} {player.at()}. {scene?.problem}</div>;
    return <div class="sim-drawn" data-sim-drawn="scene">
      <SceneView app={app} marks={scene.marks} label={label} />
    </div>;
  }
  return <Surface app={app} player={player} stage={stage} label={label} />;
}

function Surface({ app, player, stage, label }: { app: MoonGlass; player: SimPlayer; stage: Exclude<SimStage, { kind: 'scene' }>; label: string }) {
  const holder = useRef<HTMLDivElement>(null);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    const element = holder.current!;
    let size = { width: 0, height: 0, ratio: 1 };
    let look: SimLook | null = null;
    let dirty = true;
    let draws = 0;
    let said: string | null = null;
    const failed = (now: string | null) => {
      if (now === said) return;
      said = now;
      setProblem(now);
    };
    const looked = () => (look ??= lookAt(element));
    const counted = () => {
      draws += 1;
      element.dataset.draws = String(draws);
      element.dataset.drawn = String(player.at());
    };

    let draw: () => void;
    let resized: () => void;
    let dispose = () => {};
    if (stage.kind === '2d') {
      const canvas = document.createElement('canvas');
      canvas.className = 'sim-canvas';
      element.append(canvas);
      const context = canvas.getContext('2d');
      draw = () => {
        if (!context || !size.width || !size.height) return;
        const width = Math.round(size.width * size.ratio);
        const height = Math.round(size.height * size.ratio);
        if (canvas.width !== width || canvas.height !== height) {
          canvas.width = width;
          canvas.height = height;
        }
        context.setTransform(size.ratio, 0, 0, size.ratio, 0, 0);
        context.clearRect(0, 0, size.width, size.height);
        context.save();
        try {
          stage.draw(context, player.run.state, { ...size, step: player.at(), look: looked() });
          failed(null);
        } catch (error) {
          failed(`The stage could not draw ${player.unit} ${player.at()}: ${message(error)}`);
        }
        context.restore();
        counted();
      };
      resized = () => {};
      dispose = () => canvas.remove();
    } else {
      let mounted: ReturnType<typeof stage.mount> | null = null;
      try {
        mounted = stage.mount(element, { app, look: looked });
      } catch (error) {
        failed(`The stage could not be put up: ${message(error)}`);
      }
      draw = () => {
        if (!mounted) return;
        try {
          mounted.draw(player.run.state, player.at());
          failed(null);
        } catch (error) {
          failed(`The stage could not draw ${player.unit} ${player.at()}: ${message(error)}`);
        }
        counted();
      };
      resized = () => mounted?.resize(size.width, size.height, size.ratio);
      dispose = () => mounted?.dispose();
    }

    const unframe = app.frames.onFrame(() => {
      if (!dirty) return;
      dirty = false;
      draw();
    });
    const again = () => {
      dirty = true;
      app.frames.invalidate();
    };
    const unlisten = player.listen(again);
    const watch = new ResizeObserver(() => {
      const box = element.getBoundingClientRect();
      size = { width: box.width, height: box.height, ratio: window.devicePixelRatio || 1 };
      resized();
      again();
    });
    watch.observe(element);
    // A look changed is drawn in its colours.
    const looks = new MutationObserver(() => {
      look = null;
      again();
    });
    looks.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-light', 'data-tier', 'style', 'class'] });
    again();
    return () => {
      unframe();
      unlisten();
      watch.disconnect();
      looks.disconnect();
      dispose();
    };
  }, [app, player, stage]);

  return (
    <div class="sim-drawn" role="img" aria-label={label} data-sim-drawn={stage.kind}>
      {/* What the stage draws into is the stage's own: nothing the page draws stands among its children. */}
      <div class="sim-drawn-surface" ref={holder} />
      {problem && <p class="sim-stage-problem">{problem}</p>}
    </div>
  );
}
