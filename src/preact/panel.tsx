// A boxed panel and a status badge (decision 0078, gaps 28 and 29): a box with a head (its title, and what the app puts
// at its right) over lines divided by rules, each a badge, a title in bold over what it says, and a button at the
// right; a badge a word on a soft ground in a tone, with a dot before it or none.
//
//   <Panel title="Setup Guide"><PanelLine badge={<Badge tone="good">done</Badge>} title="Install" said="…" action={…} /></Panel>

import type { ComponentChildren } from 'preact';

export type BadgeTone = 'good' | 'warn' | 'error' | 'neutral';

/** A word on a soft ground in a tone (good, warn, error or neutral), a dot before it unless `dot` is false. */
export function Badge({ tone = 'neutral', dot = true, children }: { tone?: BadgeTone; dot?: boolean; children: ComponentChildren }) {
  return (
    <span class="mg-badge" data-tone={tone} data-dot={dot ? '' : undefined}>
      {children}
    </span>
  );
}

/** A boxed panel: its head (a title, and what stands at its right) over what it holds. */
export function Panel({ title, end, label, children }: { title?: ComponentChildren; end?: ComponentChildren; label?: string; children: ComponentChildren }) {
  return (
    <section class="mg-boxed" aria-label={label ?? (typeof title === 'string' ? title : undefined)}>
      {(title || end) && (
        <header class="mg-boxed-head">
          {title && <h2 class="mg-boxed-title">{title}</h2>}
          {end && <span class="mg-boxed-end">{end}</span>}
        </header>
      )}
      {children}
    </section>
  );
}

/** A line of a panel: a badge, its title in bold over what it says, and an action at the right. */
export function PanelLine({ badge, title, said, action }: { badge?: ComponentChildren; title: ComponentChildren; said?: ComponentChildren; action?: ComponentChildren }) {
  return (
    <div class="mg-boxed-line">
      {badge}
      <div class="mg-boxed-words">
        <div class="mg-boxed-line-title">{title}</div>
        {said && <div class="mg-boxed-said">{said}</div>}
      </div>
      {action && <span class="mg-boxed-action">{action}</span>}
    </div>
  );
}
