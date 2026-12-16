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
  /** Everyday words for it, that a person would ask by. */
  also?: string;
  /** What it does not do, where it might be taken to. */
  not?: string;
  /** A piece other parts are made with: found only by its name. */
  helper?: true;
  /** Ready as a whole panel once it is given its data. */
  panel?: true;
  /** No component: a function the app calls, or a thing it has (`app.menus`). */
  code?: 'function' | 'class';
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
const EMPTY = new Set('a an and any are as at be by can could do for from get give has have how i if in into is it its let like make me my need of on one or our show shows shown so some something that the their them then there they thing things this those to up us use user users want wants we what when where which who will with would you your panel widget view component app editor ui person people about after again all already also always another before being both each either else even ever every everybody everything few first he her here him his itself just know made many most much new next no not now off only other our out over own part place put same she somebody someone somewhere such sure take than through together too two under until very was way were whether whole whose within without would yet'.split(' '));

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

/** How much a word found in each place counts: what a part is called and is for, then what else is said of it. */
const PLACES: readonly [(one: Part) => string, number][] = [
  [(one) => one.name, 3],
  [(one) => one.for, 3],
  [(one) => one.also ?? '', 3],
  [(one) => one.under ?? '', 2],
  [(one) => one.more ?? '', 1],
  [(one) => [...one.given, ...one.gives].map((each) => `${each.name} ${each.says ?? ''}`).join(' '), 0.5],
];
/** From here a place says what a part is, and not only something of it. */
const SAYS = 3;

/** A part found: whether it is known to do what was asked, or is only near it, and the asked words it says nothing of. */
export interface Found {
  part: Part;
  does: boolean;
  lacks: string[];
}

/** It does what is asked where it says this much of it, by the words the list knows; near from the second. */
const DOES = 0.75;
const NEAR = 0.25;
/** Nor may more of what was asked than this be words no part knows: a "mixer" is not found by its "audio". */
const UNKNOWN = 0.34;

/**
 * What the list has for something asked in a person's words, the best first, at most `most`: the parts that do it, and
 * those near it where it asks for more than one part is known to do. Words no part knows (a trade's own: bikes, singers)
 * are left out of the count and said back in `lacks`. Empty where nothing is near, which is an answer too.
 */
export function findParts(parts: readonly Part[], asked: string, most = 5): Found[] {
  const called = new Set(asked.match(/[A-Z][a-z]+(?:[A-Z][a-z]+)*/g) ?? []);
  const said = new Map<string, string>();
  for (const word of asked.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().match(/[a-z0-9]+/g) ?? []) for (const stem of askedWords(word)) if (!said.has(stem)) said.set(stem, word);
  const wanted = [...said.keys()];
  const among = parts.filter((one) => !one.helper || called.has(one.name));
  const read = among.map((one) => PLACES.map(([of, counts]) => ({ words: new Set(askedWords(of(one))), counts })));
  const known = wanted.filter((word) => read.some((places) => places.some((place) => place.counts >= SAYS && place.words.has(word))));
  if (!known.length) return [];
  const rare = new Map(known.map((word) => [word, Math.log(1 + among.length / (1 + read.filter((places) => places.some((place) => place.counts >= SAYS && place.words.has(word))).length))]));
  const whole = known.reduce((sum, word) => sum + rare.get(word)!, 0);
  const strange = 1 - known.length / wanted.length;
  const found = among.map((part, i) => {
    const says = new Map(known.map((word) => [word, Math.max(0, ...read[i]!.map((place) => (place.words.has(word) ? place.counts : 0)))]));
    const speaks = known.reduce((sum, word) => sum + rare.get(word)! * read[i]!.reduce((all, place) => all + (place.words.has(word) ? place.counts : 0), 0), 0);
    const share = known.reduce((sum, word) => sum + (rare.get(word)! * says.get(word)!) / SAYS, 0) / whole;
    const main = known.some((word) => says.get(word)! >= SAYS);
    const lacks = wanted.filter((word) => (says.get(word) ?? 0) < 2).map((word) => said.get(word)!);
    return { part, share: main ? share : 0, order: share + speaks / whole / 12 + (part.panel ? 0.05 : 0) + (called.has(part.name) ? 2 : 0), lacks };
  });
  const best = Math.max(...found.map((one) => one.share));
  return found
    .filter((one) => one.share >= NEAR && one.share >= best / 2)
    .sort((a, b) => b.order - a.order || (a.part.name < b.part.name ? -1 : 1))
    .slice(0, most)
    .map(({ part, share, lacks }) => ({ part, does: share >= DOES && strange <= UNKNOWN, lacks }));
}
