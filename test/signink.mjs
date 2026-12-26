// Compare a button with the same button with just its sign hidden. Keep the actual
// padding, letter spacing, transform, text alignment and SVG paths in both frames.
export function signs() {
  const boxes = [];
  const style = document.createElement('style');
  style.id = 'check-signs';
  style.textContent = `
    /* A delayed keyboard tip can paint across the next row without taking pointer events. */
    .mg-tip { visibility: hidden !important; }
    :is(.mg-outline-buttons, .mg-inbox-buttons, .mg-plot-toolbar):has([data-check-sign]) { opacity: 1 !important; transition: none !important; }
    [data-check-sign] { opacity: 1 !important; pointer-events: auto !important; transition: none !important; }
    [data-check-hidden] [data-check-sign], [data-check-hidden] [data-check-sign] * {
      -webkit-text-fill-color: transparent !important; text-shadow: none !important;
    }
    /* The curve point itself is the mark. Its empty pseudo-element only enlarges the hit area. */
    [data-check-hidden] .mg-curve-point[data-check-sign],
    [data-check-hidden] [data-check-sign] :is(svg,img),
    [data-check-hidden] [data-check-sign]::before,
    [data-check-hidden] [data-check-sign]::after { visibility: hidden !important; }
  `;
  document.head.append(style);
  for (const el of document.querySelectorAll('button,[role="button"]')) {
    if (el.closest('[hidden],[inert]') || el.querySelector('button,[role="button"]')) continue;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height || r.left < 0 || r.top < 0 || r.bottom > innerHeight || r.right > innerWidth) continue;
    if (getComputedStyle(el).visibility !== 'visible') continue;
    const text = el.innerText?.trim() ?? '';
    const icon = el.querySelector('svg,img');
    const pseudo = getComputedStyle(el, '::before').content;
    if (text ? !/^(?:[^\p{L}\p{N}\s]\p{M}*|[.]{3})$/u.test(text) : !icon && (!pseudo || pseudo === 'none')) continue;
    el.setAttribute('data-check-sign', '');
    // Overflowing tab strips can cover part of a button. Test the centre and
    // four edge midpoints (rounded corners may legitimately miss the button).
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    const points = [[x, y], [r.left + 1, y], [r.right - 1, y], [x, r.top + 1], [x, r.bottom - 1]];
    if (points.some(([a, b]) => !el.contains(document.elementFromPoint(a, b)))) {
      el.removeAttribute('data-check-sign');
      continue;
    }
    boxes.push({ name: el.getAttribute('aria-label') || el.title || text || 'icon',
      kind: el.getAttribute('class') || el.tagName, left:r.left, top:r.top, width:r.width, height:r.height });
  }
  return boxes;
}

export function restore() {
  document.documentElement.removeAttribute('data-check-hidden');
  document.querySelectorAll('[data-check-sign]').forEach(el => el.removeAttribute('data-check-sign'));
  document.getElementById('check-signs')?.remove();
}

// Coordinates are CSS pixels. A pixel covers [x, x+1], so its centre is x+0.5.
export function offsets(boxes, before, after, scale = 1) {
  if (before.width !== after.width || before.height !== after.height) throw Error('The viewport changed between frames.');
  return boxes.map(box => {
    const { left, top, width, height } = box;
    let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
    for (let y = Math.round(top * scale); y < Math.round((top + height) * scale); y++) {
      for (let x = Math.round(left * scale); x < Math.round((left + width) * scale); x++) {
        const i = 4 * (y * before.width + x);
        if (Math.max(...[0,1,2].map(k => Math.abs(before.data[i+k] - after.data[i+k]))) < 8) continue;
        l = Math.min(l,x); r = Math.max(r,x); t = Math.min(t,y); b = Math.max(b,y);
      }
    }
    if (!Number.isFinite(l)) return { ...box, missing:true };
    return { ...box, dx:(l+r+1)/(2*scale)-left-width/2, dy:(t+b+1)/(2*scale)-top-height/2 };
  });
}

// Wait only for pictures that can paint in the viewport. A lazy image in a
// clipped scroll area may never start, even with its box inside the window.
export async function picturesReady() {
  const candidates = new Map();
  for (const el of document.querySelectorAll('*')) {
    const background = getComputedStyle(el).backgroundImage;
    if (!(el instanceof HTMLImageElement) && !background.includes('url(')) continue;
    if (el.checkVisibility({ visibilityProperty: true, opacityProperty: true })) candidates.set(el, background);
  }
  if (!candidates.size) return;
  const visible = await new Promise(resolve => {
    const observer = new IntersectionObserver(entries => {
      observer.disconnect();
      resolve(entries.filter(e => e.intersectionRatio > 0 && e.boundingClientRect.width && e.boundingClientRect.height));
    });
    for (const el of candidates.keys()) observer.observe(el);
  });
  const pending = new Set();
  const backgrounds = new Set();
  async function ready(img) {
    pending.add(img);
    if (!img.complete) await new Promise(resolve => {
      function done() {
        img.removeEventListener('load', done);
        img.removeEventListener('error', done);
        resolve();
      }
      img.addEventListener('load', done);
      img.addEventListener('error', done);
    });
    await img.decode().catch(() => {});
    pending.delete(img);
  }
  const waits = [];
  for (const { target } of visible) {
    if (target instanceof HTMLImageElement) waits.push(ready(target));
    for (const [, url] of candidates.get(target).matchAll(/url\("([^"]+)"\)/g)) backgrounds.add(url);
  }
  for (const url of backgrounds) {
    const img = new Image();
    img.src = url;
    waits.push(ready(img));
  }
  let timer;
  try {
    await Promise.race([Promise.all(waits), new Promise((_, reject) => {
      timer = setTimeout(() => {
        const names = [...pending].map(img => img.currentSrc || img.src || img.outerHTML);
        reject(Error('Pictures still pending after 5 s: ' + names.join(', ')));
      }, 5000);
    })]);
  } finally {
    clearTimeout(timer);
  }
}

// Outside the buttons a clock or a playing canvas may change freely.
export function changed(box, before, again) {
  const { left, top, width, height } = box;
  for (let y = Math.round(top); y < Math.round(top + height); y++) {
    const start = 4 * (y * before.width + Math.round(left));
    const end = 4 * (y * before.width + Math.round(left + width));
    for (let i = start; i < end; i++) if (before.data[i] !== again.data[i]) return true;
  }
  return false;
}
