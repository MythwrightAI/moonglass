// A short film made of a page's own pictures, for the checks that show one.

import { crc32 } from 'node:zlib';

/** PNGs of one size as one moving PNG, each shown for `ms` (a number, or one for each). */
export function moving(pictures, ms) {
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const edges = Buffer.alloc(8);
    edges.writeUInt32BE(data.length, 0);
    edges.writeUInt32BE(crc32(body), 4);
    return Buffer.concat([edges.subarray(0, 4), body, edges.subarray(4)]);
  };
  const words = (...numbers) => Buffer.concat(numbers.map(([value, bytes]) => {
    const out = Buffer.alloc(bytes);
    out.writeUIntBE(value, 0, bytes);
    return out;
  }));
  const read = png => {
    const found = [];
    for (let at = 8; at < png.length; at += png.readUInt32BE(at) + 12)
      found.push([png.toString('latin1', at + 4, at + 8), png.subarray(at + 8, at + 8 + png.readUInt32BE(at))]);
    return found;
  };
  const header = read(pictures[0]).find(([type]) => type === 'IHDR')[1];
  const out = [pictures[0].subarray(0, 8), chunk('IHDR', header), chunk('acTL', words([pictures.length, 4], [0, 4]))];
  let number = 0;
  pictures.forEach((png, nth) => {
    out.push(chunk('fcTL', words([number++, 4], [header.readUInt32BE(0), 4], [header.readUInt32BE(4), 4], [0, 4], [0, 4], [Array.isArray(ms) ? ms[nth] : ms, 2], [1000, 2], [0, 1], [0, 1])));
    for (const [type, data] of read(png)) if (type === 'IDAT')
      out.push(nth ? chunk('fdAT', Buffer.concat([words([number++, 4]), data])) : chunk('IDAT', data));
  });
  out.push(chunk('IEND', Buffer.alloc(0)));
  return Buffer.concat(out);
}
