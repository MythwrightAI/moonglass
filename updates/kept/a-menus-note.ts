import type { MenuItem } from 'moonglass/core/menu.ts';

export const refused: MenuItem = { kind: 'heading', note: true, label: 'Only the owner may remove it.' }; // asks a-menus-words-can-be-read: person
export const over: MenuItem = { kind: 'heading', label: 'Stones' };
