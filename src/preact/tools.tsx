// A strip of the tools registered, each a button that runs its `tool.<id>` command, the chosen one pressed, its key
// in its title. The app gives the icons, by the tool's glyph or id.

import type { ComponentChildren } from 'preact';
import type { MoonGlass, Tool } from '../core/app.ts';
import { keysOf } from '../core/commands.ts';
import { mac } from './palette.tsx';
import { useHeard } from './workbench.tsx';
import { tooltip } from '../core/tooltip.ts';

/**
 * A strip of an editor's tools, one in hand at a time, each with its glyph and key.
 * @also toolbar, tools, brushes
 */
export function ToolStrip({ app, icon, label = 'Tools', vertical = false }: { app: MoonGlass; icon?: (tool: Tool) => ComponentChildren; label?: string; vertical?: boolean }) {
  useHeard((heard) => app.listen(heard));
  useHeard((heard) => app.tools.listen(heard));
  const bindings = app.bindings();
  return (
    <div class={`mg-tools${vertical ? ' mg-tools-vertical' : ''}`} role="toolbar" aria-label={label} aria-orientation={vertical ? 'vertical' : 'horizontal'}>
      {app.tools.list().map((tool) => {
        const keys = keysOf(bindings, `tool.${tool.id}`, mac);
        return (
          <button key={tool.id} type="button" class="mg-tool" aria-pressed={app.tool === tool.id} aria-label={tool.name} {...tooltip(tool.name, keys[0], vertical ? 'right' : 'below')} onClick={() => app.run(`tool.${tool.id}`)}>
            {icon ? icon(tool) : <span class="mg-tool-letter">{(tool.key ?? tool.name[0] ?? '?').toUpperCase()}</span>}
          </button>
        );
      })}
    </div>
  );
}
