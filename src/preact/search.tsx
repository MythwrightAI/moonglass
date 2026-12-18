// The search of everything (decision 0043): one box that asks every searcher the app registered (`app.searches`),
// its words read into words, "phrases" and filters typed among them (`kind:part`, `after:today`), each filter shown
// as a chip under the box and offered as it is typed, a filter that cannot be said in a sentence. What is found comes
// grouped by searcher, the arrows go through it and Enter opens it. Opened by "Search everything" (Ctrl+Shift+F).
//
//   app.searches.add({ id: 'orders', name: 'Orders', filters, find: (asked) => orders.filter(…).map(…) });
//   <SearchEverything app={app} />
//
// The same search placed in a page (`SearchInPage`, decision 0078): its box on the page, and what it finds listed under
// it as words are typed, each with its kind, its title, where it is and its words with what was asked marked.

import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { MoonGlass } from '../core/app.ts';
import type { Asked, FilterSpec, Found } from '../core/finding.ts';
import { filterOffers, foundCount, markedFound, readSearch } from '../core/finding.ts';
import { Badge } from './panel.tsx';
import { keepFocus, Presence } from './presence.tsx';
import { useHeard } from './workbench.tsx';

const todayOf = () => new Date().toISOString().slice(0, 10);

/** Every searcher the app registered, asked as the words change while `active`: the filters they take, what was asked
 *  and offered, and what each found; an answer to words since changed is let go. */
function useFinding(app: MoonGlass, typed: string, caret: number, active: boolean, today?: string) {
  useHeard((heard) => app.searches.listen(heard));
  const [groups, setGroups] = useState<{ id: string; name: string; found: readonly Found[] }[]>([]);
  const asking = useRef(0);
  const searchers = app.searches.list();
  const filters: FilterSpec[] = [];
  for (const one of searchers) for (const spec of one.filters ?? []) if (!filters.some((each) => each.key === spec.key)) filters.push(spec);
  const asked: Asked = readSearch(typed, filters, today ?? todayOf());
  const offers = filterOffers(typed, caret, filters).slice(0, 8);
  useEffect(() => {
    if (!active) return;
    const round = ++asking.current;
    const nothing = !asked.words.length && !asked.phrases.length && !asked.filters.length;
    if (nothing) return setGroups([]);
    void Promise.all(searchers.map(async (one) => ({ id: one.id, name: one.name, found: await Promise.resolve(one.find(asked)).catch(() => [] as Found[]) }))).then((all) => {
      if (round === asking.current) setGroups(all.filter((group) => group.found.length));
    });
  }, [typed, active, searchers.length]);
  return { filters, asked, offers, groups, setGroups, found: groups.flatMap((group) => group.found) };
}

/** What opens each app's search of everything with words written in it, while one is drawn. */
const openers = new WeakMap<MoonGlass, (words: string) => void>();

/** Opens the search of everything with `words` written (gap 99: an outline's search handed on); false where none is drawn. */
export function searchEverything(app: MoonGlass, words: string): boolean {
  const open = openers.get(app);
  if (!open) return false;
  open(words);
  return true;
}

/**
 * A search of the whole app at once, whatever it lets be found, grouped, with filters typed among the words
 * (Ctrl+Shift+F).
 * @also global search, find anything
 */
export function SearchEverything({ app, today }: { app: MoonGlass; today?: string }) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const [caret, setCaret] = useState(0);
  const [at, setAt] = useState(0);
  const [offerAt, setOfferAt] = useState(0);
  const field = useRef<HTMLInputElement>(null);
  const before = useRef<Element | null>(null);
  const { filters, asked, offers, groups, setGroups, found } = useFinding(app, typed, caret, open, today);

  useEffect(() => {
    const removeCommand = app.commands.add({
      id: 'search.everything',
      name: 'Search everything',
      run: () => {
        before.current = document.activeElement;
        setTyped('');
        setGroups([]);
        setAt(0);
        setOpen(true);
      },
    });
    const removeKeys = app.keymaps.add({ id: 'moonglass.search', bindings: [{ keys: 'mod+shift+f', command: 'search.everything', context: 'anywhere', layer: 'builtin' }] });
    const opener = (words: string) => {
      before.current = document.activeElement;
      setTyped(words);
      setCaret(words.length);
      setGroups([]);
      setAt(0);
      setOpen(true);
    };
    openers.set(app, opener);
    return () => {
      if (openers.get(app) === opener) openers.delete(app);
      removeCommand();
      removeKeys();
    };
  }, []);
  useLayoutEffect(() => {
    if (open) field.current?.focus();
  }, [open]);

  const chosen = Math.min(at, Math.max(0, found.length - 1));

  const shut = () => {
    setOpen(false);
    (before.current as HTMLElement | null)?.focus?.();
  };
  const take = (offer: { insert: string; start: number }) => {
    const next = typed.slice(0, offer.start) + offer.insert + typed.slice(caret).replace(/^\S*/, '');
    setTyped(next);
    const to = offer.start + offer.insert.length;
    setCaret(to);
    setOfferAt(0);
    placeCaret.current = to;
  };
  // The caret put after what was taken as the box is drawn again, before another key is heard.
  const placeCaret = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (placeCaret.current === null) return;
    field.current?.setSelectionRange(placeCaret.current, placeCaret.current);
    placeCaret.current = null;
  });
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      shut();
    } else if (offers.length && (event.key === 'Tab' || (event.key === 'Enter' && !found.length))) {
      event.preventDefault();
      take(offers[Math.min(offerAt, offers.length - 1)]!);
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      if (offers.length && !found.length) setOfferAt((offerAt + step + offers.length) % offers.length);
      else setAt((chosen + step + found.length) % Math.max(1, found.length));
    } else if (event.key === 'Enter' && found[chosen]) {
      event.preventDefault();
      const one = found[chosen];
      shut();
      requestAnimationFrame(() => one.open());
    }
  };
  const nameOf = (key: string) => filters.find((one) => one.key === key)?.name ?? key;
  let index = -1;

  return (
    <Presence show={open} kind="fade">
      <div class="mg-scrim" onPointerDown={(event) => event.target === event.currentTarget && shut()} onMouseDown={keepFocus}>
        <Presence show={open} kind="pop">
          <div class="mg-palette mg-search-all" role="dialog" aria-modal="true" aria-label="Search everything">
            <input
              spellcheck={false}
              ref={field}
              class="mg-palette-field"
              placeholder={`Search everything${filters.length ? `: ${filters.slice(0, 3).map((one) => `${one.key}:`).join(' ')}…` : ''}`}
              value={typed}
              role="combobox"
              aria-expanded="true"
              aria-controls="mg-search-found"
              aria-activedescendant={found[chosen] ? `found-${chosen}` : undefined}
              onInput={(event) => {
                setTyped(event.currentTarget.value);
                setCaret(event.currentTarget.selectionStart ?? event.currentTarget.value.length);
                setAt(0);
                setOfferAt(0);
              }}
              onKeyUp={(event) => setCaret(event.currentTarget.selectionStart ?? 0)}
              onKeyDown={onKeyDown}
            />
            {(asked.filters.length > 0 || asked.problems.length > 0) && (
              <div class="mg-search-filters">
                {asked.filters.map((one) => (
                  <span key={`${one.key}:${one.value}`} class="mg-views-chip mg-search-chip">
                    {nameOf(one.key)}: {one.value}
                  </span>
                ))}
                {asked.problems.map((one) => (
                  <span key={one} class="mg-search-problem" role="alert">
                    {one}
                  </span>
                ))}
              </div>
            )}
            {offers.length > 0 && (
              <ul class="mg-search-offers" role="listbox" aria-label="Filters">
                {offers.map((one, i) => (
                  <li key={one.label} role="option" aria-selected={i === offerAt} onPointerDown={(event) => (event.preventDefault(), take(one))}>
                    {one.label}
                  </li>
                ))}
              </ul>
            )}
            <ul class="mg-palette-list" id="mg-search-found" role="listbox" aria-label="Found">
              {groups.map((group) => [
                <li key={`heading-${group.id}`} role="presentation" class="mg-palette-heading">
                  {group.name} · {group.found.length}
                </li>,
                ...group.found.map((one) => {
                  index += 1;
                  const mine = index;
                  return (
                    <li key={`${group.id}-${one.id}`} id={`found-${mine}`} role="option" aria-selected={mine === chosen} onPointerMove={() => mine !== chosen && setAt(mine)} onClick={() => (shut(), requestAnimationFrame(() => one.open()))}>
                      <span>{one.title}</span>
                      {one.said && <span class="mg-search-said">{one.said}</span>}
                    </li>
                  );
                }),
              ])}
              {typed.trim() && !found.length && !offers.length && <li class="mg-palette-none">Nothing is found for that.</li>}
            </ul>
          </div>
        </Presence>
      </div>
    </Presence>
  );
}

/**
 * A search placed in a page, what it finds listed under it as words are typed. The search of everything placed in a
 * page (decision 0078, gap 27): a box on the page, and under it, once words are typed, how many were found and each
 * thing found (its kind, its title in bold, where it is, its words with what was asked marked). ↑ and ↓ go through
 * them, Enter opens one, Tab takes a filter offered, Esc empties the box.
 */
export function SearchInPage({ app, today, label = 'Search everything', placeholder = 'Search everything' }: { app: MoonGlass; today?: string; label?: string; placeholder?: string }) {
  const [typed, setTyped] = useState('');
  const [caret, setCaret] = useState(0);
  const [at, setAt] = useState(0);
  const [offerAt, setOfferAt] = useState(0);
  const { asked, offers, found } = useFinding(app, typed, caret, true, today);
  const chosen = Math.min(at, Math.max(0, found.length - 1));
  const shown = typed.trim() !== '';
  const list = useRef(`mg-found-${Math.random().toString(36).slice(2, 8)}`);
  const take = (offer: { insert: string; start: number }) => {
    setTyped(typed.slice(0, offer.start) + offer.insert + typed.slice(caret).replace(/^\S*/, ''));
    setCaret(offer.start + offer.insert.length);
    setOfferAt(0);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && typed) {
      event.preventDefault();
      event.stopPropagation();
      setTyped('');
    } else if (offers.length && (event.key === 'Tab' || (event.key === 'Enter' && !found.length))) {
      event.preventDefault();
      take(offers[Math.min(offerAt, offers.length - 1)]!);
    } else if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && (found.length || offers.length)) {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      if (offers.length && !found.length) setOfferAt((offerAt + step + offers.length) % offers.length);
      else setAt((chosen + step + found.length) % found.length);
    } else if (event.key === 'Enter' && found[chosen]) {
      event.preventDefault();
      found[chosen].open();
    }
  };
  // Each line by what it is, and not by its place: what is found comes a source at a time, and a press on one lasts.
  const seen = new Map<string, number>();
  const keys = found.map((one) => {
    const times = (seen.get(one.id) ?? 0) + 1;
    seen.set(one.id, times);
    return times > 1 ? `${one.id}-${times}` : one.id;
  });
  const words = (text: string) => markedFound(text, asked).map((piece, i) => (piece.marked ? <mark key={i}>{piece.text}</mark> : piece.text));
  return (
    <div class="mg-search-page">
      <input
        spellcheck={false}
        class="mg-input mg-search-page-box"
        aria-label={label}
        placeholder={placeholder}
        value={typed}
        role="combobox"
        aria-expanded={shown}
        aria-controls={list.current}
        aria-activedescendant={shown && found[chosen] ? `${list.current}-${chosen}` : undefined}
        onInput={(event) => {
          setTyped(event.currentTarget.value);
          setCaret(event.currentTarget.selectionStart ?? event.currentTarget.value.length);
          setAt(0);
          setOfferAt(0);
        }}
        onKeyUp={(event) => setCaret(event.currentTarget.selectionStart ?? 0)}
        onKeyDown={onKeyDown}
      />
      {shown && offers.length > 0 && (
        <ul class="mg-search-offers" role="listbox" aria-label="Filters">
          {offers.map((one, i) => (
            <li key={one.label} role="option" aria-selected={i === offerAt} onPointerDown={(event) => (event.preventDefault(), take(one))}>
              {one.label}
            </li>
          ))}
        </ul>
      )}
      {shown && (
        <div class="mg-search-page-found" id={list.current} role="listbox" aria-label="Found">
          <div class="mg-search-page-count" aria-live="polite">
            {foundCount(found.length)}
          </div>
          {asked.problems.map((one) => (
            <div key={one} class="mg-search-problem" role="alert">
              {one}
            </div>
          ))}
          {found.map((one, i) => (
            <button key={keys[i]} id={`${list.current}-${i}`} type="button" class="mg-search-page-hit" role="option" aria-selected={i === chosen} tabIndex={-1} onPointerMove={() => i !== chosen && setAt(i)} onClick={() => one.open()}>
              <span class="mg-search-page-top">
                {one.kind && <Badge dot={false}>{one.kind}</Badge>}
                <strong class="mg-search-page-title">{words(one.title)}</strong>
                {one.where && <span class="mg-search-page-where">{one.where}</span>}
              </span>
              {one.said && <span class="mg-search-page-said">{words(one.said)}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
