// The content editor template as data (moonglass-16, decision 0116): its panels, its dock, its options. Its parts are
// in index.tsx; the rules of drafts, changes and their approval are the core's (`core/content.ts`).

import type { ContentItem } from '../../core/content.ts';
import { CONTENT_KINDS } from '../../core/content.ts';
import { dock, group, split } from '../../core/dock.ts';
import type { TemplateInfo, TemplateOptions } from '../../core/templates.ts';

export interface ContentOptions extends TemplateOptions {
  /** What is live to begin with; the sample's where empty. */
  items: ContentItem[];
  /** The kinds that may be made, of banner, message and switch. */
  kinds: string[];
  /** Who an item may be shown to, the first an item's usual. */
  audiences: string[];
  /** Whether changes are published only once approved. */
  approval: boolean;
  /** Who approves, the first standing in for the app's approver in a prototype. */
  approvers: string[];
  /** The page the preview draws them on: its title and its paragraphs. */
  page: { title: string; words: string[] };
  /** The time the preview is drawn at, for a message's From and Until: `2026-12-14 12:00`. */
  now: string;
}

/** The sample: a banner live, a message drafted off, a switch. */
export const SAMPLE: ContentItem[] = [
  { id: 'banner-1', kind: 'banner', values: { title: 'Planned work tonight', body: 'Ordering pauses from 22:00 to 23:00 while the line is moved.', tone: 'warn', on: true, audience: 'Everyone', link: '' } },
  { id: 'message-1', kind: 'message', values: { title: 'Deliveries are late in the north', body: 'Snow on the pass: parcels to the north arrive a day later this week.', tone: 'info', on: false, audience: 'Customers', from: '2026-12-14 08:00', until: '2026-12-18 18:00' } },
  { id: 'switch-1', kind: 'switch', values: { title: 'Express checkout', body: 'Offers paying in one step to people who have paid before.', on: true, audience: 'Everyone' } },
  { id: 'switch-2', kind: 'switch', values: { title: 'Gift wrapping', body: 'Offers wrapping at the last step.', on: false, audience: 'Customers' } },
];

export const contentInfo: TemplateInfo<ContentOptions> = {
  id: 'content-editor',
  name: 'Content editor',
  description: 'An editor of structured content: banners, messages and switches, each a set of fields, previewed on the page and published once approved.',
  words: ['content editor', 'cms', 'content', 'banner', 'banners', 'messages', 'announcement', 'notice', 'switches', 'feature flags', 'flags', 'toggles', 'publish', 'approval', 'production', 'incident'],
  panels: [
    { id: 'items', title: 'Items', kind: 'list', home: 'left' },
    { id: 'preview', title: 'Preview', kind: 'viewport', home: 'main' },
    { id: 'fields', title: 'Fields', kind: 'props', home: 'below' },
    { id: 'changes', title: 'Changes', kind: 'list', home: 'side' },
  ],
  chrome: { bar: true },
  choices: { kinds: CONTENT_KINDS },
  defaults: {
    title: 'Site messages',
    items: [],
    kinds: [...CONTENT_KINDS],
    audiences: ['Everyone', 'Customers', 'Staff'],
    approval: true,
    approvers: ['Rowan'],
    page: { title: 'Northgate Parts', words: ['Parts for the line, shipped the same day.', 'Order before 16:00 and it leaves today.'] },
    now: '2026-12-14 12:00',
  },
  dock: () =>
    dock(
      split(
        'c-main',
        'row',
        { firstPx: 250 },
        group('left', ['items']),
        split('c-right', 'row', { secondPx: 320 }, split('c-mid', 'column', { secondPx: 300 }, group('main', ['preview']), group('below', ['fields'])), group('side', ['changes'])),
      ),
    ),
};
