// The search of everything (decision 0043): one box that asks every searcher the app registered (`app.searches`),
// its words read into words, "phrases" and filters typed among them (`kind:part`, `after:today`), each filter shown
// as a chip under the box and offered as it is typed, a filter that cannot be said in a sentence. What is found comes
// grouped by searcher, the arrows go through it and Enter opens it. Opened by "Search everything" (Ctrl+Shift+F).
//
//   app.searches.add({ id: 'orders', name: 'Orders', filters, find: (asked) => orders.filter(…).map(…) });
//   <SearchEverything app={app} />

import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { MoonGlass } from '../core/app.ts';
import type { Asked, FilterSpec, Found } from '../core/finding.ts';
import { filterOffers, readSearch } from '../core/finding.ts';
import { keepFocus, Presence } from './presence.tsx';
import { useHeard } from './workbench.tsx';

const todayOf = () => new Date().toISOString().slice(0, 10);

export function SearchEverything({ app, today }: { app: MoonGlass; today?: string }) {
  useHeard((heard) => app.searches.listen(heard));
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const [caret, setCaret] = useState(0);
  const [groups, setGroups] = useState<{ id: string; name: string; found: readonly Found[] }[]>([]);
  const [at, setAt] = useState(0);
  const [offerAt, setOfferAt] = useState(0);
  const field = useRef<HTMLInputElement>(null);
  const before = useRef<Element | null>(null);
  const asking = useRef(0);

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
    return () => {
      removeCommand();
      removeKeys();
    };
  }, []);
  useLayoutEffect(() => {
    if (open) field.current?.focus();
  }, [open]);

  const searchers = app.searches.list();
  const filters: FilterSpec[] = [];
  for (const one of searchers) for (const spec of one.filters ?? []) if (!filters.some((each) => each.key === spec.key)) filters.push(spec);
  const asked: Asked = readSearch(typed, filters, today ?? todayOf());
  const offers = filterOffers(typed, caret, filters).slice(0, 8);
  const found = groups.flatMap((group) => group.found);
  const chosen = Math.min(at, Math.max(0, found.length - 1));

  // Every searcher asked again as the words change; an answer to words since changed is let go.
  useEffect(() => {
    if (!open) return;
    const round = ++asking.current;
    const nothing = !asked.words.length && !asked.phrases.length && !asked.filters.length;
    if (nothing) return setGroups([]);
    void Promise.all(searchers.map(async (one) => ({ id: one.id, name: one.name, found: await Promise.resolve(one.find(asked)).catch(() => [] as Found[]) }))).then((all) => {
      if (round === asking.current) setGroups(all.filter((group) => group.found.length));
    });
  }, [typed, open, searchers.length]);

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
