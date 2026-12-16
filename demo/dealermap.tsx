// A map of places (moonglass-165, decision 0188): the dealers on a map, with no tiles at all (lines of latitude and longitude), or
// with tiles the demo draws itself, each saying which it is, so that nothing is fetched from anywhere.

import { useMemo, useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import type { MapPlace } from '../src/core/map.ts';
import { PlaceMap, Segmented } from '../src/preact/index.ts';

const DEALERS: MapPlace[] = [
  { id: 'lisbon', at: [38.72, -9.14], name: 'Lisbon Motors', tone: 1 },
  { id: 'madrid', at: [40.42, -3.7], name: 'Madrid Centro', tone: 1 },
  { id: 'paris', at: [48.86, 2.35], name: 'Paris Est', tone: 2 },
  { id: 'lyon', at: [45.76, 4.84], name: 'Lyon Garage', tone: 2 },
  { id: 'brussels', at: [50.85, 4.35], name: 'Brussels Nord', tone: 3 },
  { id: 'amsterdam', at: [52.37, 4.9], name: 'Amsterdam Ring', tone: 3 },
  { id: 'hamburg', at: [53.55, 9.99], name: 'Hamburg Hafen', tone: 4 },
  { id: 'munich', at: [48.14, 11.58], name: 'Munich Süd', tone: 4 },
  { id: 'vienna', at: [48.21, 16.37], name: 'Vienna Gürtel', tone: 5 },
  { id: 'milan', at: [45.46, 9.19], name: 'Milan Nord', tone: 6 },
  { id: 'rome', at: [41.9, 12.5], name: 'Rome Tiburtina', tone: 6 },
  { id: 'copenhagen', at: [55.68, 12.57], name: 'Copenhagen Havn', tone: 7 },
];

/** A tile the demo draws itself: its ground in two greys like a chessboard, and which tile it is in its corner. */
function drawnTile(z: number, x: number, y: number): string {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const g = canvas.getContext('2d')!;
  g.fillStyle = (x + y) % 2 ? '#1d2436' : '#232b40';
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = '#3a4560';
  g.strokeRect(0.5, 0.5, 255, 255);
  g.fillStyle = '#7d89aa';
  g.font = '14px sans-serif';
  g.fillText(`${z}/${x}/${y}`, 8, 22);
  return canvas.toDataURL();
}

const TILES = ['none', 'drawn'] as const;

function DealerMap({ app }: { app: MoonGlass }) {
  const [chosen, setChosen] = useState<string | null>(null);
  const [tiles, setTiles] = useState<(typeof TILES)[number]>('none');
  // Drawn once each, as an app keeps the pictures it has.
  const drawn = useMemo(() => new Map<string, string>(), []);
  const tile = (z: number, x: number, y: number) => {
    const key = `${z}/${x}/${y}`;
    if (!drawn.has(key)) drawn.set(key, drawnTile(z, x, y));
    return drawn.get(key)!;
  };
  const dealer = DEALERS.find((one) => one.id === chosen);
  return (
    <div class="demo-changes demo-dealermap">
      <h2 class="demo-run-head">The dealers</h2>
      <Segmented label="Tiles" options={TILES} value={tiles} onChange={setTiles} names={{ none: 'No tiles', drawn: 'Tiles of our own' }} />
      <PlaceMap app={app} label="The dealers" places={DEALERS} chosen={chosen} onChoose={setChosen} height={420} tile={tiles === 'drawn' ? tile : undefined} credit="Tiles drawn by this demo" />
      <p class="demo-run-chosen demo-dealermap-chosen">{dealer ? `${dealer.name} chosen` : 'Press a dealer, or walk to one with the arrows and press Enter.'}</p>
    </div>
  );
}

export function addDealerMap(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.dealer-map', name: 'Open view: Dealer map', paletteOnly: true, run: () => app.openView('dealer-map') });
  app.views.add({ id: 'dealer-map', title: 'Dealer map', glyph: 'stations', home: 'main', body: { kind: 'custom', component: () => <DealerMap app={app} /> } });
}
