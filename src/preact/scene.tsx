// <SceneView app={app} marks={marks} label="Waiting for service" />
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { MoonGlass } from '../core/app.ts';
import { changes, picture, placesOf, type Ease, type Mark, type MarkPlace, type Pose } from '../core/scene.ts';
import { fittedIn } from '../core/stagepicks.ts';
import { calmOf } from '../core/presence.ts';
import { lookOf } from '../core/simstage.ts';
import { leastWords } from './scale.ts';
import { FIELD, paintScene, smallestText } from './scenepaint.ts';

/** A glide between two lists of marks, where none is said. */
const GLIDE = { ms: 180, ease: 'linear' } as const;

export interface SceneViewProps {
  app: MoonGlass;
  marks: readonly Mark[];
  label: string;
  /** How long the glide to new marks takes (180 ms) and how it goes (`linear`), read as they come. */
  glide?: { ms?: number; ease?: Ease };
  /**
   * A picture and nothing else: said by its label, or hidden from a screen reader where that is empty; no Tab stop and
   * no keys, and new marks are there at once.
   */
  still?: boolean;
  /**
   * Told once the stage is there, with `places`, to be asked whenever somebody wants to know where the marks are as they
   * were last drawn, half way through a glide too, in the field's 1000 by 600. Asking draws nothing.
   */
  onReady?: (places: () => MarkPlace[]) => void;
}

/** A stage of moving shapes, icons, words and packets on links from plain data. @panel */
export function SceneView({ app, marks, label, glide, still = false, onReady }: SceneViewProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [chosen, choose] = useState<string | null>(null);
  const index = Math.max(0, marks.findIndex(m => m.key === chosen));
  const active = still || chosen === null ? undefined : marks[index];
  const update = useRef<(list: readonly Mark[], focus?: string) => void>(() => {});
  const asked = useRef({ glide, still, onReady });
  asked.current = { glide, still, onReady };

  useLayoutEffect(() => {
    const el = canvas.current!;
    const g = el.getContext('2d');
    if (!g) return;
    let poses: Pose[] = [];
    let list: readonly Mark[] | undefined;
    let focus: string | undefined;
    let move = changes([],[]);
    let ms: number = GLIDE.ms;
    let ease: Ease = GLIDE.ease;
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
        const { glide, still } = asked.current;
        const said = glide?.ms;
        ms = said !== undefined && Number.isFinite(said) && said >= 0 ? said : GLIDE.ms;
        ease = glide?.ease ?? GLIDE.ease;
        move = changes(poses,next);
        elapsed = !still && list && move.moving ? 0 : ms;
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
      elapsed = instant || asked.current.still ? ms : elapsed + dt*1000;
      const moving = elapsed < ms;
      poses = picture(move, moving ? elapsed/ms : 1, ease);
      paintScene(g,poses,look,least,ratio,focus);
      el.dataset.draws = String(++draws);
      el.dataset.moving = String(moving);
      if (moving) again();
    });
    const size = new ResizeObserver(resize);
    size.observe(el);
    reduced.addEventListener('change',resize);
    const observer = new MutationObserver(resize);
    observer.observe(document.documentElement, { attributes:true, attributeFilter:['style','class','data-motion','data-motion-choice','data-theme','data-light','data-tier'] });
    window.addEventListener('resize',resize);
    const wide = (text: string, size: number) => {
      g.save();
      g.font = `${size}px system-ui`;
      const width = g.measureText(text).width;
      g.restore();
      return width;
    };
    asked.current.onReady?.(() => {
      const fit = fittedIn(FIELD, el);
      return fit ? placesOf(poses, wide, smallestText(least,ratio,fit.scale)) : [];
    });
    return () => {
      stop();
      size.disconnect();
      reduced.removeEventListener('change',resize);
      observer.disconnect();
      window.removeEventListener('resize',resize);
    };
  },[app]);
  useLayoutEffect(() => update.current(marks,active?.key),[app,marks,active?.key]);
  const style = {display:'block',width:'100%',height:'100%'};
  if (still) return <canvas ref={canvas} style={style} data-scene
    role={label ? 'img' : undefined} aria-label={label || undefined} aria-hidden={label ? undefined : 'true'} />;
  return <>
  <canvas ref={canvas} style={style} data-scene
    tabIndex={0} role="application" aria-label={active ? label + ', ' + active.words : label}
    onFocus={() => choose(marks[0]?.key ?? null)} onBlur={() => choose(null)}
    onKeyDown={e => {
      if (!marks.length || !['ArrowLeft','ArrowUp','ArrowRight','ArrowDown'].includes(e.key)) return;
      e.preventDefault();
      e.stopPropagation();
      const by = e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 1;
      choose(marks[(index+by+marks.length)%marks.length]!.key);
    }} />
  <span role="status" style={{position:'absolute',top:0,left:0,width:1,height:1,overflow:'hidden',clipPath:'inset(50%)'}}>{active?.words}</span>
  </>;
}
