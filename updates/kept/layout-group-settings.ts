import { layoutOf, readLayout } from 'moonglass/core/templates.ts'; // asks layout-group-settings: person
import { mountTemplate, templates } from 'moonglass/templates/index.ts';
declare const saved: string;
declare const editor: Window;
const state = readLayout(saved, 'one', ['page']); // asks layout-group-settings: person
mountTemplate(templates.get('video-editor')!, document.body); // asks tier-in-view: person asks layout-group-settings: person
editor.postMessage({ type: 'moonglass:apply', layout: layoutOf('one', state) }, '*'); // asks layout-group-settings: person
editor.postMessage({ type: 'moonglass:layout?' }, '*');
