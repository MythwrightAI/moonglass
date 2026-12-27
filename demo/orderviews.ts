// Orders has no server. Even "Save for everyone" saves in this browser alone.
import { days } from '../src/core/filterdays.ts';
import { COLOURS, LAYOUTS } from '../src/core/layouts.ts';
import { TOTAL_NAMES } from '../src/core/totals.ts';
import { OPS, type Filter, type Rule, type View } from '../src/core/views.ts';
import type { Kept } from '../src/core/kept.ts';
import { orders } from './data.ts';

const field = (id: string) => orders.fields.some(one => one.id === id);
const rule = (one: Rule) => field(one.field) && OPS.includes(one.op) &&
  (one.value === undefined || typeof one.value === 'string') &&
  (one.also === undefined || (Array.isArray(one.also) && one.also.every(value => typeof value === 'string'))) &&
  (one.day === undefined || days.includes(one.day));

function filter(one: Filter): boolean {
  return ['all', 'any'].includes(one.join) && Array.isArray(one.rules) &&
    one.rules.every(part => 'rules' in part ? filter(part) : 'field' in part && rule(part));
}

function valid(view: View): boolean {
  const { id, name, shared, layout, span, pages, sorts, widths, totals, colours } = view;
  return typeof id === 'string' && !!id && typeof name === 'string' && !!name && typeof shared === 'boolean' &&
    view.body === undefined && (layout === undefined || LAYOUTS.includes(layout)) &&
    (span === undefined || ['month', 'week', 'day'].includes(span)) &&
    (pages === undefined || pages === 'off' || (Number.isSafeInteger(pages) && pages > 0)) &&
    [view.group, view.title, view.date, view.frozen].every(key => key == null || field(key)) &&
    [view.hidden, view.order].every(keys => keys === undefined || (Array.isArray(keys) && keys.every(field))) &&
    (view.filter === undefined || filter(view.filter)) &&
    (sorts === undefined || (Array.isArray(sorts) && sorts.every(one => field(one.field) && ['up', 'down'].includes(one.dir)))) &&
    (colours === undefined || (Array.isArray(colours) && colours.every(one => rule(one.rule) && COLOURS.includes(one.colour) &&
      (one.on === undefined || ['row', 'cell'].includes(one.on))))) &&
    (widths === undefined || (typeof widths === 'object' && !Array.isArray(widths) &&
      Object.entries(widths).every(([key, width]) => field(key) && Number.isFinite(width) && width > 0))) &&
    (totals === undefined || (typeof totals === 'object' && !Array.isArray(totals) &&
      Object.entries(totals).every(([key, total]) => field(key) && Object.hasOwn(TOTAL_NAMES, total))));
}

export function orderViews(storage: Kept, initial: View[]) {
  const key = 'moonglass-demo-orders';
  let views = initial;
  try {
    const saved = JSON.parse(storage.read(key) ?? 'null') as View[] | null;
    if (Array.isArray(saved) && saved.length && saved.every(valid)) {
      const ids = new Set(saved.map(one => one.id));
      if (ids.size !== saved.length) throw new Error('Repeated view id');
      // TableViews numbers new views from scratch each visit. Leave those ids free.
      for (const one of saved) {
        if (!one.id.startsWith('view-')) continue;
        while (ids.has(one.id)) one.id = 'saved-' + one.id;
        ids.add(one.id);
      }
      views = saved;
    }
  } catch {
    // Unreadable or incomplete data leaves the original views in place.
  }
  const savedOrders = {
    views,
    onViews(next: View[]) {
      savedOrders.views = next;
      storage.write(key, JSON.stringify(next));
    },
  };
  return savedOrders;
}
