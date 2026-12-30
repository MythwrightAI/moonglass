// The editor templates, registered by name (decision 0014): `templates.get('video-editor')`, `templates.list()`, and
// `findTemplates(templates.list(), "an NLE for trailers")` (core/templates.ts) to pick one from a description.

import { Registry } from '../core/registry.ts';
import type { Template } from './kit.tsx';
import { contentEditor } from './content/index.tsx';
import { imageEditor } from './image/index.tsx';
import { messaging } from './messaging/index.tsx';
import { simulation } from './simulation/index.tsx';
import { spreadsheet } from './sheet/index.tsx';
import { videoEditor } from './video/index.tsx';

export const templates = new Registry<Template<any>>('templates');
templates.add(videoEditor);
templates.add(imageEditor);
templates.add(spreadsheet);
templates.add(contentEditor);
templates.add(simulation);
templates.add(messaging);

export { mountTemplate } from './kit.tsx';
export { keptStore } from '../core/kept.ts';
export type { Kept, KeptStream, SharedKept } from '../core/kept.ts';
export type { Kit, Menu, MountOptions, Parts, Template, TemplateHandle } from './kit.tsx';
export { findTemplates, layoutOf, optionsOf, readLayout, startingDock, thumbnailSvg } from '../core/templates.ts';
export type { TemplateInfo, TemplateLayout, TemplateOptions } from '../core/templates.ts';
