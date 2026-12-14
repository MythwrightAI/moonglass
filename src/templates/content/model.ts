// The content editor's state: what is live, what is drafted, the item chosen, the review of the changes and what was
// published, with undo over the draft. The rules are the core's (`core/content.ts`); this keeps them and tells its
// listeners. Publishing goes through a `ContentSource`: in a prototype a stand-in that makes the draft live.

import type { ContentChange, ContentItem, ContentKind, ContentReview, ContentSource } from '../../core/content.ts';
import { changesPrint, contentChanges, contentFields, contentMay, contentProblem, contentTitle, newContentItem, reviewAfterEdit } from '../../core/content.ts';

type Heard = () => void;

/** A publishing kept: when, by whom, and how many changes. */
export interface Published {
  at: number;
  by: string;
  changes: number;
  titles: string[];
}

const copy = (items: readonly ContentItem[]): ContentItem[] => items.map((one) => ({ ...one, values: { ...one.values } }));

export class ContentModel {
  live: ContentItem[];
  draft: ContentItem[];
  chosen: string | null;
  review: ContentReview = { stage: 'editing' };
  published: Published[] = [];
  /** Draft or live, as the preview shows it. */
  showing: 'draft' | 'live' = 'draft';
  busy = false;
  private undone: ContentItem[][] = [];
  private redone: ContentItem[][] = [];
  private heard = new Set<Heard>();

  readonly audiences: readonly string[];
  readonly approval: boolean;
  readonly approvers: readonly string[];
  readonly me: string;
  private readonly source: ContentSource;

  constructor(items: readonly ContentItem[], audiences: readonly string[], approval: boolean, approvers: readonly string[], me: string, source: ContentSource) {
    this.audiences = audiences;
    this.approval = approval;
    this.approvers = approvers;
    this.me = me;
    this.source = source;
    this.live = copy(items);
    this.draft = copy(items);
    this.chosen = items[0]?.id ?? null;
  }

  listen(heard: Heard): () => void {
    this.heard.add(heard);
    return () => void this.heard.delete(heard);
  }

  private tell() {
    for (const heard of this.heard) heard();
  }

  get changes(): ContentChange[] {
    return contentChanges(this.live, this.draft);
  }

  get may() {
    return contentMay(this.changes, this.review, this.approval);
  }

  item(id: string | null): ContentItem | null {
    return this.draft.find((one) => one.id === id) ?? null;
  }

  choose(id: string | null) {
    this.chosen = id;
    this.tell();
  }

  /** The chosen one moved along the list by `by`, kept inside it. */
  step(by: number) {
    if (!this.draft.length) return;
    const at = this.draft.findIndex((one) => one.id === this.chosen);
    const next = Math.max(0, Math.min(this.draft.length - 1, (at < 0 ? 0 : at) + by));
    this.choose(this.draft[next]!.id);
  }

  private redraft(next: ContentItem[]) {
    this.undone.push(this.draft);
    this.redone = [];
    this.draft = next;
    this.review = reviewAfterEdit(this.review, this.changes);
    this.tell();
  }

  /** A field written, or a sentence why not. */
  write(id: string, field: string, value: string | boolean): string | null {
    const item = this.item(id);
    if (!item) return 'Choose an item to write in.';
    const spec = contentFields(item.kind, this.audiences).find((one) => one.id === field);
    if (!spec) return `A ${item.kind} has no ${field}.`;
    const problem = contentProblem(spec, value);
    if (problem) return problem;
    if (item.values[field] === value) return null;
    this.redraft(this.draft.map((one) => (one.id === id ? { ...one, values: { ...one.values, [field]: value } } : one)));
    return null;
  }

  add(kind: ContentKind) {
    const made = newContentItem(this.draft, kind, this.audiences);
    this.redraft([...this.draft, made]);
    this.choose(made.id);
  }

  remove(id: string | null = this.chosen) {
    const at = this.draft.findIndex((one) => one.id === id);
    if (at < 0) return false;
    const next = this.draft.filter((one) => one.id !== id);
    this.redraft(next);
    this.choose(next[Math.min(at, next.length - 1)]?.id ?? null);
    return true;
  }

  undo() {
    const was = this.undone.pop();
    if (!was) return false;
    this.redone.push(this.draft);
    this.draft = was;
    this.review = reviewAfterEdit(this.review, this.changes);
    if (!this.item(this.chosen)) this.chosen = was[0]?.id ?? null;
    this.tell();
    return true;
  }

  redo() {
    const next = this.redone.pop();
    if (!next) return false;
    this.undone.push(this.draft);
    this.draft = next;
    this.review = reviewAfterEdit(this.review, this.changes);
    this.tell();
    return true;
  }

  /** The draft as it is live again, every change let go. */
  discard() {
    if (!this.changes.length) return false;
    this.redraft(copy(this.live));
    return true;
  }

  ask(words = ''): string | null {
    const refused = this.may.ask;
    if (refused) return refused;
    this.review = { stage: 'asked', by: this.me, words: words.trim() || undefined, asked: changesPrint(this.changes) };
    this.tell();
    return null;
  }

  /** Approved or sent back by an approver the app names; in a prototype, the stand-in. */
  answer(by: string, approved: boolean, words = ''): string | null {
    const refused = this.may.approve;
    if (refused) return refused;
    if (!this.approvers.includes(by)) return `${by} does not approve changes here.`;
    if (!approved && !words.trim()) return 'Say what is to change, so it can be written again.';
    this.review = { stage: approved ? 'approved' : 'returned', by, words: words.trim() || undefined, asked: approved ? this.review.asked : undefined };
    this.tell();
    return null;
  }

  async publish(at: number): Promise<string | null> {
    const refused = this.may.publish;
    if (refused) return refused;
    const changes = this.changes;
    this.busy = true;
    this.tell();
    const answer = await this.source.publish(copy(this.draft), changes);
    this.busy = false;
    if (typeof answer === 'string' && answer) {
      this.tell();
      return answer;
    }
    this.live = copy(this.draft);
    this.published.unshift({ at, by: this.me, changes: changes.length, titles: changes.map((one) => one.title) });
    this.review = { stage: 'editing' };
    this.undone = [];
    this.redone = [];
    this.tell();
    return null;
  }

  show(which: 'draft' | 'live') {
    this.showing = which;
    this.tell();
  }

  titleOf(id: string): string {
    const item = this.item(id) ?? this.live.find((one) => one.id === id);
    return item ? contentTitle(item) : id;
  }
}
