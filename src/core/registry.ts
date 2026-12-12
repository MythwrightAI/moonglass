// Registries by name: what an editor is made of (views, widgets, tools, commands, keymaps, contexts) is added by
// registering it, never by editing the editor's frame. A name is the persisted id: a saved layout names views by it,
// a keymap names commands by it. Plain TypeScript, no framework (decision 0002).

export interface Named {
  id: string;
}

type Heard = () => void;

/** Things of one kind, kept by name, in the order they were added; whoever listens is told of each change. */
export class Registry<T extends Named> {
  readonly kind: string;
  private items = new Map<string, T>();
  private heard = new Set<Heard>();

  constructor(kind: string) {
    this.kind = kind;
  }

  /** Adds `item`, or replaces the one of its name; the function handed back takes it away again. */
  add(item: T): () => void {
    this.items.set(item.id, item);
    this.tell();
    return () => {
      if (this.items.get(item.id) === item) {
        this.items.delete(item.id);
        this.tell();
      }
    };
  }

  /** Takes away the item of that name, whoever added it; whether there was one. */
  remove(id: string): boolean {
    if (!this.items.delete(id)) return false;
    this.tell();
    return true;
  }

  get(id: string): T | undefined {
    return this.items.get(id);
  }

  has(id: string): boolean {
    return this.items.has(id);
  }

  list(): T[] {
    return [...this.items.values()];
  }

  /** Hears every change; the function handed back stops hearing. */
  listen(heard: Heard): () => void {
    this.heard.add(heard);
    return () => this.heard.delete(heard);
  }

  private tell(): void {
    for (const one of this.heard) one();
  }
}
