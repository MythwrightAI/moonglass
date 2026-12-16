// The list of parts searched in a person's words (moonglass-158, decision 0180), pure: which parts do what is asked, the
// best first, those ready as a panel before those to make one of; and none where none does, which is an answer too. The
// list is `docs/parts.json`, written from the code by `scripts/parts.mjs`.

/** An option of a part, or what it tells the app. */
export interface PartOption {
  name: string;
  type: string;
  needed?: true;
  says?: string;
}

/** A part of the kit, as the list has it. */
export interface Part {
  name: string;
  /** What it is for, in a line. */
  for: string;
  /** What else is said of it. */
  more?: string;
  /** Ready as a whole panel once it is given its data. */
  panel?: true;
  /** The heading it is written under in `docs/parts.md`. */
  under?: string;
  file: string;
  given: readonly PartOption[];
  /** What it tells the app: `onChange` and the like. */
  gives: readonly PartOption[];
  /** The few lines that use it. */
  use: string;
  picture?: string;
}

/** Words that say nothing of what is wanted. */
const EMPTY = new Set('a an and any are as at be by can could do for from get give has have how i if in into is it its let like make me my need of on one or our show shows shown so some something that the their them then there they thing things this those to up us use user users want wants we what when where which who will with would you your panel widget view component app editor ui person people'.split(' '));

/** Words people ask by, and the ones the list says. */
const ALIKE: Readonly<Record<string, string>> = { grid: 'table', spreadsheet: 'table', picture: 'picture', image: 'picture', photo: 'picture', kanban: 'board', modal: 'dialog', popup: 'dialog', notification: 'notice', toast: 'notice', sidebar: 'side', hierarchy: 'tree', network: 'graph', node: 'graph', emoticon: 'emoji', hotkey: 'shortcut', keybinding: 'shortcut', preference: 'setting', option: 'option', calender: 'calendar', schedule: 'calendar', chat: 'message', conversation: 'discussion', theme: 'theme', colour: 'colour', color: 'colour', diff: 'difference', compare: 'difference', changed: 'difference', metric: 'figure', kpi: 'figure', number: 'figure', stat: 'figure', upload: 'file', attachment: 'file', search: 'find', filter: 'filter', todo: 'step', checklist: 'step', progress: 'step', disk: 'room', space: 'room', storage: 'room', wizard: 'step', onboarding: 'tour', walkthrough: 'tour', annotate: 'comment', annotation: 'comment', menu: 'menu', dropdown: 'option', select: 'choose', pick: 'choose', chosen: 'choose', choice: 'choose', timeline: 'time', chart: 'chart', plot: 'chart', graphing: 'chart', terminal: 'log', console: 'log' };

/** A word as it is compared: small, without its ending, and the list's own word for it. */
export function stemmed(word: string): string {
  const small = word.toLowerCase();
  const known = ALIKE[small] ?? ALIKE[small.replace(/s$/, '')];
  if (known) return known === small ? stem(small) : stem(known);
  return stem(small);
}

function stem(word: string): string {
  let one = word;
  if (one.length > 4) one = one.replace(/ies$/, 'y').replace(/(ss|sh|ch|x)es$/, '$1');
  if (one.length > 3) one = one.replace(/([^s])s$/, '$1');
  if (one.length > 5) one = one.replace(/(ing|ed|er)$/, '');
  return one.replace(/([bdfglmnprt])\1$/, '$1').replace(/e$/, '');
}

/** What is asked, as the words that count, each once. */
export function askedWords(said: string): string[] {
  const all = said.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().match(/[a-z0-9]+/g) ?? [];
  return [...new Set(all.filter((one) => one.length > 1 && !EMPTY.has(one)).map(stemmed))];
}

/** How much a word found in each place counts. */
const PLACES: readonly [(one: Part) => string, number][] = [
  [(one) => one.name, 3],
  [(one) => one.for, 3],
  [(one) => one.under ?? '', 2],
  [(one) => one.more ?? '', 1.5],
  [(one) => [...one.given, ...one.gives].map((each) => `${each.name} ${each.says ?? ''}`).join(' '), 1],
];

/** A part does what is asked where it has at least this share of it, the rarer words counting more. */
const ENOUGH = 0.5;

/** The parts that do what is asked in a person's words, the best first, at most `most`; none where none does. */
export function findParts(parts: readonly Part[], asked: string, most = 5): Part[] {
  const wanted = askedWords(asked);
  if (!wanted.length) return [];
  const read = parts.map((one) => PLACES.map(([of, counts]) => ({ words: new Set(askedWords(of(one))), counts })));
  const rare = wanted.map((word) => Math.log(1 + parts.length / (1 + read.filter((places) => places.some((place) => place.words.has(word))).length)));
  const whole = rare.reduce((sum, one) => sum + one, 0) * 3;
  return parts
    .map((part, i) => {
      const [places, found] = [read[i]!, (word: string) => (place: { words: Set<string>; counts: number }) => (place.words.has(word) ? place.counts : 0)];
      // How much of what is asked it does, by where it says each word best; and how much it speaks of it, to put them in order.
      const does = wanted.reduce((sum, word, k) => sum + rare[k]! * Math.max(0, ...places.map(found(word))), 0) / whole;
      const speaks = wanted.reduce((sum, word, k) => sum + rare[k]! * places.map(found(word)).reduce((a, b) => a + b, 0), 0) / whole;
      return { part, does, order: does + speaks + (part.panel ? 0.2 : 0) };
    })
    .filter((one) => one.does >= ENOUGH)
    .sort((a, b) => b.order - a.order || (a.part.name < b.part.name ? -1 : 1))
    .slice(0, most)
    .map((one) => one.part);
}
