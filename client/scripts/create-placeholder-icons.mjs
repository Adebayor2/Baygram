import { mkdir, writeFile } from "node:fs/promises";
import { deflateSync } from "node:zlib";
import { join } from "node:path";

function chunk(type, data) {
  const name = Buffer.from(type);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const crcInput = Buffer.concat([name, data]);
  let crc = 0xffffffff;
  for (const byte of crcInput) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1)
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE((crc ^ 0xffffffff) >>> 0);
  return Buffer.concat([length, name, data, checksum]);
}

function icon(size) {
  const navy = [0, 49, 82, 255];
  const ice = [173, 216, 230, 255];
  const center = size * 0.68;
  const radius = size * 0.15;
  const rows = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y += 1) {
    const offset = y * (size * 4 + 1);
    rows[offset] = 0;
    for (let x = 0; x < size; x += 1) {
      const dot = (x - center) ** 2 + (y - center) ** 2 <= radius ** 2;
      rows.set(dot ? ice : navy, offset + 1 + x * 4);
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8;
  header[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(rows)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const folder = join(process.cwd(), "public", "icons");
await mkdir(folder, { recursive: true });
await writeFile(join(folder, "icon-192.png"), icon(192));
await writeFile(join(folder, "icon-512.png"), icon(512));
await writeFile(join(folder, "maskable-512.png"), icon(512));
