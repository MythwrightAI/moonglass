// The demo's Handbook page (decision 0069): a page head (a big title, Follow, who is here as a stack of avatars, a
// gear), its body scrolling under it; avatars in their sizes and shapes; and a workspace switcher whose menu is the
// app's. Alt+A opens it.

import { useEffect, useRef, useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import type { Someone } from '../src/core/avatar.ts';
import { Avatar, AvatarStack, PageHead, Prose, tooltip, WorkspaceSwitcher } from '../src/preact/index.ts';

export const PEOPLE: Someone[] = [
  { id: 'ana', name: 'Ana Lima' },
  { id: 'ben', name: 'Ben Okafor' },
  { id: 'cleo', name: 'Cleo Varga' },
  { id: 'dev', name: 'Dev Rao' },
  { id: 'builder', name: 'line-builder' },
  { id: 'eli', name: 'Eli Brandt' },
  { id: 'fay', name: 'Fay Moreau' },
];
const WORKSPACES = ['Vehicle Factory', 'Paint Shop', 'Suppliers'];

const BODY = `Everyone on the line reads this before a first shift.

## Before the line starts

- Walk the line with the lead of the shift before.
- Check the frame jig is squared.
- Read the board for anything held.

## When something stops

Pull the cord, then say what stopped at the board. The line waits for **one** answer, not many.
`.repeat(3);

function Handbook({ app }: { app: MoonGlass }) {
  const [following, setFollowing] = useState(false);
  const [workspace, setWorkspace] = useState(WORKSPACES[0]!);
  const now = useRef(workspace);
  now.current = workspace;
  // The switcher's menu is the app's: the workspaces, the one shown ticked.
  useEffect(() => app.menus.add({ id: 'demo.workspaces', title: 'Workspaces', items: () => WORKSPACES.map((one) => ({ id: one, label: one, checked: one === now.current, run: () => setWorkspace(one) })) }), []);
  return (
    <PageHead
      label="Handbook"
      title="Safety on the line"
      said="Handbook · edited today"
      actions={
        <>
          <button type="button" class={`mg-button${following ? '' : ' quiet'}`} aria-pressed={following} onClick={() => setFollowing(!following)}>
            {following ? 'Following' : 'Follow'}
          </button>
          <AvatarStack people={PEOPLE} most={4} label="Here" />
          <button type="button" class="mg-button quiet demo-gear" aria-label="Page settings" {...tooltip('Page settings')} onClick={() => app.toasts.add('Page settings')}>
            ⚙
          </button>
        </>
      }
    >
      <div class="demo-team">
        <WorkspaceSwitcher id={workspace} name={workspace} menu="demo.workspaces" />
        <div class="demo-team-avatars" aria-label="Avatars">
          <Avatar who={PEOPLE[0]!} size="small" />
          <Avatar who={PEOPLE[1]!} size="medium" coloured />
          <Avatar who={PEOPLE[4]!} size="large" coloured />
          <Avatar who={PEOPLE[2]!} size="large" round coloured />
        </div>
      </div>
      <Prose source={BODY} id="handbook" />
    </PageHead>
  );
}

/** Registers the Handbook page. */
export function addTeam(app: MoonGlass): void {
  app.views.add({ id: 'handbook', title: 'Handbook', glyph: 'note', home: 'main', body: { kind: 'custom', component: () => <Handbook app={app} /> } });
}
