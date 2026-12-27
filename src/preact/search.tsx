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

import { useResultPress } from './pressedline.ts';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { MoonGlass } from '../core/app.ts';
import type { Asked, FilterSpec, Found } from '../core/finding.ts';
import { useCutEdges } from './cutedges.ts';
import { editSearch, filterOffers, foundCount, markedFound, readSearch, takeOffer } from '../core/finding.ts';
import { trapStep } from '../core/drawer.ts';
import { focusablesIn } from './drawer.tsx';
import { Badge } from './panel.tsx';
import { keepFocus, Presence } from './presence.tsx';
import { useHeard } from './workbench.tsx';

const todayOf = () => new Date().toISOString().slice(0, 10);

/** Every searcher the app registered, asked as the words change while `active`: the filters they take, what was asked
 *  and offered, and what each found; an answer to words since changed is let go. */
function useFinding({ app, today, kinds }: SearchBase & SearchOptions, typed: string, caret: number, active: boolean) {
  useHeard((heard) => app.searches.listen(heard));
  type Group = { id: string; name: string; found: readonly Found[] };
  const [answer, setAnswer] = useState<{ request: object; asked: Asked; groups: Group[] }>();
  const searchers = app.searches.list();
  const filters: FilterSpec[] = [];
  for (const one of searchers) for (const spec of one.filters ?? []) if (!filters.some((each) => each.key === spec.key)) filters.push(spec);
  if (kinds?.length && !filters.some(spec => spec.key === 'kind')) filters.push({ key: 'kind', name: 'Kind', values: kinds.map(one => one.value) });
  const asked: Asked = readSearch(typed, filters, today ?? todayOf());
  const offers = filterOffers(typed, caret, filters).slice(0, 8);
  // Inline kinds can be new objects on each draw. Only the parsed question reaches a searcher.
  const searching = active && !!typed.trim();
  const request = useMemo(() => ({}), [searching, searchers.length, JSON.stringify(asked)]);
  useEffect(() => {
    if (!searching) return setAnswer(undefined);
    if (!asked.words.length && !asked.phrases.length && !asked.filters.length) {
      setAnswer({ request, asked, groups: [] });
      return;
    }
    let current = true;
    void Promise.all(searchers.map(async (one) => ({ id: one.id, name: one.name, found: await Promise.resolve(one.find(asked)).catch(() => [] as Found[]) }))).then((all) => {
      if (current) setAnswer({ request, asked, groups: all.filter(group => group.found.length) });
    });
    return () => { current = false; };
  }, [request]);
  const ready = answer?.request === request;
  const groups = searching && answer ? answer.groups : [];
  return { ready, filters, asked, matched: answer?.asked ?? asked, offers, groups, found: groups.flatMap(group => group.found) };
}

interface SearchBase {
  app: MoonGlass;
  today?: string;
}

interface SearchOptions {
  kinds?: readonly { value: string; name: string }[];
  count?: boolean;
  over?: string;
  foot?: string;
}

function Kinds({ kinds, selected, edit }: { kinds: NonNullable<SearchOptions['kinds']>; selected: string; edit: (value: string) => void }) {
  const row = useRef<HTMLDivElement>(null);
  useCutEdges(row);
  const choices = [{ value: '', name: 'All' }, ...kinds];
  const at = choices.findIndex(one => one.value.toLowerCase() === selected.toLowerCase());
  useLayoutEffect(() => {
    const button = row.current?.children[at];
    if (button && row.current!.scrollWidth > row.current!.clientWidth) button.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [at]);
  return (
    <div ref={row} class="mg-search-kinds" role="group" aria-label="Kind">
      {choices.map(({ value, name }, i) => (
        <button key={value} type="button" aria-pressed={at === i} tabIndex={Math.max(at, 0) === i ? 0 : -1}
          onMouseDown={event => event.preventDefault()} onClick={() => edit(value)}
          onKeyDown={event => {
            const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
            if (!step) return;
            event.preventDefault();
            const next = (i + step + choices.length) % choices.length;
            (row.current!.children[next] as HTMLElement).focus();
            edit(choices[next]!.value);
          }}>{name}</button>
      ))}
    </div>
  );
}

function useControls(options: SearchBase & SearchOptions, active: boolean, escape: 'clear' | 'close') {
  const [typed, setTyped] = useState('');
  const [caret, setCaret] = useState(0);
  const [at, setAt] = useState(0);
  const [offerAt, setOfferAt] = useState(0);
  const result = useFinding(options, typed, caret, active);
  const field = useRef<HTMLInputElement>(null);
  const placeCaret = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (placeCaret.current === null) return;
    field.current?.setSelectionRange(placeCaret.current, placeCaret.current);
    placeCaret.current = null;
  });
  const take = (offer: { insert: string; start: number }) => {
    const next = takeOffer(typed, caret, offer);
    setTyped(next.text);
    setCaret(next.caret);
    setOfferAt(0);
    placeCaret.current = next.caret;
  };
  const { asked, filters, found, ready, offers } = result;
  const { kinds, count, foot, over } = options;
  const edit = (choice: number | string) => {
    const next = editSearch(typed, field.current?.selectionStart ?? typed.length, filters, choice);
    if (typeof choice === 'number') field.current?.focus();
    setTyped(next.text);
    setCaret(next.caret);
    setAt(0);
    setOfferAt(0);
    placeCaret.current = next.caret;
  };
  const selected = asked.filters.find(one => one.key === 'kind')?.value ?? '';
  const counted = count && (ready || found.length > 0);
  const tools = <div class="mg-search-controls">
    {(kinds?.length || counted) ? (
      <div class="mg-search-tools">
        {!!kinds?.length && <Kinds kinds={kinds} selected={selected} edit={edit} />}
        {counted && <span class="mg-search-count" aria-live="polite">{found.length ? foundCount(found.length) : '0 found'}</span>}
      </div>
    ) : null}
    {!!asked.filters.length && <div class="mg-search-filters">
      {asked.filters.map((one, i) => {
        const label = (filters.find(spec => spec.key === one.key)?.name ?? one.key) + ': ' + one.value;
        return <span key={i} class="mg-search-chip"><span>{label}</span>
          <button type="button" aria-label={'Remove ' + label} onMouseDown={event => event.preventDefault()} onClick={() => edit(i)}>×</button>
        </span>;
      })}
    </div>}
    {asked.problems.map((one, i) => <div key={i} class="mg-search-problem" role="alert">{one}</div>)}
    {over && typed.trim() && <div class="mg-search-over">{over}</div>}
  </div>;
  const footer = foot && <div class="mg-overlay-foot"><span>{foot}</span><kbd>Esc</kbd>{escape}</div>;
  const empty = ready && !found.length && !offers.length;
  return { ...result, typed, setTyped, setCaret, at, setAt, offerAt, setOfferAt, field, take, tools, footer, empty };
}

const nothingFound = 'Nothing is found for that.';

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
export function SearchEverything(options: SearchBase & SearchOptions) {
  const { app } = options;
  const [open, setOpen] = useState(false);
  const before = useRef<Element | null>(null);
  const { typed, setTyped, setCaret, at, setAt, offerAt, setOfferAt, field, take, tools, footer, empty, offers, found, filters, groups } = useControls(options, open, 'close');

  useEffect(() => {
    const removeCommand = app.commands.add({
      id: 'search.everything',
      name: 'Search everything',
      run: () => {
        before.current = document.activeElement;
        setTyped('');
        setAt(0);
        setOpen(true);
      },
    });
    const removeKeys = app.keymaps.add({ id: 'moonglass.search', bindings: [{ keys: 'mod+shift+f', command: 'search.everything', context: 'anywhere', layer: 'builtin' }] });
    const opener = (words: string) => {
      before.current = document.activeElement;
      setTyped(words);
      setCaret(words.length);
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

  const results = useResultPress(field, setAt);
  const shut = () => {
    results.clear();
    setOpen(false);
    (before.current as HTMLElement | null)?.focus?.();
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.isComposing) return;
    const place = results.position(chosen);
    if (event.key === 'Escape') {
      event.preventDefault();
      shut();
    } else if (offers.length && ((!event.shiftKey && event.key === 'Tab') || (event.key === 'Enter' && !found.length))) {
      event.preventDefault();
      take(offers[Math.min(offerAt, offers.length - 1)]!);
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      results.clear();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      if (offers.length && !found.length) setOfferAt((offerAt + step + offers.length) % offers.length);
      else setAt((place + step + found.length) % Math.max(1, found.length));
    } else if (event.key === 'Enter' && found[place]) {
      event.preventDefault();
      const one = found[place];
      shut();
      requestAnimationFrame(() => one.open());
    }
  };

  let index = -1;

  return (
    <Presence show={open} kind="fade">
      <div class="mg-scrim" onPointerDown={(event) => event.target === event.currentTarget && shut()} onMouseDown={keepFocus}>
        <Presence show={open} kind="pop">
          <div class="mg-palette mg-search-all" role="dialog" aria-modal="true" aria-label="Search everything" onKeyDown={event => {
            if (event.isComposing || event.defaultPrevented) return;
            if (event.key === 'Escape') shut();
            if (event.key !== 'Tab') return;
            const stops = focusablesIn(event.currentTarget).filter(el => el.tabIndex >= 0);
            const next = trapStep(stops.length, stops.indexOf(document.activeElement as HTMLElement), event.shiftKey);
            if (next === null) return;
            event.preventDefault();
            stops[next]?.focus();
          }}>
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
                results.clear();
                setTyped(event.currentTarget.value);
                setCaret(event.currentTarget.selectionStart ?? event.currentTarget.value.length);
                setAt(0);
                setOfferAt(0);
              }}
              onKeyUp={(event) => setCaret(event.currentTarget.selectionStart ?? 0)}
              onKeyDown={onKeyDown}
            />
            {tools}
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
                    <li key={`${group.id}-${one.id}`} id={`found-${mine}`} role="option" aria-selected={mine === chosen} {...results.option(mine)} onClick={() => (shut(), requestAnimationFrame(() => one.open()))}>
                      <span>{one.title}</span>
                      {options.kinds && one.kind && <Badge dot={false}>{one.kind}</Badge>}
                      {one.said && <span class="mg-search-said">{one.said}</span>}
                    </li>
                  );
                }),
              ])}
              {empty && <li class="mg-palette-none">{nothingFound}</li>}
            </ul>
            {footer}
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
export function SearchInPage(options: SearchBase & SearchOptions & { label?: string; placeholder?: string }) {
  const { label = 'Search everything', placeholder = 'Search everything' } = options;
  const { typed, setTyped, setCaret, at, setAt, offerAt, setOfferAt, field, take, tools, footer, empty, offers, found, matched } = useControls(options, true, 'clear');
  const chosen = Math.min(at, Math.max(0, found.length - 1));
  const shown = typed.trim() !== '';
  const list = useRef(`mg-found-${Math.random().toString(36).slice(2, 8)}`);
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.isComposing) return;
    if (event.key === 'Escape' && typed) {
      event.preventDefault();
      event.stopPropagation();
      setTyped('');
    } else if (offers.length && ((!event.shiftKey && event.key === 'Tab') || (event.key === 'Enter' && !found.length))) {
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
  const words = (text: string) => markedFound(text, matched).map((piece, i) => (piece.marked ? <mark key={i}>{piece.text}</mark> : piece.text));
  return (
    <div class="mg-search-page" onKeyDown={event => {
      if (event.isComposing) return;
      if (event.key === 'Escape' && typed) {
        event.stopPropagation();
        field.current?.focus();
        setTyped('');
      }
    }}>
      <input
        spellcheck={false}
        ref={field}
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
      {tools}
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
          {found.length > 0 && options.count === undefined && <div class="mg-search-page-count" aria-live="polite">{foundCount(found.length)}</div>}
          {empty && <div class="mg-palette-none">{nothingFound}</div>}
          {found.map((one, i) => (
            <button key={keys[i]} id={`${list.current}-${i}`} type="button" class="mg-search-page-hit" role="option" aria-selected={i === chosen} tabIndex={-1} onPointerMove={event => !event.buttons && i !== chosen && setAt(i)} onClick={() => one.open()}>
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
      {shown && footer}
    </div>
  );
}
