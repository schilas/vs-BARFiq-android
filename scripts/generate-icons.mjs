// We generate real PNG app icons from raw color pixels so PWA and Android launchers display a crisp AURA emblem.
// Source: https://nodejs.org/api/zlib.html
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

// We prepare a quick checksum lookup table so every PNG chunk passes strict image validation.
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n += 1) {
  let c = n;
  for (let k = 0; k < 8; k += 1) {
    c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  crcTable[n] = c >>> 0;
}

// We wrap each PNG section with its length, four-letter tag, bytes, and checksum seal.
function makeChunk(tag, data) {
  const tagBuf = Buffer.from(tag, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([tagBuf, data]);
  let crc = 0xffffffff;
  for (let i = 0; i < body.length; i += 1) {
    crc = crcTable[(crc ^ body[i]) & 0xff] ^ (crc >>> 8);
  }
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE((crc ^ 0xffffffff) >>> 0, 0);
  return Buffer.concat([lenBuf, body, crcBuf]);
}

// We paint our AURA Phthalo Green emblem with a Champagne Gold ring and Sand paw dots onto a square canvas.
function createAuraIconPng(size) {
  const rowBytes = size * 4 + 1;
  const raw = Buffer.alloc(rowBytes * size);
  const cx = size / 2;
  const cy = size / 2;
  const ringOuter = size * 0.37;
  const ringInner = size * 0.31;
  const padRadius = size * 0.14;

  for (let y = 0; y < size; y += 1) {
    const rowStart = y * rowBytes;
    raw[rowStart] = 0;
    for (let x = 0; x < size; x += 1) {
      // We blend from Phthalo Green at the top to Forest Depth at the bottom.
      const t = y / size;
      let r = Math.round(10 * (1 - t) + 9 * t);
      let g = Math.round(94 * (1 - t) + 59 * t);
      let b = Math.round(78 * (1 - t) + 51 * t);

      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.hypot(dx, dy);

      // We draw the Champagne Gold outer ring to frame the emblem.
      if (dist >= ringInner && dist <= ringOuter) {
        r = 216;
        g = 192;
        b = 138;
      }

      // We draw the central paw pad in Champagne Gold.
      const padDist = Math.hypot(x - cx, y - size * 0.58);
      if (padDist <= padRadius) {
        r = 216;
        g = 192;
        b = 138;
      }

      // We add three Sand toe dots above the main pad so the emblem reads clearly at small icon sizes.
      const toes = [
        [size * 0.37, size * 0.37, size * 0.055],
        [size * 0.5, size * 0.31, size * 0.06],
        [size * 0.63, size * 0.37, size * 0.055],
      ];
      for (const [tx, ty, tr] of toes) {
        if (Math.hypot(x - tx, y - ty) <= tr) {
          r = 240;
          g = 237;
          b = 228;
        }
      }

      const px = rowStart + 1 + x * 4;
      raw[px] = r;
      raw[px + 1] = g;
      raw[px + 2] = b;
      raw[px + 3] = 255;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', deflateSync(raw)),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

// We save both required PWA and Android launcher icon sizes into the public folder.
const publicDir = join(process.cwd(), 'public');
mkdirSync(publicDir, { recursive: true });
writeFileSync(join(publicDir, 'pwa-192x192.png'), createAuraIconPng(192));
writeFileSync(join(publicDir, 'pwa-512x512.png'), createAuraIconPng(512));
console.log('Generated public/pwa-192x192.png and public/pwa-512x512.png');
