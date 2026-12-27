import { effective, fits, isListed, keysSaid, type Binding, type Command } from './commands.ts';

type Row = { name: string; keys: readonly string[] };
export type ShortcutGroup = { title: string; rows: readonly Row[] };

/** Group live bindings first, so a search for a key only finds places where it works. */
export function shortcutGroups(
  commands: readonly Command[],
  bindings: readonly Binding[],
  title: (context: string) => string,
  mac: boolean,
  query: string,
  { order = [], unbound = true, more = [] }: { order?: readonly string[]; unbound?: boolean; more?: readonly ShortcutGroup[] },
): ShortcutGroup[] {
  const asked = query.trim();
  const matches = ({ name, keys }: Row) =>
    !asked || fits(name, asked) >= 0 || keys.some(key => key.toLowerCase().includes(asked.toLowerCase()));

  const places = new Map<string, Map<string, string[]>>();
  for (const { command, context, keys } of effective(bindings)) {
    if (command === null) continue;
    const byContext = places.get(command) ?? new Map<string, string[]>();
    const choices = byContext.get(context) ?? [];
    choices.push(keysSaid(keys, mac));
    byContext.set(context, choices);
    places.set(command, byContext);
  }

  const groups = new Map<string, Row[]>();
  const without: Row[] = [];
  for (const command of commands) {
    if (!isListed(command) || command.shown?.() === false) continue;
    const byContext = places.get(command.id);
    const name = command.name;
    if (!byContext) {
      if (unbound && matches({ name, keys: [] })) without.push({ name, keys: [] });
      continue;
    }
    for (const [context, keys] of byContext) {
      if (!matches({ name, keys })) continue;
      const rows = groups.get(context) ?? [];
      rows.push({ name, keys });
      groups.set(context, rows);
    }
  }

  const priority = [...order, 'anywhere'];
  const rank = (id: string) => priority.includes(id) ? priority.indexOf(id) : priority.length;
  const result = [...groups].sort(([a], [b]) => rank(a) - rank(b) || title(a).localeCompare(title(b)))
    .map(([context, rows]) => ({ title: title(context), rows }));
  if (without.length) {
    const keys = [...(places.get('palette.open')?.values() ?? [])].flat().join(' or ');
    result.push({ title: keys ? `From the palette (${keys})` : 'From the palette', rows: without });
  }
  for (const group of more) {
    const rows = group.rows.filter(matches);
    if (rows.length) result.push({ title: group.title, rows });
  }
  return result;
}
