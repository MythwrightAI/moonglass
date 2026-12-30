// The settings of the messaging template (moonglass-430): Look is real, and the frames of the others are drawn with sample
// lines that say they are samples. An app registers its own in their place.

import type { MoonGlass } from '../../core/app.ts';
import type { DialogSection } from '../../core/dialog.ts';
import type { SettingLine } from '../../core/lines.ts';
import type { MotionChoice } from '../../core/presence.ts';
import { AppearanceSwitch, Segmented, SettingsLines, useHeard } from '../../preact/index.ts';

const MOTIONS: readonly MotionChoice[] = ['system', 'on', 'off'];
const MOTION: Record<MotionChoice, string> = { system: 'As the system says', on: 'Always', off: 'Never' };

function Look({ app }: { app: MoonGlass }) {
  useHeard((heard) => app.listen(heard), () => app.motion);
  return (
    <div class="msg-look">
      <div class="msg-set">
        <span class="msg-set-name">Light or dark</span>
        <AppearanceSwitch app={app} />
      </div>
      <div class="msg-set">
        <span class="msg-set-name">Motion</span>
        <Segmented label="Motion" options={MOTIONS} value={app.motion} names={MOTION} onChange={(one) => app.setMotion(one)} />
      </div>
    </div>
  );
}

const line = (label: string, value: string, said: string): SettingLine => ({ id: label, label, value, said });

/** The sample sections: what an app of this kind says there, each line only words. */
const SAMPLES: Record<string, { title: string; lines: SettingLine[] }> = {
  people: {
    title: 'People and roles',
    lines: [
      line('You', 'Owner', 'Changes everything, and says who may do what.'),
      line('Ana Lima', 'Member', 'Reads and writes in every channel.'),
      line('Ben Okafor', 'Guest', 'Reads and writes in the channels they were asked into.'),
      line('Builder', 'Agent', 'Does the work. Asks before anything that cannot be undone.'),
    ],
  },
  security: {
    title: 'Security',
    lines: [
      line('Signing in', 'By a link', 'A link by email, good for ten minutes.'),
      line('Signed in now', '2 devices', 'This one, and a phone last seen yesterday.'),
      line('What agents may do', 'Ask first', 'An agent asks before it sends anything out of this space.'),
    ],
  },
  where: {
    title: 'Where it runs',
    lines: [
      line('This space', 'On your own computer', 'It stops when the computer is off.'),
      line('What it keeps', 'In one folder', 'Everything said and made here. Copy the folder to keep it twice.'),
      line('What goes out', 'Nothing', 'Only what an agent is asked to send.'),
    ],
  },
};

const sampled = (id: string): DialogSection => {
  const { title, lines } = SAMPLES[id]!;
  return {
    id,
    title,
    body: () => (
      <>
        <p class="msg-sample">These lines are a sample. The app puts its own here.</p>
        <SettingsLines label={title} groups={[{ id, lines }]} look="rows" />
      </>
    ),
  };
};

/** The sections in their order: Look, then the app's own; with none handed in and the sample playing, the sample's. */
export function messagingSections(app: MoonGlass, listed: readonly string[], own: readonly DialogSection[] | undefined, sample: boolean): DialogSection[] {
  const look: DialogSection = { id: 'look', title: 'Look', body: () => <Look app={app} /> };
  const base = listed.flatMap((id) => (id === 'look' ? [look] : sample && !own && SAMPLES[id] ? [sampled(id)] : []));
  const mine = own ?? [];
  const sections = [...base.map((one) => mine.find((other) => other.id === one.id) ?? one), ...mine.filter((one) => !base.some((other) => other.id === one.id))];
  return sections.map((one, order) => ({ ...one, order }));
}
