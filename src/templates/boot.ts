// What a template exported as one HTML file runs (scripts/template.mjs): it reads the template's options and layout
// from the page's own JSON block and starts it. The file carries everything; nothing is fetched or kept.

import type { Template } from './kit.tsx';
import { mountTemplate } from './kit.tsx';

/**
 * Starts `template` in #root with what the page's `<script type="application/json" id="moonglass-template">` says, and
 * the code bundled with it (`--code`: a simulation's model and stage), where there is some.
 */
export function boot(template: Template<any>, code?: unknown): void {
  let said: { options?: unknown; layout?: unknown } = {};
  try {
    said = JSON.parse(document.getElementById('moonglass-template')?.textContent || '{}');
  } catch (error) {
    console.warn(`The template's settings in the page are not JSON, so its defaults are used: ${(error as Error).message}`);
  }
  const handle = mountTemplate(template, document.getElementById('root')!, { options: said.options, layout: said.layout, keep: false, code });
  (window as unknown as Record<string, unknown>).moonglassTemplate = handle;
  (window as unknown as Record<string, unknown>).moonglassDemo = { app: handle.app };
}
