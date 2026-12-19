// The content editor template (moonglass-16, decision 0116): its data (info.ts) and its parts, which register the
// items, the preview, the fields and the changes, the keys (along the items while they have the keyboard; the rest
// wherever nothing is being typed) and the menus. In a prototype publishing is a stand-in that makes the draft live,
// and the first approver stands in for the app's.

import { focusLater } from '../../core/keyboard.ts';
import type { MoonGlass } from '../../core/app.ts';
import type { ContentItem, ContentKind } from '../../core/content.ts';
import { CONTENT_KINDS } from '../../core/content.ts';
import type { Kit, Parts, Template } from '../kit.tsx';
import type { ContentOptions } from './info.ts';
import { contentInfo, SAMPLE } from './info.ts';
import { ContentModel } from './model.ts';
import { ChangesView, FieldsView, ItemsView, PreviewView } from './panels.tsx';

const typing = (at: Element | null) => Boolean(at && (at.tagName === 'INPUT' || at.tagName === 'TEXTAREA' || at.tagName === 'SELECT' || (at as HTMLElement).isContentEditable));
const KIND_SAID: Record<ContentKind, string> = { banner: 'banner', message: 'message', switch: 'switch' };
const KIND_KEY: Record<ContentKind, string> = { banner: 'b', message: 'm', switch: 's' };

/** The items given that have an id, a kind it knows and values; the sample's where none do. */
function itemsOf(given: unknown): ContentItem[] {
  const fine = Array.isArray(given) ? given.filter((one) => one && typeof one.id === 'string' && (CONTENT_KINDS as readonly string[]).includes(one.kind) && one.values && typeof one.values === 'object') : [];
  return fine.length ? (fine as ContentItem[]) : SAMPLE;
}

function parts(app: MoonGlass, options: ContentOptions, kit: Kit): Parts {
  const kinds = options.kinds.filter((one): one is ContentKind => (CONTENT_KINDS as readonly string[]).includes(one));
  const model = new ContentModel(itemsOf(options.items), options.audiences.length ? options.audiences : ['Everyone'], options.approval !== false, options.approvers.length ? options.approvers : ['Approver'], 'You', {
    live: () => model.live,
    publish: () => null,
  });
  const approver = model.approvers[0]!;
  const said = (refused: string | null, done: string) => kit.say(refused ?? done);
  const ask = (words: string) => said(model.ask(words), `Asked ${approver} to approve ${model.changes.length === 1 ? 'the change' : `${model.changes.length} changes`}.`);
  const approve = () => said(model.answer(approver, true), `${approver} approved the changes.`);
  const sendBack = (words: string) => said(model.answer(approver, false, words), `${approver} sent the changes back.`);
  const publish = () => void model.publish(Date.now()).then((refused) => said(refused, 'Published: what is live is the draft now.'));
  const title = (id: string) => contentInfo.panels.find((one) => one.id === id)!.title;
  app.views.add({ id: 'items', title: title('items'), home: 'left', body: { kind: 'custom', component: () => <ItemsView model={model} /> } });
  app.views.add({ id: 'preview', title: title('preview'), home: 'main', body: { kind: 'custom', component: () => <PreviewView model={model} page={options.page} now={options.now} /> } });
  app.views.add({ id: 'fields', title: title('fields'), home: 'below', body: { kind: 'custom', component: () => <FieldsView model={model} /> } });
  app.views.add({ id: 'changes', title: title('changes'), home: 'side', body: { kind: 'custom', component: () => <ChangesView model={model} ask={ask} approve={approve} sendBack={sendBack} publish={publish} /> } });

  app.contexts.add({ id: 'content-items', name: 'In the items', depth: 2, applies: (at) => Boolean(at?.closest('[data-content-items]')) && !typing(at) });
  const itemsBox = () => document.querySelector<HTMLElement>('[data-content-items]');
  const firstField = () => document.querySelector<HTMLElement>('[data-content-fields] :is(input, select)');
  const listed: [string, string, () => boolean | void][] = [
    ['content.up', 'Previous item', () => model.step(-1)],
    ['content.down', 'Next item', () => model.step(1)],
    ['content.first', 'First item', () => model.step(-model.draft.length)],
    ['content.last', 'Last item', () => model.step(model.draft.length)],
    ['content.remove', 'Remove the item', () => model.remove()],
    ['content.fields', 'Write in its fields', () => firstField()?.focus()],
  ];
  const anywhere: [string, string, () => boolean | void][] = [
    ['content.undo', 'Undo', () => model.undo()],
    ['content.redo', 'Redo', () => model.redo()],
    ['content.discard', 'Discard every change', () => (model.discard() ? kit.say('The draft is what is live again.') : kit.say('Nothing is changed from what is live.'))],
    ['content.preview', 'Preview as drafted or as live', () => model.show(model.showing === 'draft' ? 'live' : 'draft')],
    ['content.ask', 'Ask for approval', () => ask('')],
    ['content.publish', 'Publish', publish],
    ['content.focus', 'Go to the items', () => itemsBox()?.focus({ preventScroll: true })],
  ];
  for (const [id, name, run] of [...listed, ...anywhere]) app.commands.add({ id, name, run });
  for (const kind of kinds) app.commands.add({ id: `content.new.${kind}`, name: `New ${KIND_SAID[kind]}`, run: () => void (model.add(kind), focusLater(firstField)) });
  // Approving and sending back are the app's approver's: in a prototype the stand-in's, from the palette.
  app.commands.add({ id: 'content.approve', name: `Approve as ${approver} (a stand-in)`, paletteOnly: true, run: approve });
  app.commands.add({ id: 'content.sendback', name: `Send back as ${approver} (a stand-in)`, paletteOnly: true, run: () => sendBack('Not yet: look at it again.') });
  kit.bind({ up: 'content.up', down: 'content.down', home: 'content.first', end: 'content.last', delete: 'content.remove', backspace: 'content.remove', enter: 'content.fields' }, 'content-items');
  kit.bind(
    {
      'mod+z': 'content.undo',
      'mod+shift+z': 'content.redo',
      'mod+y': 'content.redo',
      'mod+shift+backspace': 'content.discard',
      p: 'content.preview',
      'mod+shift+a': 'content.ask',
      'mod+shift+enter': 'content.publish',
      'mod+g': 'content.focus',
      ...Object.fromEntries(kinds.map((kind) => [KIND_KEY[kind], `content.new.${kind}`])),
    },
    'not-typing',
  );
  focusLater(itemsBox, { still: true });
  return {
    menus: [
      { name: 'File', items: ['content.publish', 'content.discard'] },
      { name: 'Edit', items: ['content.undo', 'content.redo', '-', 'content.remove', 'content.fields'] },
      { name: 'Insert', items: kinds.map((kind) => `content.new.${kind}`) },
      { name: 'Review', items: ['content.ask', 'content.approve', 'content.sendback', '-', 'content.publish'] },
      { name: 'View', items: ['content.preview', 'content.focus'] },
    ],
  };
}

export const contentEditor: Template<ContentOptions> = { ...contentInfo, parts };
