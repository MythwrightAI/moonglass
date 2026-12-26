// <SceneView app={app} marks={marks} label="Waiting for service" />
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { MoonGlass } from '../core/app.ts';
import { changes, picture, type Mark, type Pose } from '../core/scene.ts';
import { calmOf } from '../core/presence.ts';
import { lookOf } from '../core/simstage.ts';
import { leastWords } from './scale.ts';
import { paintScene } from './scenepaint.ts';

export interface SceneViewProps {
  app: MoonGlass;
  marks: readonly Mark[];
  label: string;
}

/** A stage of moving shapes, icons, words and packets on links from plain data. @panel */
export function SceneView({ app, marks, label }: SceneViewProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [chosen, choose] = useState<string | null>(null);
  const index = Math.max(0, marks.findIndex(m => m.key === chosen));
  const active = chosen === null ? undefined : marks[index];
  const update = useRef<(list: readonly Mark[], focus?: string) => void>(() => {});

  useLayoutEffect(() => {
    const el = canvas.current!;
    const g = el.getContext('2d');
    if (!g) return;
    let poses: Pose[] = [];
    let list: readonly Mark[] | undefined;
    let focus: string | undefined;
    let move = changes([],[]);
    let elapsed = 0;
    let dirty = true;
    let environment = true;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let instant = false;
    let ratio = 1;
    let least = 12;
    let look = lookOf(() => '');
    let draws = 0;
    const again = () => {
      dirty = true;
      app.frames.invalidate();
    };
    update.current = (next, key) => {
      if (list !== next) {
        move = changes(poses,next);
        elapsed = list && move.moving ? 0 : 180;
        list = next;
      }
      focus = key;
      el.dataset.moving = 'true';
      again();
    };
    const resize = () => {
      environment = true;
      again();
    };
    const stop = app.frames.onFrame(dt => {
      if (!dirty) return;
      dirty = false;
      if (environment) {
        environment = false;
        const box = el.getBoundingClientRect();
        ratio = window.devicePixelRatio || 1;
        el.width = Math.round(box.width*ratio);
        el.height = Math.round(box.height*ratio);
        const style = getComputedStyle(el);
        least = leastWords(el);
        look = lookOf(name => style.getPropertyValue(name));
        instant = !!el.closest('[data-tier="flat"]') ||
          calmOf(app.motion, reduced.matches, !!el.closest('[data-motion="calm"]'));
      }
      elapsed = instant ? 180 : elapsed + dt*1000;
      poses = picture(move,elapsed/180);
      paintScene(g,poses,look,least,ratio,focus);
      el.dataset.draws = String(++draws);
      el.dataset.moving = String(elapsed < 180);
      if (elapsed < 180) again();
    });
    const size = new ResizeObserver(resize);
    size.observe(el);
    reduced.addEventListener('change',resize);
    const observer = new MutationObserver(resize);
    observer.observe(document.documentElement, { attributes:true, attributeFilter:['style','class','data-motion','data-motion-choice','data-theme','data-light','data-tier'] });
    window.addEventListener('resize',resize);
    return () => {
      stop();
      size.disconnect();
      reduced.removeEventListener('change',resize);
      observer.disconnect();
      window.removeEventListener('resize',resize);
    };
  },[app]);
  useLayoutEffect(() => update.current(marks,active?.key),[app,marks,active?.key]);
  return <>
  <canvas ref={canvas} style={{display:'block',width:'100%',height:'100%'}} data-scene
    tabIndex={0} role="application" aria-label={active ? label + ', ' + active.words : label}
    onFocus={() => choose(marks[0]?.key ?? null)} onBlur={() => choose(null)}
    onKeyDown={e => {
      if (!marks.length || !['ArrowLeft','ArrowUp','ArrowRight','ArrowDown'].includes(e.key)) return;
      e.preventDefault();
      e.stopPropagation();
      const by = e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 1;
      choose(marks[(index+by+marks.length)%marks.length]!.key);
    }} />
  <span role="status" style={{position:'absolute',width:1,height:1,overflow:'hidden',clipPath:'inset(50%)'}}>{active?.words}</span>
  </>;
}
