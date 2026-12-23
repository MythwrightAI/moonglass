// A tree's lines (an outliner, a resources tree) as plain data: which lines show for what is open and a filter, the
// way to a line, and what each key does. The binding draws the lines and keeps nothing else; what is selected is the
// shared selection's (`selection.ts`), so a pick made elsewhere opens the way to its line.

export interface TreeNode {
  id: string;
  name: string;
  /** What it is, for its mark (`station`, `car`, `group`). */
  kind?: string;
  /** A short figure after its name. */
  badge?: string;
  /** A state for its mark: `good`, `warn`, `bad`, `dim`. */
  tone?: string;
  /** What choosing the line selects; a line with none only opens and shuts. */
  pick?: string;
  children?: TreeNode[];
}

export interface TreeLine {
  node: TreeNode;
  depth: number;
  parent: string | null;
  /** Whether it has children, and whether they show. */
  branch: boolean;
  open: boolean;
}

/** The lines that show: children of open lines, and under a filter every line that fits or holds one that does. */
export function linesOf(nodes: readonly TreeNode[], open: ReadonlySet<string>, filter = ''): TreeLine[] {
  const asked = filter.trim().toLowerCase();
  const words = wordsOf(filter);
  const fits = (node: TreeNode): boolean => !asked || saysEvery(node.name, words) || Boolean(node.children?.some(fits));
  const out: TreeLine[] = [];
  const walk = (list: readonly TreeNode[], depth: number, parent: string | null) => {
    for (const node of list) {
      if (!fits(node)) continue;
      const branch = Boolean(node.children?.length);
      const shown = branch && (open.has(node.id) || Boolean(asked));
      out.push({ node, depth, parent, branch, open: shown });
      if (shown) walk(node.children!, depth + 1, node.id);
    }
  };
  walk(nodes, 0, null);
  return out;
}

/** The ids of the lines above the one that picks `pick`, outermost first, or `null` where none picks it. */
export function wayTo(nodes: readonly TreeNode[], pick: string): string[] | null {
  for (const node of nodes) {
    if (node.pick === pick) return [];
    if (node.children) {
      const below = wayTo(node.children, pick);
      if (below) return [node.id, ...below];
    }
  }
  return null;
}

/** The line that picks `pick`, among those showing. */
export function lineOf(lines: readonly TreeLine[], pick: string | null): TreeLine | undefined {
  return pick === null ? undefined : lines.find((line) => line.node.pick === pick);
}

/** What a key does on a line: move to another line, open or shut one, choose one; nothing for other keys. */
export type TreeMove = { focus: string } | { toggle: string; to: boolean } | { choose: string } | null;

export function treeKey(lines: readonly TreeLine[], at: string, key: string): TreeMove {
  const index = lines.findIndex((line) => line.node.id === at);
  const line = lines[index];
  if (!line) return lines[0] ? { focus: lines[0].node.id } : null;
  switch (key) {
    case 'ArrowDown':
      return lines[index + 1] ? { focus: lines[index + 1]!.node.id } : null;
    case 'ArrowUp':
      return lines[index - 1] ? { focus: lines[index - 1]!.node.id } : null;
    case 'Home':
      return { focus: lines[0]!.node.id };
    case 'End':
      return { focus: lines.at(-1)!.node.id };
    case 'ArrowRight':
      if (line.branch && !line.open) return { toggle: line.node.id, to: true };
      return line.branch && lines[index + 1] ? { focus: lines[index + 1]!.node.id } : null;
    case 'ArrowLeft':
      if (line.branch && line.open) return { toggle: line.node.id, to: false };
      return line.parent ? { focus: line.parent } : null;
    case 'Enter':
    case ' ':
      return line.node.pick ? { choose: line.node.id } : line.branch ? { toggle: line.node.id, to: !line.open } : null;
    default:
      return null;
  }
}

/** The words typed in a search, in small letters (gap 99): a line is found by every one of them, in any order. */
export const wordsOf = (typed: string): string[] => typed.toLowerCase().split(/\s+/).filter(Boolean);

/** Whether `name` says every word asked, each anywhere in it. */
export const saysEvery = (name: string, words: readonly string[]): boolean => {
  const said = name.toLowerCase();
  return words.every((one) => said.includes(one));
};

/**
 * A name cut where the words of a search are found in it, each piece said found or not, so a line can mark what it was
 * found by: every word typed, case aside, each wherever it stands; the pieces put together are the name as it was.
 */
export function foundIn(name: string, typed: string): { text: string; found: boolean }[] {
  const words = wordsOf(typed);
  if (!words.length || !name) return [{ text: name, found: false }];
  const lower = name.toLowerCase();
  const marked = new Array<boolean>(name.length).fill(false);
  for (const word of words) for (let at = lower.indexOf(word); at >= 0; at = lower.indexOf(word, at + 1)) marked.fill(true, at, at + word.length);
  const pieces: { text: string; found: boolean }[] = [];
  for (let at = 0; at < name.length; at += 1) {
    const last = pieces[pieces.length - 1];
    if (last && last.found === marked[at]) last.text += name[at];
    else pieces.push({ text: name[at]!, found: marked[at]! });
  }
  return pieces;
}

/** What a searched list says where nothing in it says what was typed, as Mythwright's side panels say it. */
export const nothingSaid = (typed: string): string => `Nothing listed here says “${typed.trim()}”.`;

/** The words of the line offering the search of everything: quoted, cut at `most` letters with an ellipsis. */
export function everywhereWords(typed: string, most = 60): string {
  const said = typed.trim();
  const letters = [...said];
  return `“${letters.length > most ? `${letters.slice(0, most).join('').trimEnd()}…` : said}”`;
}
