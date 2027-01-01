// The list at the left of the messaging template (moonglass-430): the space's name with its menu, home first and apart, the
// channels and boards in one group that folds, and the direct messages under it where there are any. Counts are quiet; the one
// mark in the accent says that something waits on the reader, and home's line then goes to it.

import { useMemo, useState } from 'preact/hooks';
import { focusLater } from '../../core/keyboard.ts';
import { hereSaid, keyOfWhere, MESSAGING_GROUPS, messagingLines, messagingRound } from '../../core/messaging.ts';
import type { MessagingWhere } from '../../core/messagingsource.ts';
import type { OutlineNode, OutlineSource } from '../../core/outline.ts';
import { Glyph, IconButton, Outline, WorkspaceSwitcher } from '../../preact/index.ts';
import type { MessagingDesk } from './desk.ts';
import { personOf } from './kinds.tsx';

export const SPACE_MENU = 'messaging.space';

/** A finger opens a phone's keyboard with every box given the keyboard: there, what is opened has it itself. */
export const byFinger = (): boolean => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

export function List({ desk, hidden, label }: { desk: MessagingDesk; hidden: boolean; label: string }) {
  const { source } = desk;
  const [expanded, setExpanded] = useState<string[]>([MESSAGING_GROUPS.record, MESSAGING_GROUPS.direct]);
  // The keyboard comes into the list on what is being read, however one came to it.
  const current = keyOfWhere(desk.where);
  const [cursor, setCursor] = useState<{ at: string; line: string | null }>({ at: current, line: null });
  const lines = useMemo<OutlineSource>(
    () => ({
      nodes: () => messagingLines({ main: source.main(), rooms: source.rooms(), boards: desk.boards(), people: source.people(), waiting: source.waiting() }),
      listen: (heard) => source.listen(heard),
      stands: () => source.stands?.(),
      again: source.again && (() => source.again!()),
    }),
    [source],
  );
  const whereOfLine = (id: string): MessagingWhere | undefined => messagingRound({ rooms: source.rooms(), boards: desk.boards() }).find((one) => keyOfWhere(one) === id);
  const icon = (node: OutlineNode) => {
    const where = whereOfLine(node.id);
    if (!where) return null;
    if (where.at === 'home') return <Glyph name="home" />;
    if (where.at === 'board') return <Glyph name="board" />;
    const room = desk.room(where);
    if (room?.kind !== 'direct') return <span class="msg-sign">#</span>;
    const here = personOf(desk, room.person)?.here;
    return here ? <span class="msg-dot" data-here={here} title={hereSaid(here)} /> : null;
  };
  // Not known (null) is not none, but there is nothing to mark or go to either: home's line has its quiet "?".
  const waits = () => source.waiting()?.length ?? 0;
  const goWaiting = () => desk.go({ at: 'home', mark: source.waiting()![0]!.message });
  const end = (node: OutlineNode) => {
    const count = node.id === 'home' ? waits() : 0;
    return count ? (
      <button type="button" class="msg-waits" tabIndex={-1} aria-label={`Go to what waits on you: ${count}`} onClick={goWaiting}>
        {count}
      </button>
    ) : null;
  };
  const open = (node: OutlineNode) => {
    const where = whereOfLine(node.id);
    if (!where) return;
    if (where.at === 'home' && waits()) return goWaiting();
    desk.go(where);
    if (desk.phone && !byFinger()) focusLater(() => document.querySelector<HTMLElement>('.msg-room:not([hidden]) .mg-composer-field'));
  };
  const space = source.space();
  return (
    <nav class="msg-list" aria-label={space.name} hidden={hidden} data-messaging-part="list">
      <div class="msg-list-head" data-drag-region="">
        <WorkspaceSwitcher name={space.name} id={space.id} menu={SPACE_MENU} letters={1} />
        {source.find && <IconButton label="Search everything" icon="search" keys="Ctrl+Shift+F" onPress={() => void desk.app.run('search.everything')} />}
      </div>
      <Outline
        source={lines}
        label="Conversations"
        sections="group"
        show={{ tools: false, pinned: false, recents: false }}
        expanded={expanded}
        onExpanded={setExpanded}
        current={current}
        currentFill
        cursor={cursor.at === current ? cursor.line : null}
        onCursor={(line) => setCursor({ at: current, line })}
        cursorMark="ring"
        icon={icon}
        endOf={end}
        onOpen={open}
      />
      {label && <p class="msg-label">{label}</p>}
    </nav>
  );
}
