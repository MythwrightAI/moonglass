// Fixed includes the playback keys, gaps, edges and the shortest usable timeline.
export function fitTransport(room: number, parts: { fixed: number; speeds: number; button: number; place: number; length: number }) {
  // Computed padding and the laid out edges can differ by a fraction of a pixel.
  room += 0.5;
  const all = parts.fixed + parts.place + parts.speeds;
  if (room >= all + parts.length) return 'all';
  if (room >= all) return 'short';
  return room >= parts.fixed + parts.place + parts.button ? 'one' : 'bare';
}
