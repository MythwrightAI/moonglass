// The demo's Run log (Alt+Shift+L), a log that follows a stream (decision 0084): a line's log of 12,000 lines, the
// first 4,000 let go of, the last 2,000 read first and earlier ones 2,000 at a time as the view nears its top; lines
// written as the line runs (or as a check writes them, `window.moonglassStream`), followed at the foot and counted
// while read above; times and levels quiet, errors in the error ink, warnings in the warning's; a search and Copy, and
// Wrap as the app's own tool at the end of the row.

import { useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import type { LogLine, LogSource } from '../src/core/logs.ts';
import { mergeLines } from '../src/core/logs.ts';
import { IconButton, LogView } from '../src/preact/index.ts';

/** The log's first moment: 13 December 2026, 06:00 on the person's clock, so its times and shots stay as they are. */
const STARTED = new Date(2026, 11, 13, 6, 0).getTime();
const ALL = 12_000;
const LET_GO = 4_000;
const PAGE = 2_000;
const SAID: Array<[string, string]> = [
  ['info', 'station frame: car VF-0{car} welded, 44 points in 38.2 s'],
  ['debug', 'tip dresser: cycle {n} of 120, wear 0.{n2} mm'],
  ['info', 'station paint: car VF-0{car} base coat, booth 2, 21.4 °C'],
  ['info', 'conveyor: segment 4 moving at 3.0 m/min'],
  ['warn', 'booth 2: humidity 64 % is over 60 %; drying slowed by 9 s'],
  ['info', 'station wheels: car VF-0{car} four wheels torqued to 120 N·m'],
  ['debug', 'plc: heartbeat {n}'],
  ['error', 'station doors: torque check failed on car VF-0{car}, bolt 3 at 96 N·m of 110; sent back to rework'],
  ['info', 'quality: car VF-0{car} passed 212 of 212 checks; a long line that goes on past the box so it wraps where lines wrap and is scrolled sideways where they do not'],
];

/** The line written `n`th, the same each time. */
function lineOf(n: number): LogLine {
  const [level, text] = SAID[n % SAID.length]!;
  return { n, at: STARTED + n * 1700, level, text: text.replace('{car}', String(1000 + Math.floor(n / 9))).replace('{n2}', String(n % 90).padStart(2, '0')).replace('{n}', String(n)) };
}

/** The log as a server keeps it: the last pages first, earlier pages on asking, the first let go of, lines written on. */
export function streamSource(): LogSource & { write(count?: number): void } {
  let from = ALL - PAGE;
  let next = ALL;
  let had: LogLine[] = Array.from({ length: ALL - from }, (_, k) => lineOf(from + k));
  const heard = new Set<() => void>();
  const tell = () => heard.forEach((one) => one());
  return {
    lines: () => had,
    listen(one) {
      heard.add(one);
      return () => void heard.delete(one);
    },
    hasEarlier: () => from > LET_GO,
    earlier: () =>
      new Promise<void>((done) =>
        setTimeout(() => {
          const to = from;
          from = Math.max(LET_GO, from - PAGE);
          had = mergeLines(Array.from({ length: to - from }, (_, k) => lineOf(from + k)), had);
          tell();
          done();
        }, 120),
      ),
    letGo: () => `The first ${LET_GO.toLocaleString('en-GB')} lines were let go of.`,
    write(count = 1) {
      had = mergeLines(had, Array.from({ length: count }, (_, k) => lineOf(next + k)));
      next += count;
      tell();
    },
  };
}

function RunLog({ source }: { source: LogSource }) {
  const [wrap, setWrap] = useState(true);
  return (
    <div class="demo-stream">
      <LogView source={source} label="The line's run log" wrap={wrap} empty="Nothing written yet." end={<IconButton label={wrap ? 'Lines wrap: keep each to one row' : 'Lines stay one row: wrap them'} icon="list" pressed={wrap} onPress={() => setWrap(!wrap)} />} />
    </div>
  );
}

/** Registers the Run log, written on every 600 ms unless the page is still. */
export function addStream(app: MoonGlass, still: boolean): void {
  const source = streamSource();
  (window as unknown as { moonglassStream: unknown }).moonglassStream = source;
  if (!still) setInterval(() => source.write(1), 600);
  app.commands.add({ id: 'stream.write', name: 'Write ten lines to the run log', paletteOnly: true, run: () => source.write(10) });
  app.views.add({ id: 'stream', title: 'Run log', glyph: 'log', home: 'main', body: { kind: 'custom', component: () => <RunLog source={source} /> } });
}
