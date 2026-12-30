// The page's side of a tour as moon glass 0.444.0 wrote it, kept as text: a prototype keeps the moon glass it was made
// with, so a host's newer side is written into a page that has this one too, and may answer in the same word
// (moonglass-427). Never brought up to date.

function bridgeTour(word) {
  const doc = document;
  const view = window;
  const parent = view.parent;
  const plain = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
  const elementOf = (target) => {
    if (typeof target !== 'string') return null;
    try {
      return doc.querySelector(target);
    } catch {
      return null;
    }
  };
  const boxOf = (target) => {
    if (plain(target) && typeof target.x === 'number' && typeof target.y === 'number' && typeof target.width === 'number' && typeof target.height === 'number') return { x: target.x, y: target.y, width: target.width, height: target.height };
    const element = elementOf(target);
    if (!element) return null;
    const first = element.getBoundingClientRect();
    if (first.bottom < 0 || first.top > view.innerHeight || first.right < 0 || first.left > view.innerWidth) element.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const r = element.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) return null;
    return { x: r.left, y: r.top, width: r.width, height: r.height };
  };
  const heard = (event) => {
    const asked = event.data;
    if (event.source !== parent || !plain(asked) || asked[word] !== 'tour' || 'box' in asked || 'done' in asked || 'problem' in asked || 'ready' in asked) return;
    const answer = (said) => parent.postMessage({ [word]: 'tour', ...said }, '*');
    if (typeof asked.ask !== 'number') return answer({ ready: true });
    if ('find' in asked) return answer({ ask: asked.ask, box: boxOf(asked.find) });
    if (plain(asked.act)) answer({ ask: asked.ask, done: true });
  };
  view.addEventListener('message', heard);
  return () => view.removeEventListener('message', heard);
}

/** That side as the script a page of its day carries, in `word`. */
export const olderSide = (word) => `<script>(${bridgeTour.toString()})(${JSON.stringify(word)});</script>`;
