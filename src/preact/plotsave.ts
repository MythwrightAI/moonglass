// A chart taken out of the page (moonglass-19, decision 0095), as Mythwright's (`chartsaved.ts`): the chart as it is
// drawn as a drawing (SVG) or a picture (PNG), saved as a file the browser downloads. Nothing is sent anywhere. A
// drawing taken out of the page loses its style sheet, so each element is given what the page drew it with, the look's
// colours as they are, light or dark.

const SHOWN = ['fill', 'fill-opacity', 'stroke', 'stroke-width', 'stroke-opacity', 'stroke-dasharray', 'stroke-linecap', 'stroke-linejoin', 'opacity', 'font-family', 'font-size', 'font-weight', 'font-variant-numeric', 'visibility', 'paint-order'];
const SVG = 'http://www.w3.org/2000/svg';

/** A copy of a drawn SVG with what the page drew each element with written on it. */
function styledCopy(drawn: SVGSVGElement): SVGSVGElement {
  const copy = drawn.cloneNode(true) as SVGSVGElement;
  const from = [drawn, ...drawn.querySelectorAll('*')];
  const to = [copy, ...copy.querySelectorAll('*')];
  from.forEach((element, nth) => {
    const style = getComputedStyle(element);
    to[nth]!.setAttribute('style', SHOWN.map((name) => `${name}:${style.getPropertyValue(name)}`).join(';'));
    to[nth]!.removeAttribute('class');
  });
  return copy;
}

/** The colour a chart is drawn on: the first box round it with one of its own. */
function groundOf(element: Element | null): string {
  for (let at = element; at; at = at.parentElement) {
    const colour = getComputedStyle(at).backgroundColor;
    if (colour && colour !== 'transparent' && !/rgba\(.*,\s*0\)$/.test(colour)) return colour;
  }
  return '#ffffff';
}

/** A chart as one drawing: its title and each panel where they are on the page, on the page's own ground. */
export function chartSvg(root: HTMLElement): { svg: string; width: number; height: number } {
  const box = root.getBoundingClientRect();
  const panels = [...root.querySelectorAll<SVGSVGElement>('svg.mg-plot-panel')];
  const title = root.querySelector<HTMLElement>('.mg-plot-title');
  const all = [...panels, ...(title ? [title] : [])].map((one) => one.getBoundingClientRect());
  const top = Math.min(...all.map((one) => one.top)) - 8;
  const bottom = Math.max(...all.map((one) => one.bottom)) + 8;
  const [width, height] = [Math.ceil(box.width), Math.ceil(bottom - top)];
  const out = document.createElementNS(SVG, 'svg');
  out.setAttribute('xmlns', SVG);
  out.setAttribute('width', String(width));
  out.setAttribute('height', String(height));
  out.setAttribute('viewBox', `0 0 ${width} ${height}`);
  const ground = document.createElementNS(SVG, 'rect');
  ground.setAttribute('width', '100%');
  ground.setAttribute('height', '100%');
  ground.setAttribute('fill', groundOf(root));
  out.append(ground);
  for (const drawn of panels) {
    const at = drawn.getBoundingClientRect();
    const copy = styledCopy(drawn);
    copy.setAttribute('x', String(at.left - box.left));
    copy.setAttribute('y', String(at.top - top));
    out.append(copy);
  }
  if (title) {
    const at = title.getBoundingClientRect();
    const style = getComputedStyle(title);
    const text = document.createElementNS(SVG, 'text');
    text.setAttribute('x', String(at.left - box.left));
    text.setAttribute('y', String(at.bottom - top - (at.height - parseFloat(style.fontSize)) / 2 - 2));
    text.setAttribute('style', `fill:${style.color};font-family:${style.fontFamily};font-size:${style.fontSize};font-weight:${style.fontWeight}`);
    text.textContent = title.textContent ?? '';
    out.append(text);
  }
  return { svg: new XMLSerializer().serializeToString(out), width, height };
}

/** A drawing made a picture, twice as fine as the page for a sharp file. */
export function pictureOf(svg: string, width: number, height: number): Promise<Blob> {
  return new Promise((done, fail) => {
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = width * 2;
      canvas.height = height * 2;
      const pen = canvas.getContext('2d');
      if (!pen) return fail(new Error('The browser gave no canvas to draw the picture on: save it as a drawing (SVG) instead.'));
      pen.scale(2, 2);
      pen.drawImage(image, 0, 0, width, height);
      canvas.toBlob((blob) => (blob ? done(blob) : fail(new Error('The browser would not make the picture: save it as a drawing (SVG) instead.'))), 'image/png');
    };
    image.onerror = () => fail(new Error('The chart could not be drawn as a picture: save it as a drawing (SVG) instead.'));
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });
}

/** Has the browser save `blob` as a file named `name`. */
export function saved(blob: Blob, name: string): void {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.style.display = 'none';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 0);
}
