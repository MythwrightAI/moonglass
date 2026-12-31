// The messaging template (moonglass-430, decision 0232): one box in the middle of an empty page, and from the first words on a
// messaging app: a conversation with one main agent, the channels and boards where the others work, and what is made in them
// opened beside. Its data is info.ts, its screens screens.tsx, the rules the core's (`core/messaging.ts`). Everything in it
// comes from a `MessagingSource`: the app's by code (code.ts), else the sample played from the options (sample.ts). It fills
// the frame, with no bar: every command has a key and is in the palette, and the space's menu holds the few a person looks for.

import type { Params } from '../../core/address.ts';
import type { MoonGlass } from '../../core/app.ts';
import { typesText } from '../../core/keyboard.ts';
import type { MenuItem } from '../../core/menu.ts';
import { keyOfWhere, MESSAGING_PATHS, messagingRound, nextUnread, openedOf } from '../../core/messaging.ts';
import { appearanceCommand, hearAddress } from '../../preact/index.ts';
import type { Kit, Parts, Template } from '../kit.tsx';
import { messagingCodeOf } from './code.ts';
import { MESSAGES_VIEW, MessagingDesk } from './desk.ts';
import type { MessagingOptions } from './info.ts';
import { messagingInfo } from './info.ts';
import { messagingKinds } from './kinds.tsx';
import { SPACE_MENU } from './list.tsx';
import { WHERE_MENU } from './middle.tsx';
import { sampleMessaging } from './sample.ts';
import { MESSAGING_FOUND, MessagingScreens } from './screens.tsx';
import { messagingSections } from './sections.tsx';
import { Sky } from './sky.tsx';

const FIELD = '.mg-composer-field';
const ROOM = '.msg-room:not([hidden])';
const LINE = '.msg-list:not([hidden]) .mg-outline-tree [tabindex="0"]';

/** Whether this page may write its address: one in a frame of no origin may not, and then goes on without it. */
function hasAddress(): boolean {
  try {
    history.replaceState(history.state, '', location.href);
    return true;
  } catch {
    return false;
  }
}

/** The page goes under a phone's notch and home bar, its parts keeping clear of them (`env(safe-area-inset-…)`); as it was, once undone. */
function coverScreen(): () => void {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
  const was = meta?.content ?? '';
  if (!meta || was.includes('viewport-fit')) return () => {};
  meta.content = `${was}, viewport-fit=cover`;
  return () => void (meta.content = was);
}

/** A phone's keyboard lies over the page: the app is then as tall as what is left, so that its box stands over the keys. */
function hearKeyboard(): () => void {
  const seen = window.visualViewport;
  if (!seen) return () => {};
  const { style } = document.documentElement;
  let asked = 0;
  const fit = () => {
    asked = 0;
    const over = innerHeight - seen.height * seen.scale > 60;
    if (over) style.setProperty('--msg-tall', `${Math.round(seen.height)}px`);
    else style.removeProperty('--msg-tall');
    if (over && scrollY) scrollTo(0, 0);
  };
  const ask = () => void (asked ||= requestAnimationFrame(fit));
  seen.addEventListener('resize', ask);
  seen.addEventListener('scroll', ask);
  return () => {
    cancelAnimationFrame(asked);
    seen.removeEventListener('resize', ask);
    seen.removeEventListener('scroll', ask);
    style.removeProperty('--msg-tall');
  };
}

function parts(app: MoonGlass, options: MessagingOptions, kit: Kit): Parts {
  const handed = messagingCodeOf(kit.code);
  for (const one of handed.problems) console.warn(`messaging: ${one}`);
  if (handed.problems.length) requestAnimationFrame(() => kit.say(handed.problems.join(' ')));
  const sample = handed.source ? null : sampleMessaging(options);
  const source = handed.source ?? sample!;
  const desk = new MessagingDesk(app, source, kit.say);
  const kinds = messagingKinds(desk, handed.things);
  const set = Date.parse(options.now.replace(' ', 'T'));
  let picker: (() => void) | null = null;

  const sky = options.backdrop === 'space';
  const unstars = sky ? desk.keepStars(kit.kept) : undefined;
  for (const section of messagingSections(app, options.sections, handed.sections, sample !== null, sky ? desk : undefined)) app.dialogs.addSection('settings', section);
  app.views.add({
    id: MESSAGES_VIEW,
    title: messagingInfo.panels[0]!.title,
    home: 'main',
    body: {
      kind: 'custom',
      component: () => (
        <>
          {sky && <Sky desk={desk} />}
          <MessagingScreens desk={desk} options={options} kinds={kinds} onPicker={(open) => (picker = open)} now={Number.isNaN(set) ? undefined : set} />
        </>
      ),
    },
  });

  // Where the reader is, is an address: Back closes what was opened, on a phone too. Every start is at home but where the
  // address names something else.
  app.places.mode = 'in-place';
  const titles: Record<keyof typeof MESSAGING_PATHS, (params: Params) => string> = {
    home: () => source.main().name,
    list: () => source.space().name,
    homeOpened: () => source.main().name,
    room: ({ room }) => desk.nameOf({ at: 'room', room: room! }),
    roomOpened: ({ room }) => desk.nameOf({ at: 'room', room: room! }),
    board: ({ board }) => desk.nameOf({ at: 'board', board: board! }),
    boardOpened: ({ board }) => desk.nameOf({ at: 'board', board: board! }),
    settings: () => 'Settings',
    section: () => 'Settings',
  };
  for (const id of Object.keys(titles) as (keyof typeof titles)[]) app.places.routes.add({ id: `messaging.${id}`, path: MESSAGING_PATHS[id], title: (place) => titles[id](place.params), view: MESSAGES_VIEW });
  const unhear = hasAddress() ? hearAddress(app, { mode: 'in-place' }) : () => {};

  const find = (selector: string) => [...document.querySelectorAll<HTMLElement>(`[data-messaging] ${selector}`)].find((one) => one.getClientRects().length > 0) ?? null;
  const give = (element: HTMLElement | null) => (element ? (element.focus(), true) : false);
  const later = (selector: string) => requestAnimationFrame(() => requestAnimationFrame(() => give(find(selector))));
  const underWay = () => !desk.nobody && (source.home().messages().length > 0 || desk.where.at !== 'home');
  const list = () => {
    if (give(find(LINE))) return;
    // Two side by side, what is opened gives the list its room back.
    if (desk.phone || !desk.opened || !desk.close()) desk.go({ at: 'list' });
    later(LINE);
  };
  const box = () => {
    if (give(find(`${ROOM} ${FIELD}`))) return;
    desk.go(desk.where.at === 'board' ? { at: 'home' } : desk.where);
    later(`${ROOM} ${FIELD}`);
  };
  const step = (by: 1 | -1) => () => desk.step(by);
  // F6 goes round what is in sight: the list, the conversation's box, what is opened.
  const around = (by: 1 | -1) => () => {
    const all = [...document.querySelectorAll<HTMLElement>('[data-messaging-part]')].filter((one) => one.getClientRects().length > 0 && !one.inert);
    if (!all.length) return false;
    const at = all.findIndex((one) => one.contains(document.activeElement));
    const part = all[(at < 0 && by < 0 ? 0 : at) + by] ?? all[by > 0 ? 0 : all.length - 1]!;
    return give(part.querySelector<HTMLElement>(`${FIELD}, .mg-outline-tree [tabindex="0"], .mg-board [tabindex="0"], .msg-opened-body, [role="tab"][aria-selected="true"]`) ?? part.querySelector<HTMLElement>('.msg-board') ?? part.querySelector<HTMLElement>('button'));
  };
  const others = () => source.work().some((one) => one.agent !== source.main().id && one.steps.length > 0);
  const dated = () => Boolean(source.day) && underWay() && desk.where.at !== 'board';
  const putAway = () => Boolean(source.archive) && underWay() && desk.where.at !== 'home';
  const commands: [id: string, name: string, keys: string, run: () => boolean | void, shown?: () => boolean][] = [
    ['messaging.write', 'Write a message', 'alt+m', box],
    ['messaging.home', 'Go home', 'alt+h', () => desk.go({ at: 'home' }), underWay],
    ['messaging.list', 'Go to the list of conversations', 'alt+l', list, underWay],
    ['messaging.messages', 'Go to the messages', 'alt+shift+m', () => give([...document.querySelectorAll<HTMLElement>(`${ROOM} .mg-message`)].at(-1) ?? null), underWay],
    ['messaging.unread', 'Next conversation with something unread', 'alt+u', () => {
      const next = nextUnread({ main: source.main(), rooms: source.rooms(), boards: desk.boards() }, desk.where);
      if (next) desk.go(next);
      else kit.say('You have read everything.');
    }, underWay],
    ['messaging.next', 'Next conversation', 'alt+shift+down', step(1), underWay],
    ['messaging.previous', 'Conversation before', 'alt+shift+up', step(-1), underWay],
    ['messaging.work', 'Show who is at work', 'alt+j', () => (desk.opened?.kind === 'work' ? void desk.close() : desk.open({ kind: 'work', id: 'all' })), () => underWay() && others()],
    ['messaging.day', 'Go to a day', 'alt+d', () => {
      if (!find(`${ROOM} .msg-head`)) desk.go(desk.where);
      desk.askDay(true);
    }, dated],
    ['messaging.space', 'Open the menu of the space', 'alt+s', () => {
      if (!find('.mg-switcher')) list();
      requestAnimationFrame(() => requestAnimationFrame(() => find('.mg-switcher')?.click()));
    }, underWay],
    ['messaging.settings', 'Settings', 'alt+shift+s', () => desk.goSettings(), () => !desk.nobody],
    ['messaging.agent', 'Choose who answers', 'alt+a', () => (picker ? picker() : false), () => !underWay() && (source.mains?.().length ?? 0) > 1],
  ];
  for (const [id, name, keys, run, shown] of commands) {
    app.commands.add({ id, name, run, ...(shown ? { shown } : {}) });
    kit.bind({ [keys]: id });
  }
  app.commands.add({ id: 'messaging.archive', name: 'Put this in the archive, or take it out', paletteOnly: true, shown: putAway, run: () => void desk.archive(desk.where, !desk.archived(desk.where)) });
  if (source.find)
    app.searches.add({
      id: 'messaging',
      name: 'Messages, boards and documents',
      filters: [{ key: 'kind', name: 'Kind', values: MESSAGING_FOUND.map((one) => one.value) }],
      find: async (asked) => {
        const kind = asked.filters.find((one) => one.key === 'kind')?.value;
        const found = await source.find!(asked);
        return found.filter((one) => !kind || one.kind === kind).map(({ to, ...one }) => ({ ...one, open: () => void desk.follow(`#${to}`) }));
      },
    });
  const closes = () => desk.place.at === 'settings' || openedOf(desk.place) !== undefined;
  app.commands.add({ id: 'messaging.close', name: 'Close what is open', shown: closes, run: () => desk.close() });
  // Esc closes what is opened from anywhere in the page but a box with words in it, which it lets go first.
  app.contexts.add({ id: 'messaging-opened', name: 'With something open beside the conversation', depth: 2, applies: (at) => closes() && !typesText(at) && !at?.closest('[role="dialog"], [role="menu"], .mg-palette') });
  kit.bind({ escape: 'messaging.close' }, 'messaging-opened');
  app.commands.add({ id: 'messaging.part.next', name: 'Go to the next part of the page', run: around(1) });
  app.commands.add({ id: 'messaging.part.previous', name: 'Go to the part before', run: around(-1) });
  kit.bind({ f6: 'messaging.part.next', 'shift+f6': 'messaging.part.previous' }, 'anywhere', { takes: true });

  app.menus.add({
    id: SPACE_MENU,
    title: 'The space',
    items: () => {
      const looks = (['dark', 'light', 'system'] as const).map((one): MenuItem => ({ id: one, command: appearanceCommand(one), checked: app.commands.get(appearanceCommand(one))?.checked?.() }));
      const here = source.space();
      const others = (source.spaces?.() ?? []).filter((one) => one.id !== here.id);
      return [
        { id: 'settings', command: 'messaging.settings' },
        { kind: 'separator' },
        ...looks,
        { kind: 'separator' },
        { id: 'commands', command: 'palette.open' },
        { id: 'keys', command: 'help.shortcuts' },
        ...(others.length ? [{ kind: 'separator' } as MenuItem, { kind: 'heading', label: 'Other spaces' } as MenuItem] : []),
        ...others.map((one): MenuItem => ({ id: `space-${one.id}`, label: one.name, run: () => (source.chooseSpace ? source.chooseSpace(one.id) : kit.say(`${one.name} is a sample: there is nothing in it.`)) })),
      ];
    },
  });
  app.menus.add({
    id: WHERE_MENU,
    title: 'This conversation',
    items: () => [
      ...(dated() ? [{ id: 'day', command: 'messaging.day' } as MenuItem] : []),
      ...(putAway() ? [{ id: 'archive', command: 'messaging.archive', label: desk.archived(desk.where) ? 'Take out of the archive' : 'Put in the archive' } as MenuItem] : []),
      {
        id: 'link',
        label: 'Copy the link to this',
        run: () => void desk.copyLink(desk.where).then((said) => typeof said === 'string' && kit.say(said)),
      },
    ],
  });

  // Home by its agent's name, each channel, board and person by theirs in the palette, as they are now.
  let named = new Map<string, { name: string; remove: () => void }>();
  const listed = (): { key: string; said: string; run: () => void }[] => {
    if (!underWay()) return [];
    const round = messagingRound({ rooms: source.rooms(), boards: desk.boards() });
    // Whoever has no conversation of their own is opened at the right.
    const alone = source.people().filter((one) => one.id !== source.me() && one.id !== source.main().id && !source.rooms().some((room) => room.person === one.id));
    return [
      ...round.map((where) => ({ key: keyOfWhere(where), said: `Go to ${desk.nameOf(where)}`, run: () => desk.go(where) })),
      ...alone.map((one) => ({ key: `person:${one.id}`, said: `About ${one.name}`, run: () => desk.open({ kind: 'person', id: one.id }) })),
    ];
  };
  const name = () => {
    const next = new Map<string, { name: string; remove: () => void }>();
    for (const { key, said, run } of listed()) {
      const had = named.get(key);
      if (had?.name === said) next.set(key, had);
      else {
        had?.remove();
        next.set(key, { name: said, remove: app.commands.add({ id: `messaging.go.${key}`, name: said, paletteOnly: true, run }) });
      }
    }
    for (const [key, one] of named) if (!next.has(key)) one.remove();
    named = next;
  };
  let nobody = desk.nobody;
  let space = source.space().id;
  if (nobody) desk.empty();
  const hear = () => {
    // Nobody is signed in any more: all that a reader had in hand goes at once. Another space begins at its home.
    if (desk.nobody && !nobody) desk.empty();
    else if (source.space().id !== space) desk.begin();
    nobody = desk.nobody;
    space = source.space().id;
    name();
  };
  hear();
  const unlisten = source.listen(hear);
  const unkeyboard = hearKeyboard();
  const uncover = coverScreen();

  return {
    menus: [],
    dispose: () => {
      unhear();
      unlisten();
      unstars?.();
      unkeyboard();
      uncover();
      sample?.stop();
    },
  };
}

export const messaging: Template<MessagingOptions> = { ...messagingInfo, parts };
