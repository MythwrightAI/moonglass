// What is used of a whole, and freeing some of it (moonglass-138): a bar in parts, a breakdown of lines that open, and a
// list to tick with what each costs to make again, each usable alone, and `StorageSection`, the three as a settings
// section. The same parts serve memory, graphics memory or a plan's limits. The figures are the app's and so is the
// freeing: the kit draws them, sums what is ticked and says how it goes. Every part of the bar is named beside its figure
// and stands in the same order, so nothing is told by a colour alone. The rules are `src/core/amounts.ts`.
//
//   <StorageSection title="Storage" total={disk} parts={parts} kept={kept} counted={counted} onCount={count}
//     offers={offers} freeing={freeing} onFree={free} />

import type { ComponentChildren } from 'preact';
import { useEffect, useId, useRef, useState } from 'preact/hooks';
import type { AmountPart, AmountSaid, Counted, FreeOffer, Freeing, Kept, KeptSort } from '../core/amounts.ts';
import { agoSaid, bySort, bytesSaid, freedBy, keptLines, levelOf, sharesOf, SORTS_SAID } from '../core/amounts.ts';
import { treeKey } from '../core/tree.ts';
import { SmallHeading } from './panel.tsx';
import { Presence } from './presence.tsx';

export interface AmountBarProps {
  /** What it is of, said to a screen reader: "This computer's disk". */
  label: string;
  parts: readonly AmountPart[];
  /** The whole, or null where nothing limits it: then the parts fill the bar. */
  total: number | null;
  /** From how much of the whole it is near full (0.9). */
  warnAt?: number;
  /** What is said where it is near full, and full: the app's words. */
  nearSaid?: ComponentChildren;
  fullSaid?: ComponentChildren;
  said?: AmountSaid;
}

/**
 * How much of a whole is used, as a bar in named parts with the room left: a disk, memory or a plan's limit. The
 * bar in parts, and under it each part's name and amount, and the room left.
 * @also progress bar, quota, usage, capacity, budget
 */
export function AmountBar({ label, parts, total, warnAt, nearSaid = 'Nearly full.', fullSaid = 'Full.', said = bytesSaid }: AmountBarProps) {
  const { shares, used, left } = sharesOf(parts, total);
  const level = levelOf(used, total, warnAt);
  const [over, setOver] = useState<string | null>(null);
  return (
    <div class="mg-amount" data-level={level}>
      <p class="mg-amount-head">
        <strong>{said(used)}</strong> {total === null ? 'used' : `of ${said(total)} used`}
        {level !== 'room' && (
          <span class="mg-amount-warn" role="status">
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <path d="M8 2.5 14.5 13.5H1.5zM8 6.5v3.5M8 11.8v.4" />
            </svg>
            {level === 'full' ? fullSaid : nearSaid}
          </span>
        )}
      </p>
      <div class="mg-amount-bar" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={total ?? used} aria-valuenow={used} aria-valuetext={`${said(used)}${total === null ? '' : ` of ${said(total)}`} used${left === null ? '' : `, ${said(left)} left`}`}>
        {shares.map((one) => (
          <span key={one.id} class="mg-amount-part" data-hue={one.hue ?? undefined} data-over={over === one.id || undefined} style={{ width: `${one.share * 100}%` }} onPointerEnter={() => setOver(one.id)} onPointerLeave={() => setOver(null)} />
        ))}
      </div>
      <ul class="mg-amount-key" aria-label={`${label}, part by part`}>
        {shares.map((one) => (
          <li key={one.id} data-over={over === one.id || undefined} onPointerEnter={() => setOver(one.id)} onPointerLeave={() => setOver(null)}>
            <span class="mg-amount-swatch" data-hue={one.hue ?? undefined} aria-hidden="true" />
            <span class="mg-amount-name">{one.name}</span>
            <span class="mg-amount-figure">{said(one.amount)}</span>
          </li>
        ))}
        {left !== null && (
          <li class="is-left">
            <span class="mg-amount-swatch" aria-hidden="true" />
            <span class="mg-amount-name">Free</span>
            <span class="mg-amount-figure">{said(left)}</span>
          </li>
        )}
      </ul>
    </div>
  );
}

export interface BreakdownProps {
  label: string;
  kept: readonly Kept[];
  /** The sorts' headings in the app's words; the kit's where none is given. */
  sorts?: Partial<Record<KeptSort, string>>;
  /** Lines open at first. */
  open?: readonly string[];
  said?: AmountSaid;
}

/**
 * What takes the room, line by line, the largest first, each opening to what it is made of. What takes the room,
 * line by line, the largest first: a line that opens is what it is made of. ↑ ↓ → ← as any tree.
 * @also usage by item, sizes, budget
 */
export function Breakdown({ label, kept, sorts, open: first = [], said = bytesSaid }: BreakdownProps) {
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set(first));
  const id = useId();
  return (
    <div class="mg-breakdown">
      {bySort(kept).map((group) => {
        const heading = group.sort && `${id}-${group.sort}`;
        return (
          <section key={group.sort ?? ''}>
            {group.sort && (
              <div class="mg-breakdown-head" id={heading!}>
                <SmallHeading level={4}>{sorts?.[group.sort] ?? SORTS_SAID[group.sort]}</SmallHeading>
                <span class="mg-amount-figure">{said(group.amount)}</span>
              </div>
            )}
            <BreakdownTree label={label} labelledBy={heading ?? undefined} kept={group.kept} open={open} onOpen={setOpen} said={said} />
          </section>
        );
      })}
    </div>
  );
}

function BreakdownTree({ label, labelledBy, kept, open, onOpen, said }: { label: string; labelledBy?: string; kept: readonly Kept[]; open: ReadonlySet<string>; onOpen: (open: ReadonlySet<string>) => void; said: AmountSaid }) {
  const box = useRef<HTMLUListElement>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const lines = keptLines(kept, open);
  const most = Math.max(1, ...lines.filter((one) => one.depth === 0).map((one) => one.amount));
  const at = lines.some((one) => one.node.id === cursor) ? cursor! : lines[0]?.node.id;
  const turn = (line: string, to: boolean) => {
    const next = new Set(open);
    if (to) next.add(line);
    else next.delete(line);
    onOpen(next);
  };
  const keys = (event: KeyboardEvent) => {
    if (!at || event.altKey || event.ctrlKey || event.metaKey) return;
    const here = lines.find((one) => one.node.id === at);
    const move = (event.key === 'Enter' || event.key === ' ') && here?.branch ? { toggle: at, to: !here.open } : treeKey(lines, at, event.key);
    if (!move || 'choose' in move) return;
    event.preventDefault();
    event.stopPropagation();
    if ('toggle' in move) return turn(move.toggle, move.to);
    setCursor(move.focus);
    box.current?.querySelector<HTMLElement>(`[data-line="${CSS.escape(move.focus)}"]`)?.focus();
  };
  return (
    <ul ref={box} class="mg-breakdown-lines" role="tree" aria-label={labelledBy ? undefined : label} aria-labelledby={labelledBy} onKeyDown={keys}>
      {lines.map((line) => (
        <li
          key={line.node.id}
          role="treeitem"
          class="mg-breakdown-line"
          data-line={line.node.id}
          aria-level={line.depth + 1}
          aria-expanded={line.branch ? line.open : undefined}
          tabIndex={line.node.id === at ? 0 : -1}
          style={{ '--mg-breakdown-depth': String(line.depth) }}
          onClick={() => (setCursor(line.node.id), line.branch && turn(line.node.id, !line.open))}
          onFocus={() => setCursor(line.node.id)}
        >
          <span class={`mg-twist${line.branch ? '' : ' mg-twist-none'}${line.open ? ' mg-twist-open' : ''}`} aria-hidden="true" />
          <span class="mg-breakdown-name">
            <span>{line.node.name}</span>
            {line.kept.said && <span class="mg-breakdown-said">{line.kept.said}</span>}
          </span>
          <span class="mg-breakdown-track" aria-hidden="true">
            <span style={{ width: `${Math.min(100, (line.amount / most) * 100)}%` }} />
          </span>
          <span class="mg-amount-figure">{said(line.amount)}</span>
        </li>
      ))}
    </ul>
  );
}

export interface FreeUpProps {
  offers: readonly FreeOffer[];
  /** The ones ticked are to be freed: the app does it, and says how it goes by `freeing`. */
  onFree: (ids: string[]) => void;
  /** How it goes, or null before it is begun. */
  freeing?: Freeing | null;
  /** Put away: Cancel, and Done once it has gone. */
  onClose?: () => void;
  label?: string;
  /** Said where there is nothing that may be freed. */
  none?: string;
  said?: AmountSaid;
}

/** Free up space: a list to tick with what each frees and costs to make again, then how the freeing goes. */
export function FreeUp({ offers, onFree, freeing = null, onClose, label = 'Free up space', none = 'Nothing here can be freed without losing something of yours.', said = bytesSaid }: FreeUpProps) {
  const [ticked, setTicked] = useState<ReadonlySet<string>>(() => new Set(offers.filter((one) => one.ticked).map((one) => one.id)));
  const sum = freedBy(offers, ticked);
  const going = freeing?.state === 'going';
  const id = useId();
  const turn = (one: string) => {
    const next = new Set(ticked);
    if (!next.delete(one)) next.add(one);
    setTicked(next);
  };
  if (freeing && freeing.state !== 'refused') {
    const share = going && freeing.of ? Math.min(1, (freeing.done ?? 0) / freeing.of) : null;
    return (
      <div class="mg-freeup" role="group" aria-label={label}>
        <p class="mg-freeup-how" role="status">
          {freeing.state === 'done' ? (
            <>
              <strong>{said(freeing.freed)} freed.</strong> {freeing.said}
            </>
          ) : (
            (freeing.said ?? `Freeing ${said(sum)}…`)
          )}
        </p>
        {going && (
          <div class="mg-freeup-going" role="progressbar" aria-label={freeing.said ?? 'Freeing'} aria-valuemin={0} aria-valuemax={100} aria-valuenow={share === null ? undefined : Math.round(share * 100)} data-unknown={share === null || undefined}>
            <span style={share === null ? undefined : { width: `${share * 100}%` }} />
          </div>
        )}
        {freeing.state === 'done' && onClose && (
          <div class="mg-freeup-acts">
            <button type="button" class="mg-control mg-button" onClick={onClose}>
              Done
            </button>
          </div>
        )}
      </div>
    );
  }
  return (
    <div class="mg-freeup" role="group" aria-label={label}>
      {freeing?.state === 'refused' && (
        <p class="mg-freeup-refused" role="alert">
          {freeing.why}
          {freeing.freed ? ` ${said(freeing.freed)} was freed before that.` : ''}
        </p>
      )}
      {offers.length === 0 ? (
        <p class="mg-freeup-how">{none}</p>
      ) : (
        <ul class="mg-freeup-offers">
          {offers.map((one) => (
            <li key={one.id}>
              <label class="mg-freeup-offer">
                <input type="checkbox" checked={ticked.has(one.id)} aria-describedby={one.said ? `${id}-${one.id}` : undefined} onChange={() => turn(one.id)} />
                <span class="mg-freeup-name">{one.name}</span>
                <span class="mg-amount-figure">{said(one.amount)}</span>
                {one.said && (
                  <span class="mg-freeup-said" id={`${id}-${one.id}`}>
                    {one.said}
                  </span>
                )}
              </label>
            </li>
          ))}
        </ul>
      )}
      <div class="mg-freeup-acts">
        <span class="mg-freeup-sum" role="status">
          {offers.length > 0 && (ticked.size ? `${said(sum)} will be freed` : 'Nothing ticked')}
        </span>
        {onClose && (
          <button type="button" class="mg-control mg-button quiet" onClick={onClose}>
            {offers.length ? 'Cancel' : 'Close'}
          </button>
        )}
        {offers.length > 0 && (
          <button type="button" class="mg-control mg-button primary" disabled={sum <= 0} onClick={() => onFree([...ticked])}>
            {sum > 0 ? `Free ${said(sum)}` : 'Free'}
          </button>
        )}
      </div>
    </div>
  );
}

export interface StorageSectionProps {
  /** What is counted, for those who cannot see it, and the bar's name. */
  label?: string;
  total: number | null;
  parts: readonly AmountPart[];
  kept: readonly Kept[];
  counted: Counted;
  /** Count it again, or for the first time. */
  onCount?: () => void;
  offers?: readonly FreeOffer[];
  freeing?: Freeing | null;
  onFree?: (ids: string[]) => void;
  /** The freeing put away, once done or called off: the app gives `freeing` null. */
  onFreed?: () => void;
  sorts?: Partial<Record<KeptSort, string>>;
  warnAt?: number;
  nearSaid?: ComponentChildren;
  fullSaid?: ComponentChildren;
  said?: AmountSaid;
  /** The app's own lines under it (where it is kept). */
  children?: ComponentChildren;
}

/**
 * Storage as a section of an app's settings: the bar, when it was counted, Free up space, and what takes the room.
 * @panel
 * @also disk space, quota, clean up
 */
export function StorageSection({ label = 'Storage', total, parts, kept, counted, onCount, offers, freeing = null, onFree, onFreed, sorts, warnAt, nearSaid, fullSaid, said = bytesSaid, children }: StorageSectionProps) {
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const [, again] = useState(0);
  // "5 min ago" is said again each minute while it shows.
  useEffect(() => {
    if (counted.state !== 'counted') return;
    const timer = setInterval(() => again((n) => n + 1), 60_000);
    return () => clearInterval(timer);
  }, [counted.state]);
  const known = parts.length > 0 || kept.length > 0;
  const shut = () => {
    setOpen(false);
    onFreed?.();
    opener.current?.focus();
  };
  return (
    <div class="mg-storage">
      {known ? <AmountBar label={label} parts={parts} total={total} warnAt={warnAt} nearSaid={nearSaid} fullSaid={fullSaid} said={said} /> : counted.state !== 'failed' && <p class="mg-storage-none">{counted.state === 'counting' ? 'Counting what is kept here…' : counted.state === 'counted' ? 'Nothing is kept here yet.' : 'Not counted yet.'}</p>}
      <div class="mg-storage-acts">
        <span class="mg-storage-when" role="status" data-state={counted.state}>
          {counted.state === 'counting' ? 'Counting…' : counted.state === 'counted' ? `Counted ${agoSaid(counted.at, Date.now())}` : counted.state === 'failed' ? `It could not be counted: ${counted.why}` : ''}
        </span>
        {onCount && counted.state !== 'counting' && (
          <button type="button" class="mg-control mg-button quiet" onClick={onCount}>
            {counted.state === 'counted' ? 'Count again' : counted.state === 'failed' ? 'Try again' : 'Count'}
          </button>
        )}
        {offers && onFree && known && (
          <button ref={opener} type="button" class="mg-control mg-button" aria-expanded={open} onClick={() => (open ? shut() : setOpen(true))}>
            Free up space…
          </button>
        )}
      </div>
      <Presence show={open || Boolean(freeing)} kind="slide-down" distance="6px">
        <div class="mg-storage-free">
          <FreeUp offers={offers ?? []} freeing={freeing} onFree={(ids) => onFree?.(ids)} onClose={shut} said={said} />
        </div>
      </Presence>
      {kept.length > 0 && <Breakdown label={`${label}: what takes the room`} kept={kept} sorts={sorts} said={said} />}
      {children}
    </div>
  );
}
