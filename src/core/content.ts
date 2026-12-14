// A content editor's work as plain values (the content editor template, moonglass-16, decision 0116): items of a few
// kinds (a banner, a message, a switch), each a set of fields, kept twice, as they are live and as they are drafted. A
// change is an item whose draft differs from what is live; changes are asked to be approved, approved or sent back
// with words by someone the app names, and published only once approved where approval is asked for. Where an item is
// published and by whom is the app's (a `ContentSource`); none of it is known here.

/** The kinds of item, and what each holds. */
export const CONTENT_KINDS = ['banner', 'message', 'switch'] as const;
export type ContentKind = (typeof CONTENT_KINDS)[number];

/** A tone a banner or a message is drawn in. */
export const CONTENT_TONES = ['info', 'good', 'warn', 'error'] as const;

export interface ContentField {
  id: string;
  label: string;
  /** Words on a line, words of several lines, one of `options`, on or off, or a time written as words. */
  kind: 'words' | 'long' | 'choice' | 'switch' | 'when';
  options?: readonly string[];
  /** Said where it is empty and must not be. */
  required?: boolean;
}

/** An item's values by field. */
export type ContentValues = Record<string, string | boolean>;

export interface ContentItem {
  id: string;
  kind: ContentKind;
  values: ContentValues;
}

/** The fields of each kind, in the order they are shown; the audiences are the app's. */
export function contentFields(kind: ContentKind, audiences: readonly string[]): ContentField[] {
  const audience: ContentField = { id: 'audience', label: 'Shown to', kind: 'choice', options: audiences };
  const on: ContentField = { id: 'on', label: 'On', kind: 'switch' };
  if (kind === 'switch') return [{ id: 'title', label: 'Name', kind: 'words', required: true }, { id: 'body', label: 'What it does', kind: 'long' }, on, audience];
  const words: ContentField[] = [
    { id: 'title', label: 'Title', kind: 'words', required: true },
    { id: 'body', label: 'Words', kind: 'long', required: kind === 'message' },
    { id: 'tone', label: 'Tone', kind: 'choice', options: CONTENT_TONES },
    on,
    audience,
  ];
  return kind === 'banner' ? [...words, { id: 'link', label: 'Link', kind: 'words' }] : [...words, { id: 'from', label: 'From', kind: 'when' }, { id: 'until', label: 'Until', kind: 'when' }];
}

/** What an item says of itself where it is listed: its title, or its kind where it has none. */
export function contentTitle(item: ContentItem): string {
  const title = item.values.title;
  return typeof title === 'string' && title.trim() ? title.trim() : `Untitled ${item.kind}`;
}

/** A field's value as words, a switch's as On or Off. */
export function contentSaid(value: string | boolean | undefined): string {
  if (typeof value === 'boolean') return value ? 'On' : 'Off';
  return value ?? '';
}

/** A time as the fields take it: `2026-12-14 18:00`, or nothing. */
const WHEN = /^\d{4}-\d{2}-\d{2}( \d{2}:\d{2})?$/;

/**
 * What is wrong with a value of a field, as a sentence, or nothing: a field that must say something says it, a choice is
 * one of its options, a time is written as a day and an hour.
 */
export function contentProblem(field: ContentField, value: string | boolean | undefined): string | null {
  if (field.kind === 'switch') return null;
  const said = typeof value === 'string' ? value.trim() : '';
  if (field.required && !said) return `${field.label} must say something.`;
  if (field.kind === 'choice' && said && field.options && !field.options.includes(said)) return `${field.label} is one of ${field.options.join(', ')}.`;
  if (field.kind === 'when' && said && !WHEN.test(said)) return `${field.label} is a day and an hour, as 2026-12-14 18:00.`;
  return null;
}

/** A change: an item added, taken away, or one whose fields differ, with each field's live and drafted values. */
export interface ContentChange {
  id: string;
  kind: ContentKind;
  title: string;
  /** `added`, `removed` or `changed`. */
  how: 'added' | 'removed' | 'changed';
  fields: { id: string; was: string; now: string }[];
}

const same = (one: ContentValues, other: ContentValues) => {
  const keys = new Set([...Object.keys(one), ...Object.keys(other)]);
  return [...keys].every((key) => contentSaid(one[key]) === contentSaid(other[key]));
};

/** The changes between what is live and what is drafted, in the draft's order, then those taken away. */
export function contentChanges(live: readonly ContentItem[], draft: readonly ContentItem[]): ContentChange[] {
  const changes: ContentChange[] = [];
  const livedBy = new Map(live.map((one) => [one.id, one]));
  const drafted = new Set(draft.map((one) => one.id));
  for (const item of draft) {
    const was = livedBy.get(item.id);
    if (!was) {
      changes.push({ id: item.id, kind: item.kind, title: contentTitle(item), how: 'added', fields: Object.keys(item.values).map((id) => ({ id, was: '', now: contentSaid(item.values[id]) })).filter((one) => one.now) });
      continue;
    }
    if (same(was.values, item.values)) continue;
    const keys = [...new Set([...Object.keys(was.values), ...Object.keys(item.values)])];
    const fields = keys.map((id) => ({ id, was: contentSaid(was.values[id]), now: contentSaid(item.values[id]) })).filter((one) => one.was !== one.now);
    changes.push({ id: item.id, kind: item.kind, title: contentTitle(item), how: 'changed', fields });
  }
  for (const item of live) if (!drafted.has(item.id)) changes.push({ id: item.id, kind: item.kind, title: contentTitle(item), how: 'removed', fields: [] });
  return changes;
}

/**
 * Where the changes stand: drafted (`editing`), asked to be approved (`asked`), approved (`approved`), or sent back with
 * words (`returned`). A change made after it was asked or approved takes it back to `editing`.
 */
export type ContentStage = 'editing' | 'asked' | 'approved' | 'returned';

export interface ContentReview {
  stage: ContentStage;
  /** Who asked, who approved or sent back, and the words they gave. */
  by?: string;
  words?: string;
  /** The changes as they were asked, so an approval is of these and nothing written after. */
  asked?: string;
}

/** A fingerprint of the changes, so an approval is held to what was asked. */
export function changesPrint(changes: readonly ContentChange[]): string {
  return JSON.stringify(changes.map((one) => [one.id, one.how, one.fields.map((field) => [field.id, field.now])]));
}

/** What may be done now, each a sentence where it may not: ask, approve, send back, publish. */
export function contentMay(changes: readonly ContentChange[], review: ContentReview, approval: boolean): { ask: string | null; approve: string | null; publish: string | null } {
  const none = changes.length === 0 ? 'Nothing is changed from what is live.' : null;
  const held = review.asked !== undefined && review.asked !== changesPrint(changes);
  return {
    ask: none ?? (review.stage === 'asked' && !held ? 'These changes are asked already.' : review.stage === 'approved' && !held ? 'These changes are approved already.' : null),
    approve: none ?? (review.stage !== 'asked' || held ? 'Only changes asked to be approved are approved.' : null),
    publish: none ?? (approval && (review.stage !== 'approved' || held) ? 'These changes are published once they are approved.' : null),
  };
}

/** The review after a change of the draft: one asked or approved for other changes goes back to editing. */
export function reviewAfterEdit(review: ContentReview, changes: readonly ContentChange[]): ContentReview {
  if ((review.stage === 'asked' || review.stage === 'approved') && review.asked !== changesPrint(changes)) return { stage: 'editing' };
  return review;
}

/** A new item's id among those there: its kind and the next number free. */
export function nextContentId(items: readonly ContentItem[], kind: ContentKind): string {
  let at = 1;
  while (items.some((one) => one.id === `${kind}-${at}`)) at += 1;
  return `${kind}-${at}`;
}

/** A new item of a kind, its fields at their usual values. */
export function newContentItem(items: readonly ContentItem[], kind: ContentKind, audiences: readonly string[]): ContentItem {
  const values: ContentValues = { title: '', on: false };
  if (kind !== 'switch') values.tone = 'info';
  values.audience = audiences[0] ?? '';
  return { id: nextContentId(items, kind), kind, values };
}

/** Whether an item is shown on the page now: on, and within its times where it says them (`now` as `2026-12-14 18:00`). */
export function contentShown(item: ContentItem, now: string): boolean {
  if (item.values.on !== true) return false;
  const from = typeof item.values.from === 'string' ? item.values.from.trim() : '';
  const until = typeof item.values.until === 'string' ? item.values.until.trim() : '';
  return (!from || from <= now) && (!until || now < until);
}

/**
 * Where the app keeps the items: what is live, and what publishing them does, answered with a sentence where it is
 * refused. The approval is the app's too: who may approve, and whether one is asked for at all.
 */
export interface ContentSource {
  live(): ContentItem[] | Promise<ContentItem[]>;
  publish(draft: ContentItem[], changes: ContentChange[]): string | null | void | Promise<string | null | void>;
}
