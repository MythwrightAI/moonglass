// Empty space behind the messaging template (moonglass-433, decision 0233): one layer for the whole app, bright on the
// first screen and quiet behind what is read, veiled round each thing there is to read, going forward once as the reader's
// first words begin the conversation. Its ground is the page's in the look worn; with the setting Stars off there is none.

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { BackdropHandle } from '../../backdrop/index.ts';
import { rectsOf, space, watchClear } from '../../backdrop/index.ts';
import { messagingStage } from '../../core/messaging.ts';
import { msOf } from '../../core/presence.ts';
import { listShows } from '../../core/stands.ts';
import { Backdrop, useHeard } from '../../preact/index.ts';
import { MESSAGES_VIEW, type MessagingDesk } from './desk.ts';

const SEED = 11;
/** How quiet behind what is read: at 1 the stars are hardly found at a pixel ratio of 1. */
const QUIET = 0.8;
const ROOM = '.msg-room:not([hidden])';
/** What is read, one box each. What is opened stands on a ground of its own, and needs none. */
const READ = [
  `${ROOM} :is(.msg-head, .msg-question, .msg-foot > .mg-composer, .msg-closed, .msg-who, .mg-agent-line, .msg-over > *, .mg-messages-line, .msg-none > *, .msg-board[data-made="tasks"] .mg-board-column, .msg-board:not([data-made="tasks"]), .msg-opened-foot)`,
  '.msg-list',
  '.msg-settings > .msg-head',
  '.msg-settings .mg-settings-split',
].join(', ');

/** The elements to be kept clear now; of the messages, those in sight. */
function read(): Element[] {
  const app = document.querySelector('[data-messaging]');
  if (!app) return [];
  const seen = app.querySelector(`${ROOM} .mg-messages-list`)?.getBoundingClientRect();
  return [...app.querySelectorAll(READ)].filter((one) => {
    if (!seen || !one.classList.contains('mg-messages-line')) return true;
    const box = one.getBoundingClientRect();
    return box.bottom > seen.top && box.top < seen.bottom;
  });
}
const keepClear = () => rectsOf(read());

/** The page's own ground as the look worn says it (messaging.css puts it on the root while the sky is there). */
const groundNow = () => getComputedStyle(document.documentElement).backgroundColor;

export function Sky({ desk }: { desk: MessagingDesk }) {
  useHeard((heard) => desk.listen(heard), () => desk.stars);
  return desk.stars ? <Stars desk={desk} /> : null;
}

function Stars({ desk }: { desk: MessagingDesk }) {
  const { source, app } = desk;
  const [, again] = useState(0);
  const heard = () => again((n) => n + 1);
  useHeard((heard) => desk.listen(heard), () => desk.epoch);
  useHeard((heard) => source.listen(heard), () => source.space().id);
  useHeard((heard) => app.places.listen(heard), () => app.places.addressOf(MESSAGES_VIEW));
  const home = source.home();
  useLayoutEffect(() => home.listen?.(heard), [home]);

  const place = desk.place;
  const stage = messagingStage(listShows(home.messages().length, home.stands?.()).shows, place, desk.nobody);
  const quiet = stage === 'first' && place.at !== 'settings' ? 0 : QUIET;

  const layer = useRef<BackdropHandle | null>(null);
  const [ground, setGround] = useState<string | null>(null);
  const worn = useRef<string | null>(null);
  // The ground follows the look. The canvas has the old one until it is next drawn, so it is not seen until then: the
  // page's own, the new one, is under it.
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.msgSky = '';
    const wear = () => {
      const next = groundNow();
      if (next === worn.current) return;
      worn.current = next;
      const canvas = layer.current?.canvas;
      if (canvas) canvas.style.opacity = '0';
      setGround(next);
    };
    wear();
    const looks = new MutationObserver(wear);
    looks.observe(root, { attributes: true, attributeFilter: ['data-theme', 'data-light', 'data-own-colours', 'style', 'class'] });
    const system = matchMedia('(prefers-color-scheme: light)');
    system.addEventListener('change', wear);
    return () => {
      looks.disconnect();
      system.removeEventListener('change', wear);
      delete root.dataset.msgSky;
    };
  }, []);

  const scene = useMemo(() => (ground === null ? null : space({ ground, quiet, keepClear, seed: SEED })), [ground, quiet]);

  // Seen again once drawn on the new ground (the layer took the scene just before this).
  useEffect(() => {
    const at = layer.current;
    if (!at || at.canvas.style.opacity !== '0') return;
    const from = at.stats().drawn;
    let timer = 0;
    const wait = () => {
      clearTimeout(timer);
      const { drawn, state } = at.stats();
      if (drawn > from) {
        woken.disconnect();
        at.canvas.style.opacity = '';
      } else if (state === 'running' || state === 'opening') timer = window.setTimeout(wait, 16);
    };
    // Off, resting or in a hidden tab it draws nothing: heard of as it goes on, which it says on its canvas.
    const woken = new MutationObserver(wait);
    woken.observe(at.canvas, { attributes: true, attributeFilter: ['data-state'] });
    wait();
    return () => {
      woken.disconnect();
      clearTimeout(timer);
    };
  }, [ground]);

  // What is read may come, go or move: told once a frame at most, and only where something changed. Heard of from when the
  // layer is there, which is after this has first been drawn with a ground (moonglass-435).
  const [laid, setLaid] = useState(false);
  useEffect(() => {
    const page = document.querySelector('.tpl') ?? document.body;
    if (!layer.current) return;
    const watch = watchClear(layer.current, read);
    let asked = 0;
    const changed = () => void (asked ||= requestAnimationFrame(() => ((asked = 0), watch.refresh())));
    const seen = new MutationObserver(changed);
    seen.observe(page, { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden', 'style', 'data-messaging', 'data-presence'] });
    page.addEventListener('animationend', changed, true);
    changed();
    return () => {
      cancelAnimationFrame(asked);
      seen.disconnect();
      page.removeEventListener('animationend', changed, true);
      watch.stop();
    };
  }, [laid]);

  // Once, as the reader's own first words make the first screen the conversation.
  const wasFirst = useRef(stage === 'first');
  const following = useRef(0);
  useLayoutEffect(() => {
    if (stage === 'first') wasFirst.current = true;
    if (stage !== 'app') return;
    const begins = wasFirst.current && desk.sending;
    wasFirst.current = false;
    desk.sending = false;
    if (!begins) return;
    layer.current?.rush();
    // The box glides to the foot and the list comes in: their places are read again each frame until they are there.
    const until = performance.now() + (msOf(getComputedStyle(document.documentElement).getPropertyValue('--mg-motion-slow')) ?? 0) + 50;
    const follow = () => {
      layer.current?.clearChanged();
      if (performance.now() < until) following.current = requestAnimationFrame(follow);
    };
    following.current = requestAnimationFrame(follow);
  }, [stage]);
  useEffect(() => () => cancelAnimationFrame(following.current), []);

  if (!scene) return null;
  return (
    <Backdrop
      scene={scene}
      frames={app.frames}
      inspect={false}
      handle={(one) => {
        layer.current = one;
        // For a check: the layer, from its canvas.
        if (one) Object.assign(one.canvas, { backdrop: one });
        setLaid(one !== null);
      }}
    />
  );
}
