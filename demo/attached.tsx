// The demo's Attachments (decision 0038): files of each kind made here (a drawing, a CSV of parts, a note, a tone, a
// PDF, and one that cannot be shown), as chips that open in the viewer; Send them shows each one's progress as a
// server would take it; the composer below opens what is attached in the same viewer before it is sent.

import { useEffect, useRef, useState } from 'preact/hooks';
import type { Viewable } from '../src/preact/index.ts';
import { Attachments, Composer } from '../src/preact/index.ts';

const DRAWING = `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900" viewBox="0 0 1600 900"><rect width="1600" height="900" fill="#0d1424"/><g fill="none" stroke="#46e3ff" stroke-width="6"><rect x="200" y="380" width="1200" height="260"/><path d="M200 640 L1400 640"/><circle cx="420" cy="700" r="70"/><circle cx="1180" cy="700" r="70"/><path d="M420 380 L560 220 L1040 220 L1180 380"/></g><text x="800" y="140" fill="#e7ecfb" font-family="sans-serif" font-size="64" text-anchor="middle">Coupe GT, side</text></svg>`;
const PARTS_CSV = `part,station,qty,supplier
Ladder rail,Frame,40,Northgate Metals
Gearbox,Drivetrain,12,Kestrel Drives
"Door, left",Body,24,Arc & Panel
Clear coat,Paint,8,Lumen Coatings
"Rim 18""",Wheels,64,Roundhouse Wheels
`;
const NOTE = `Body line, night shift

The paint check held three cars for a second coat. The frame jig was recalibrated at 02:10.
Nothing else to say.
`;

/** A second of a 440 Hz tone, as a WAV file. */
function tone(): Blob {
  const rate = 8000;
  const samples = rate;
  const bytes = new DataView(new ArrayBuffer(44 + samples));
  const text = (at: number, said: string) => [...said].forEach((c, i) => bytes.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF');
  bytes.setUint32(4, 36 + samples, true);
  text(8, 'WAVEfmt ');
  bytes.setUint32(16, 16, true);
  bytes.setUint16(20, 1, true);
  bytes.setUint16(22, 1, true);
  bytes.setUint32(24, rate, true);
  bytes.setUint32(28, rate, true);
  bytes.setUint16(32, 1, true);
  bytes.setUint16(34, 8, true);
  text(36, 'data');
  bytes.setUint32(40, samples, true);
  for (let i = 0; i < samples; i += 1) bytes.setUint8(44 + i, 128 + Math.round(60 * Math.sin((2 * Math.PI * 440 * i) / rate)));
  return new Blob([bytes.buffer], { type: 'audio/wav' });
}

/** A one-page PDF that says one line. */
function pdf(): Blob {
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 144] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>', '<< /Length 44 >>\nstream\nBT /F1 18 Tf 40 70 Td (Body line, week 50) Tj ET\nendstream', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'];
  let out = '%PDF-1.4\n';
  const at: number[] = [];
  objects.forEach((one, i) => {
    at.push(out.length);
    out += `${i + 1} 0 obj\n${one}\nendobj\n`;
  });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${at.map((one) => `${String(one).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new Blob([out], { type: 'application/pdf' });
}

function files(): Viewable[] {
  const made = (name: string, blob: Blob): Viewable => ({ name, type: blob.type, size: blob.size, file: blob });
  return [
    made('coupe-side.svg', new Blob([DRAWING], { type: 'image/svg+xml' })),
    made('parts.csv', new Blob([PARTS_CSV], { type: 'text/csv' })),
    made('night-shift.txt', new Blob([NOTE], { type: 'text/plain' })),
    made('horn.wav', tone()),
    made('week-50.pdf', pdf()),
    made('body.glb', new Blob([new Uint8Array(64)], { type: 'model/gltf-binary' })),
  ];
}

/** The Attachments view. */
export function AttachedView() {
  const [items] = useState(files);
  const [sent, setSent] = useState<number[] | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => () => void (timer.current && clearInterval(timer.current)), []);
  // Sending: each file a little further every tenth of a second, the smaller ones first done, as a server would take them.
  const send = () => {
    if (timer.current) clearInterval(timer.current);
    let now = items.map(() => 0);
    setSent(now);
    timer.current = setInterval(() => {
      now = now.map((done, i) => Math.min(items[i]!.size!, done + 600));
      setSent(now);
      if (now.every((done, i) => done >= items[i]!.size!)) clearInterval(timer.current!);
    }, 100);
  };
  return (
    <div class="demo-attached">
      <p class="demo-attached-said">Six files of the body line: a click on one opens it, and the arrows go through them.</p>
      <Attachments items={items} label="The body line's files" progress={(i) => (sent ? { loaded: sent[i]!, total: items[i]!.size! } : null)} />
      <button type="button" class="mg-button demo-attached-send" onClick={send}>
        Send them
      </button>
      <div class="demo-attached-composer">
        <Composer label="A message with files" placeholder="Attach files with +, then a click on one shows it" onSend={() => undefined} />
      </div>
    </div>
  );
}
