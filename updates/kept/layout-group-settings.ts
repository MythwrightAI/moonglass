import { layoutOf, readLayout } from 'moonglass/core/templates.ts'; // asks layout-group-settings: person
declare const saved: string;
const state = readLayout(saved, 'one', ['page']); // asks layout-group-settings: person
const kept = layoutOf('one', state);
