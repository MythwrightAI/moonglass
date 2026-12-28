import { layoutOf, readLayout } from 'moonglass/core/templates.ts'; // asks layout-group-settings: person
import { mountTemplate, templates } from 'moonglass/templates/index.ts'; // asks the-middle-keeps-a-least: person; asks tab-outline-pointer: person; asks outside-text-in-fields: person; asks template-frame-size: person; asks dock-opened-narrow: person; asks image-fits-canvas: person; asks narrow-playback: person; asks palette-composition: person; asks sheet-contexts: person; asks pressed-line-keys: person; asks reveal-panel-on-open: person; asks search-button-key: person; asks light-slider-and-choices: person; asks light-playback-speeds: person
declare const saved: string;
declare const editor: Window;
const state = readLayout(saved, 'one', ['page']); // asks layout-group-settings: person
mountTemplate(templates.get('video-editor')!, document.body); // asks tier-in-view: person asks layout-group-settings: person; asks the-middle-keeps-a-least: person; asks tab-outline-pointer: person; asks outside-text-in-fields: person; asks template-frame-size: person; asks dock-opened-narrow: person; asks image-fits-canvas: person; asks narrow-playback: person; asks palette-composition: person; asks sheet-contexts: person; asks pressed-line-keys: person; asks reveal-panel-on-open: person; asks search-button-key: person; asks light-slider-and-choices: person; asks light-playback-speeds: person
editor.postMessage({ type: 'moonglass:apply', layout: layoutOf('one', state) }, '*'); // asks layout-group-settings: person
editor.postMessage({ type: 'moonglass:layout?' }, '*');
