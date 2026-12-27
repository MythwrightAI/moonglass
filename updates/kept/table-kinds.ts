import type { FieldKind } from 'moonglass/core/windowed.ts';
import { VIEW_PARTS, type ViewPart } from 'moonglass/core/viewparts.ts'; // asks table-turn-keys: person
export const labels: Record<FieldKind, string> = { number: 'Number', text: 'Text', choice: 'Choice', checkbox: 'Check', date: 'Day', time: 'Time', link: 'Link' }; // asks duration-kind: person
export const parts: Record<ViewPart, string> = { properties: 'Fields', filter: 'Filter', sort: 'Sort', group: 'Group' }; // asks table-turn-keys: person
export const shown = VIEW_PARTS.map(part => parts[part]); // asks table-turn-keys: person
export const duration = { kind: 'duration' }; // asks duration-unit: person
