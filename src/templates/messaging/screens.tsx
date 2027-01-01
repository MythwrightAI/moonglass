// The messaging template drawn (moonglass-430, decision 0232): one box on an empty page while nothing has been said, and from
// the first words on the list, a conversation or a board, and what is opened: side by side where there is room, a screen each
// where there is not. What is in sight and what a way back does are the core's (`core/messaging.ts`).

import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { focusLater } from '../../core/keyboard.ts';
import type { MessagingOpened } from '../../core/messaging.ts';
import { keyOfWhere, MESSAGING_PATHS, messagingScreens, messagingStage, whereOf } from '../../core/messaging.ts';
import type { MessagingWhere } from '../../core/messagingsource.ts';
import { msOf } from '../../core/presence.ts';
import { listShows } from '../../core/stands.ts';
import { IconButton, ListStanding, motionNow, Presence, SearchEverything, SettingsPage, useHeard } from '../../preact/index.ts';
import type { MessagingDesk } from './desk.ts';
import { MESSAGES_VIEW, openedKey } from './desk.ts';
import type { MessagingOptions } from './info.ts';
import type { Kinds } from './kinds.tsx';
import { byFinger, List } from './list.tsx';
import { BoardWhole, Conversation } from './middle.tsx';
import { Opened } from './opened.tsx';
import { bringBack, openerNow } from './opener.ts';

export interface ScreensProps {
  desk: MessagingDesk;
  options: MessagingOptions;
  kinds: Kinds;
  /** Given the way to open the agents' picker on the first screen, for its keys. */
  onPicker: (open: (() => void) | null) => void;
  /** The time the days' lines are said by, where the sample is played at a set one. */
  now?: number;
}

/** The kinds the search of everything is narrowed to. */
export const MESSAGING_FOUND = [
  { value: 'message', name: 'Messages' },
  { value: 'channel', name: 'Channels' },
  { value: 'board', name: 'Boards' },
  { value: 'card', name: 'Cards' },
  { value: 'document', name: 'Documents' },
  { value: 'person', name: 'People' },
] as const;

const FIELD = '.mg-composer-field';
/** How many conversations stay in the page once left, beside home. */
const KEPT = 8;

/** The conversations and boards opened so far, in the order they first were, the one longest left let go of past `KEPT`. */
function useVisited(where: MessagingWhere, shown: boolean): MessagingWhere[] {
  const list = useRef<{ where: MessagingWhere; seen: number }[]>([]);
  const turn = useRef(0);
  const key = keyOfWhere(where);
  if (shown) {
    turn.current += 1;
    const had = list.current.find((one) => keyOfWhere(one.where) === key);
    if (had) had.seen = turn.current;
    else {
      list.current.push({ where, seen: turn.current });
      const others = list.current.filter((one) => one.where.at !== 'home');
      if (others.length > KEPT + 1) {
        const oldest = others.reduce((a, b) => (b.seen < a.seen ? b : a));
        list.current = list.current.filter((one) => one !== oldest);
      }
    }
  }
  return list.current.map((one) => one.where);
}

export function MessagingScreens(props: ScreensProps) {
  const { desk } = props;
  useHeard((heard) => desk.source.listen(heard), () => desk.source.rooms());
  useHeard((heard) => desk.listen(heard), () => desk.epoch);
  useHeard((heard) => desk.app.places.listen(heard), () => desk.app.places.addressOf(MESSAGES_VIEW));
  // Begun again whole for another space, and once nobody is signed in any more: nothing of before stays, or leaves in its own time.
  return <Screens key={`${desk.epoch}/${desk.source.space().id}`} {...props} />;
}

function Screens({ desk, options, kinds, onPicker, now }: ScreensProps) {
  const { source, app } = desk;
  useHeard((heard) => source.home().listen?.(heard) ?? (() => {}), () => source.home().messages());
  const [, again] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const homeBox = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const measure = () => {
      const width = root.current?.clientWidth ?? 0;
      if (width === 0 || width === desk.width) return;
      desk.width = width;
      again((n) => n + 1);
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(root.current!);
    return () => watch.disconnect();
  }, []);

  const place = desk.place;
  const home = listShows(source.home().messages().length, source.home().stands?.());
  const stage = messagingStage(home.shows, place, desk.nobody);
  const first = stage === 'first';
  const sight = messagingScreens(desk.width, place, stage);
  const where: MessagingWhere = first ? { at: 'home' } : desk.where;
  const visited = useVisited(where, stage !== 'reading' && sight.middle);
  const opened = stage === 'app' ? desk.opened : undefined;
  const openKey = opened ? openedKey(where, opened) : null;
  // Drawn as it was while it leaves.
  const lastOpened = useRef<{ key: string; where: MessagingWhere; opened: MessagingOpened } | null>(null);
  if (opened) lastOpened.current = { key: openKey!, where, opened };

  // From the middle to the foot: where the box stood on the first screen is kept, and it glides from there.
  const stood = useRef<DOMRect | null>(null);
  const wasFirst = useRef(first);
  useLayoutEffect(() => {
    const at = homeBox.current?.querySelector('.mg-composer');
    if (first) {
      stood.current = at?.getBoundingClientRect() ?? null;
      wasFirst.current = true;
      return;
    }
    if (!wasFirst.current) return;
    wasFirst.current = false;
    const from = stood.current;
    const { tier, calm } = motionNow();
    if (!from || !at || calm || tier === 'flat') return;
    const to = at.getBoundingClientRect();
    if (!to.width) return;
    const said = getComputedStyle(document.documentElement);
    const duration = msOf(said.getPropertyValue('--mg-motion-slow')) ?? 0;
    homeBox.current!.animate([{ transform: `translate(${from.left - to.left}px, ${from.top - to.top}px)` }, { transform: 'none' }], { duration, easing: said.getPropertyValue('--mg-motion-slow-ease').trim() || 'ease' });
  });
  const begun = stage === 'app' && stood.current !== null;

  // What is being read, told as it comes into sight.
  const reading = stage === 'app' && sight.middle ? keyOfWhere(where) : null;
  useEffect(() => {
    source.read?.(reading === null ? null : where);
  }, [reading]);

  // The keyboard goes to what is opened, and back to what opened it; to the box where nothing here did, as by an address.
  const inSight = (selector: string) => root.current?.querySelector<HTMLElement>(`.msg-room:not([hidden]) ${selector}`);
  const wasOpened = useRef<string | null>(null);
  // Closed to the conversation it stood beside, and not left for the settings, the list or another conversation.
  const beside = stage === 'app' && !opened && whereOf(place) !== null;
  const closed = beside && wasOpened.current?.startsWith(openedKey(where)) ? wasOpened.current : null;
  useLayoutEffect(() => {
    if (stage !== 'app' || openKey === wasOpened.current) return;
    if (openKey === null) {
      const from = closed === null ? undefined : desk.openerOf(closed);
      // A board has no box: there it is the board's body.
      focusLater(() => (from && openerNow(from, inSight(''), byFinger())) ?? (byFinger() ? null : (inSight(FIELD) ?? inSight('.msg-board'))), {
        still: true,
        // A card found anew on a board may stand out of sight there.
        then: (given) => from && !byFinger() && bringBack(from, given),
      });
    } else {
      const at = '[data-messaging-opened]:not([data-presence="leaving"])';
      focusLater(() => root.current?.querySelector<HTMLElement>(opened!.kind === 'thread' && !byFinger() ? `${at} ${FIELD}` : `${at} :is(.msg-opened-body, .mg-messages-list)`), { still: true, opened: true });
    }
  }, [openKey]);

  // The settings have it on their section, whose list the arrows go along.
  const inSettings = place.at === 'settings';
  useLayoutEffect(() => {
    if (inSettings && !byFinger()) focusLater(() => root.current?.querySelector<HTMLElement>('.msg-settings [role="tab"][aria-selected="true"]'), { still: true });
  }, [inSettings]);

  // The first screen has nothing but its box; and the keyboard is in a conversation's as it is opened, or on a board's body,
  // but not a phone's own. One in sight again since what lay over it is closed was not come to: there the keyboard goes back,
  // as above. A message gone to takes the keyboard itself; a card on a board only where the board gives it, so a board is
  // given it still, unless something in it has it already. Chosen in the list it stays on the list's line, but where the
  // list goes out of sight with it, one screen at a time.
  useLayoutEffect(() => {
    const came = reading && !closed && (!desk.mark || where.at === 'board') && !opened && !byFinger() && !(sight.list && root.current?.querySelector('.msg-list')?.contains(document.activeElement));
    if (!first && !came) return;
    const board = () => {
      const body = inSight('.msg-board');
      return body?.contains(document.activeElement) ? null : body;
    };
    focusLater(() => inSight(FIELD) ?? board(), { still: true });
  }, [reading, first]);

  useLayoutEffect(() => {
    wasOpened.current = openKey;
    if (beside) desk.allClosed(where);
  });

  // Esc in a box with nothing in it closes what is opened; with words in it, it lets the box go first, as ever.
  const onEscape = (event: KeyboardEvent) => {
    const field = event.target;
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    // A comment held open under a document's words goes first, and what is opened with the next.
    const held = (field as HTMLElement).closest('[data-messaging-opened]')?.querySelector<HTMLElement>('.mg-commented-line:is([aria-pressed="true"], [aria-expanded="true"])');
    if (held && !(field instanceof HTMLTextAreaElement && field.value !== '')) {
      event.preventDefault();
      event.stopPropagation();
      held.click();
      held.focus();
      return;
    }
    if (!(field instanceof HTMLTextAreaElement) || !field.matches(FIELD) || field.value !== '' || !opened) return;
    event.preventDefault();
    event.stopPropagation();
    desk.close();
  };

  // The message tapped itself, and not a link, a card or an answer in it: under a finger it alone shows what may be done with
  // it. One gone to by a link has the keyboard and was not tapped.
  const onTap = (event: MouseEvent) => {
    const at = event.target as HTMLElement;
    const line = at.closest<HTMLElement>('.mg-message');
    if (!line || at.closest('a, button')) return;
    for (const one of root.current!.querySelectorAll('.mg-message[data-tapped]')) one.removeAttribute('data-tapped');
    line.dataset.tapped = '';
  };

  const settings = inSettings;
  const section = place.at === 'settings' ? place.section : undefined;
  return (
    <div class="msg" ref={root} data-messaging={stage} data-fits={sight.fits} data-begun={begun ? '' : undefined} onKeyDownCapture={onEscape} onClickCapture={onTap}>
      {stage === 'app' && <List key="list" desk={desk} hidden={!sight.list} label={options.label ?? ''} />}
      {stage === 'reading' && !settings && (
        <main key="reading" class="msg-room">
          <div class="msg-none">
            <ListStanding label={source.main().name} shows={home} again={source.home().again && (() => source.home().again!())} />
          </div>
        </main>
      )}
      {visited.map((one) => {
        const key = keyOfWhere(one);
        const shown = sight.middle && stage !== 'reading' && key === keyOfWhere(where);
        return one.at === 'board' ? (
          <BoardWhole key={key} desk={desk} where={one} kinds={kinds} shown={shown} />
        ) : (
          <Conversation key={key} desk={desk} options={options} kinds={kinds} where={one} shown={shown} first={first && one.at === 'home'} now={now} box={one.at === 'home' ? homeBox : undefined} onPicker={onPicker} />
        );
      })}
      <Presence key="opened" show={Boolean(opened) && sight.opened} kind="drawer" edge="right">
        {lastOpened.current && <Opened key={lastOpened.current.key} desk={desk} where={lastOpened.current.where} opened={lastOpened.current.opened} kinds={kinds} now={now} />}
      </Presence>
      {source.find && !desk.nobody && <SearchEverything key="search" app={app} kinds={MESSAGING_FOUND} count />}
      {settings && (
        <section
          key="settings"
          class="msg-settings"
          data-messaging-part="settings"
          data-section={section ? '' : undefined}
          aria-label="Settings"
          onClickCapture={(event) => {
            // On a phone the sections are a screen, and each of them another: the first has an address of its own there.
            const line = (event.target as HTMLElement).closest<HTMLElement>('[role="tab"][data-section]');
            if (!line || sight.fits !== 'one' || event.ctrlKey || event.metaKey) return;
            event.preventDefault();
            event.stopPropagation();
            desk.go({ at: 'settings', section: line.dataset.section! });
          }}
        >
          <header class="msg-head" data-drag-region="">
            <IconButton class="msg-back" label={section ? 'Back to the settings' : 'Back'} icon="chevron-left" onPress={() => (section ? desk.back() : void desk.close())} />
            <h1 class="msg-title">Settings</h1>
            <IconButton class="msg-shut" label="Close the settings" icon="cross" keys="Esc" onPress={() => void desk.close()} />
          </header>
          <SettingsPage app={app} dialog="settings" path={MESSAGING_PATHS.settings} view={MESSAGES_VIEW} look="page" title="Settings" />
        </section>
      )}
    </div>
  );
}
