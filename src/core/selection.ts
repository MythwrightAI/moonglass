// One selection shared by every view that shows what is chosen: a tree, a viewport, an inspector, a table. A thing is
// named by a string, by convention `kind:id` (`station:paint`), so each view knows what it is without asking the
// others. Whoever selects says so here; every view hears it and follows, so they never fall out of step.

type Heard = (now: string | null, from: string | undefined) => void;

export class Selection {
  private chosen: string | null = null;
  private heard = new Set<Heard>();

  /** What is selected, or nothing. */
  get current(): string | null {
    return this.chosen;
  }

  /** Selects `pick` (nothing with `null`); `from` names the view that did, so it need not follow itself. */
  select(pick: string | null, from?: string): void {
    if (pick === this.chosen) return;
    this.chosen = pick;
    for (const one of this.heard) one(pick, from);
  }

  /** Whether `pick` is what is selected. */
  is(pick: string): boolean {
    return this.chosen === pick;
  }

  /** The kind of what is selected (`station` of `station:paint`), or `null`. */
  kind(): string | null {
    return this.chosen ? kindOf(this.chosen) : null;
  }

  listen(heard: Heard): () => void {
    this.heard.add(heard);
    return () => this.heard.delete(heard);
  }
}

/** The kind of a pick, `station` of `station:paint`; the whole pick where it has no kind. */
export function kindOf(pick: string): string {
  const at = pick.indexOf(':');
  return at < 0 ? pick : pick.slice(0, at);
}

/** The id of a pick, `paint` of `station:paint`. */
export function idOf(pick: string): string {
  const at = pick.indexOf(':');
  return at < 0 ? pick : pick.slice(at + 1);
}
