// The content editor's panels: the items, each with what it says and whether it is changed; the chosen one's fields
// (the kit's Inspector as a details list); the preview of the page as drafted or as live; and the changes, their
// review and what was published.

import { useState } from 'preact/hooks';
import type { ContentItem, ContentStage } from '../../core/content.ts';
import { contentFields, contentSaid, contentShown, contentTitle } from '../../core/content.ts';
import type { InspectField } from '../../preact/index.ts';
import { Badge, Inspector, Segmented, useHeard } from '../../preact/index.ts';
import type { ContentModel } from './model.ts';

const KIND_SAID: Record<string, string> = { banner: 'Banner', message: 'Message', switch: 'Switch' };
const KINDS_SAID: Record<string, string> = { banner: 'Banners', message: 'Messages', switch: 'Switches' };
const STAGE_SAID: Record<ContentStage, string> = { editing: 'Being written', asked: 'Asked to be approved', approved: 'Approved', returned: 'Sent back' };
const STAGE_TONE: Record<ContentStage, 'neutral' | 'warn' | 'good' | 'error'> = { editing: 'neutral', asked: 'warn', approved: 'good', returned: 'error' };

/** What an item's line says of it against what is live: new, changed, or nothing. */
function markOf(model: ContentModel, item: ContentItem): 'new' | 'changed' | null {
  const change = model.changes.find((one) => one.id === item.id);
  return change ? (change.how === 'added' ? 'new' : 'changed') : null;
}

export function ItemsView({ model }: { model: ContentModel }) {
  useHeard((heard) => model.listen(heard));
  const kinds = [...new Set(model.draft.map((one) => one.kind))];
  return (
    <div class="ce-items" data-content-items tabIndex={0} role="listbox" aria-label="Items" aria-activedescendant={model.chosen ? `ce-item-${model.chosen}` : undefined}>
      {model.draft.length === 0 && <p class="ce-hint">Nothing here yet: add a banner, a message or a switch from Insert.</p>}
      {kinds.map((kind) => (
        <div key={kind} class="ce-items-group" role="group" aria-label={KINDS_SAID[kind]}>
          <div class="ce-items-head" aria-hidden="true">
            {KINDS_SAID[kind]}
          </div>
          {model.draft
            .filter((one) => one.kind === kind)
            .map((one) => {
              const mark = markOf(model, one);
              return (
                <div
                  key={one.id}
                  id={`ce-item-${one.id}`}
                  class="ce-item"
                  role="option"
                  data-item={one.id}
                  aria-selected={one.id === model.chosen}
                  data-off={one.values.on === true ? undefined : ''}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={(event) => (model.choose(one.id), (event.currentTarget.closest('[data-content-items]') as HTMLElement | null)?.focus())}
                >
                  <span class="ce-item-title">{contentTitle(one)}</span>
                  {one.values.on !== true && <span class="ce-item-off">off</span>}
                  {mark && (
                    <span class="ce-item-mark" data-mark={mark}>
                      {mark}
                    </span>
                  )}
                </div>
              );
            })}
        </div>
      ))}
    </div>
  );
}

export function FieldsView({ model }: { model: ContentModel }) {
  useHeard((heard) => model.listen(heard));
  const item = model.item(model.chosen);
  if (!item) return <p class="ce-hint">Choose an item to see its fields.</p>;
  const fields: InspectField[] = contentFields(item.kind, model.audiences).map((field) => {
    const value = item.values[field.id];
    if (field.kind === 'switch') return { id: field.id, label: field.label, value: value === true ? 'On' : 'Off', kind: 'choice', options: [{ value: 'On', tone: null }, { value: 'Off', tone: null }] };
    if (field.kind === 'choice') return { id: field.id, label: field.label, value: contentSaid(value), kind: 'choice', options: (field.options ?? []).map((one) => ({ value: one, tone: null })) };
    return { id: field.id, label: field.label, value: contentSaid(value), placeholder: field.kind === 'when' ? '2026-12-14 18:00' : undefined };
  });
  const kinds = Object.fromEntries(contentFields(item.kind, model.audiences).map((field) => [field.id, field.kind]));
  return (
    <div class="ce-fields" data-content-fields>
      <div class="ce-fields-head">
        <span class="ce-fields-kind">{KIND_SAID[item.kind]}</span>
        <span class="ce-fields-id">{item.id}</span>
      </div>
      <Inspector
        key={item.id}
        thing={item.id}
        look="details"
        parts={[{ title: 'Fields', fields }]}
        onChange={(id, value) => model.write(item.id, id, kinds[id] === 'switch' ? value === 'On' : value)}
      />
    </div>
  );
}

export function PreviewView({ model, page, now }: { model: ContentModel; page: { title: string; words: string[] }; now: string }) {
  useHeard((heard) => model.listen(heard));
  const items = model.showing === 'draft' ? model.draft : model.live;
  const shown = items.filter((one) => contentShown(one, now));
  const changed = new Set(model.showing === 'draft' ? model.changes.map((one) => one.id) : []);
  const switches = items.filter((one) => one.kind === 'switch');
  return (
    <div class="ce-preview" data-content-preview data-showing={model.showing}>
      <div class="ce-preview-bar">
        <Segmented label="Show the page" options={['draft', 'live'] as const} value={model.showing} onChange={(which) => model.show(which)} names={{ draft: 'As drafted', live: 'As live' }} />
        <span class="ce-preview-now">at {now}</span>
      </div>
      <div class="ce-page">
        {shown
          .filter((one) => one.kind === 'banner')
          .map((one) => (
            <div key={one.id} class="ce-banner" data-tone={contentSaid(one.values.tone) || 'info'} data-changed={changed.has(one.id) || undefined} data-preview-item={one.id}>
              <strong>{contentTitle(one)}</strong>
              {contentSaid(one.values.body) && <span> {contentSaid(one.values.body)}</span>}
              {contentSaid(one.values.link) && <span class="ce-banner-link"> {contentSaid(one.values.link)}</span>}
            </div>
          ))}
        <div class="ce-page-body">
          <h1>{page.title}</h1>
          {page.words.map((one, at) => (
            <p key={at}>{one}</p>
          ))}
          {shown
            .filter((one) => one.kind === 'message')
            .map((one) => (
              <div key={one.id} class="ce-message" data-tone={contentSaid(one.values.tone) || 'info'} data-changed={changed.has(one.id) || undefined} data-preview-item={one.id}>
                <strong>{contentTitle(one)}</strong>
                <p>{contentSaid(one.values.body)}</p>
                <span class="ce-message-to">To {contentSaid(one.values.audience) || 'everyone'}</span>
              </div>
            ))}
          {switches.length > 0 && (
            <ul class="ce-switches" aria-label="Switches">
              {switches.map((one) => (
                <li key={one.id} data-changed={changed.has(one.id) || undefined} data-preview-item={one.id} data-on={one.values.on === true || undefined}>
                  <span class="ce-switch-dot" aria-hidden="true" />
                  {contentTitle(one)}: {one.values.on === true ? 'on' : 'off'}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

export function ChangesView({ model, ask, approve, sendBack, publish }: { model: ContentModel; ask: (words: string) => void; approve: () => void; sendBack: (words: string) => void; publish: () => void }) {
  useHeard((heard) => model.listen(heard));
  const [words, setWords] = useState('');
  const changes = model.changes;
  const review = model.review;
  const may = model.may;
  const approver = model.approvers[0] ?? 'the approver';
  return (
    <div class="ce-changes" data-content-changes>
      <div class="ce-changes-head">
        <span>{changes.length === 0 ? 'Nothing changed' : changes.length === 1 ? '1 change' : `${changes.length} changes`}</span>
        {model.approval && changes.length > 0 && <Badge tone={STAGE_TONE[review.stage]}>{STAGE_SAID[review.stage]}</Badge>}
      </div>
      {review.words && (
        <p class="ce-review-words" data-stage={review.stage}>
          {review.by}: {review.words}
        </p>
      )}
      <ul class="ce-change-list">
        {changes.map((one) => (
          <li key={one.id} class="ce-change" data-change={one.id} data-how={one.how}>
            <button type="button" class="ce-change-title" onClick={() => one.how !== 'removed' && model.choose(one.id)}>
              <span class="ce-change-how">{one.how}</span> {one.title}
            </button>
            {one.fields.map((field) => (
              <div key={field.id} class="ce-change-field">
                <span class="ce-change-name">{field.id}</span>
                {one.how === 'changed' && <del>{field.was || '(empty)'}</del>}
                <ins>{field.now || '(empty)'}</ins>
              </div>
            ))}
          </li>
        ))}
      </ul>
      {changes.length > 0 && (
        <div class="ce-review">
          <textarea spellcheck={false} class="mg-input ce-review-box" rows={2} placeholder={review.stage === 'asked' ? `What ${approver} says` : 'Why, for whoever approves'} aria-label="Words with it" value={words} onInput={(event) => setWords(event.currentTarget.value)} />
          <div class="ce-review-acts">
            {model.approval && (
              <button type="button" class="mg-control mg-button" disabled={Boolean(may.ask)} onClick={() => (ask(words), setWords(''))}>
                Ask for approval
              </button>
            )}
            {model.approval && review.stage === 'asked' && (
              <>
                <button type="button" class="mg-control mg-button" data-stand-in onClick={() => (approve(), setWords(''))}>
                  Approve as {approver}
                </button>
                <button type="button" class="mg-control mg-button" data-stand-in onClick={() => (sendBack(words), setWords(''))}>
                  Send back as {approver}
                </button>
              </>
            )}
            <button type="button" class="mg-control mg-button primary" disabled={Boolean(may.publish) || model.busy} onClick={publish}>
              {model.busy ? 'Publishing' : 'Publish'}
            </button>
          </div>
          {model.approval && review.stage === 'asked' && <p class="ce-hint">Approving is the app's: here {approver} stands in for whoever it names.</p>}
        </div>
      )}
      {model.published.length > 0 && (
        <section class="ce-published" aria-label="Published">
          <h3>Published</h3>
          <ul>
            {model.published.map((one) => (
              <li key={one.at}>
                {one.by} published {one.changes === 1 ? '1 change' : `${one.changes} changes`}: {one.titles.join(', ')}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
