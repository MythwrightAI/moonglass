import { along, type Pose, type Tone } from '../core/scene.ts';
import type { SimLook } from '../core/simstage.ts';
import { fittedIn } from '../core/stagepicks.ts';
import { glyphDrawing } from './glyphpaths.ts';

function colour(look: SimLook, tone: Tone = 'accent') {
  return Object.hasOwn(look.tints, tone) ? look.tints[tone as keyof SimLook['tints']] :
    look[tone as Exclude<Tone, keyof SimLook['tints']>];
}

/** The field a scene's marks stand in. */
export const FIELD = { width: 1000, height: 600 } as const;

/** The smallest letters of a scene, in the field's units: 12 px on the screen, or the app's least where that is more. */
export const smallestText = (least: number, ratio: number, scale: number) => Math.max(12, least)*ratio/scale;

export function paintScene(g: CanvasRenderingContext2D, poses: readonly Pose[], look: SimLook, least: number, ratio: number, focus?: string) {
  const { width, height } = g.canvas;
  const fit = fittedIn(FIELD, g.canvas);
  if (!fit) return;
  const { scale } = fit;
  g.resetTransform();
  g.clearRect(0,0,width,height);
  g.setTransform(scale,0,0,scale,fit.x,fit.y);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = g.lineCap = 'round';
  const all = new Map<string, Pose>();
  if (poses.some(p => p.mark.kind === 'link')) {
    for (const p of poses) all.set(p.key,p);
  }
  const route = (p: Pose, t: number) => {
    const m = p.mark;
    if (m.kind !== 'link') return;
    const a = all.get(m.from), b = all.get(m.to);
    if (a && b) return along(a,b,m.route,t);
  };
  // Draw the wires behind the nodes. The arrow sits on the last leg, clear of the node.
  for (const p of poses) {
    const m = p.mark;
    if (m.kind !== 'link') continue;
    const start = route(p,0);
    if (!start) continue;
    g.globalAlpha = p.alpha;
    g.strokeStyle = colour(look,m.tone);
    g.lineWidth = p.size;
    g.beginPath();
    g.moveTo(start.x,start.y);
    const count = m.route === 'curve' ? 40 : 4;
    for (let i=1; i<=count; i++) {
      const pt = route(p,i/count)!;
      g.lineTo(pt.x,pt.y);
    }
    g.stroke();
    if (m.arrow) {
      const tip = route(p,.85)!, back = route(p,.84)!;
      g.save();
      g.translate(tip.x,tip.y);
      g.rotate(Math.atan2(tip.y-back.y,tip.x-back.x));
      const len = Math.max(10,p.size*3);
      g.beginPath();
      g.moveTo(-len,-len*.6);
      g.lineTo(0,0);
      g.lineTo(-len,len*.6);
      g.stroke();
      g.restore();
    }
  }
  for (const p of poses) {
    const m = p.mark;
    const point = m.kind === 'dot' ? routeForDot(m.link,p.at) : m.kind === 'link' ? route(p,.5) : p;
    if (!point) continue;
    const { x,y } = point;
    const r = p.size/2;
    g.globalAlpha = p.alpha;
    g.fillStyle = colour(look,m.tone);
    if (m.kind === 'circle' || m.kind === 'dot') {
      g.beginPath();
      g.arc(x,y,r,0,Math.PI*2);
      g.fill();
    } else if (m.kind !== 'link') {
      g.save();
      g.translate(x,y);
      g.rotate(p.angle);
      g.strokeStyle = g.fillStyle;
      g.lineWidth = Math.max(2,r*.16);
      g.beginPath();
      switch (m.kind) {
        case 'box': case 'bar':
          g.fillRect(-r,-p.height/2,p.size,p.height);
          break;
        case 'triangle': case 'diamond':
          g.moveTo(0,-r);
          g.lineTo(r,m.kind === 'triangle' ? r : 0);
          if (m.kind === 'diamond') g.lineTo(0,r);
          g.lineTo(-r,m.kind === 'triangle' ? r : 0);
          g.fill();
          break;
        case 'ring': case 'arc':
          g.arc(0,0,r,m.start ?? 0,m.end ?? (m.kind === 'arc' ? Math.PI : Math.PI*2));
          g.stroke();
          break;
        case 'text':
          g.font = `${Math.max(smallestText(least,ratio,scale),p.size)}px system-ui`;
          g.fillText(String(m.value ?? m.words),0,0);
          break;
        case 'icon': case 'path': {
          const glyph = m.path !== undefined ? { d:m.path } : glyphDrawing(m.icon ?? 'dot');
          g.scale(p.size/24,p.size/24);
          g.translate(-12,-12);
          g.lineWidth = 1.7;
          if (glyph.d) g.stroke(new Path2D(glyph.d));
          if (glyph.solid) g.fill(new Path2D(glyph.solid));
        }
      }
      g.restore();
    }
    if (p.key === focus || p.light) {
      g.globalAlpha = p.key === focus ? 1 : p.light;
      g.strokeStyle = look.ink;
      g.lineWidth = 2*ratio/scale;
      g.beginPath();
      g.arc(x,y,Math.max(r,p.height/2)+7*ratio/scale,0,Math.PI*2);
      g.stroke();
    }
  }
  function routeForDot(key: string, at: number) {
    const link = all.get(key);
    return link && route(link,at);
  }
}
