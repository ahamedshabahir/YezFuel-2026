import { readFile, writeFile } from 'node:fs/promises';
import { KHR_SUPERCOMPRESSION_ZSTD, read, write } from 'ktx-parse';

const directory = new URL('../public/ocean-hero/webgl/optimized/', import.meta.url);
const desktop = await readFile(new URL('cargo-ship.glb', directory));
const jsonLength = desktop.readUInt32LE(12);
const model = JSON.parse(desktop.subarray(20, 20 + jsonLength));
const binary = desktop.subarray(28 + jsonLength);
const imageViews = new Set(model.images.map(image => image.bufferView));

const chunks = [];
let offset = 0;
for (const [index, view] of model.bufferViews.entries()) {
  const start = view.byteOffset ?? 0;
  let bytes = binary.subarray(start, start + view.byteLength);
  if (imageViews.has(index)) {
    const texture = read(bytes);
    if (texture.supercompressionScheme === KHR_SUPERCOMPRESSION_ZSTD && texture.levels.length > 1) {
      // Drop only the top mip of the UASTC data maps. Geometry and the
      // ETC1S color maps stay byte-for-byte identical to the desktop model.
      texture.pixelWidth = Math.max(1, texture.pixelWidth >> 1);
      texture.pixelHeight = Math.max(1, texture.pixelHeight >> 1);
      texture.levels.shift();
      texture.levelCount = texture.levels.length;
      bytes = write(texture);
    }
  }
  const padding = Buffer.alloc((4 - bytes.length % 4) % 4);
  chunks.push(bytes, padding);
  view.byteOffset = offset;
  view.byteLength = bytes.length;
  offset += bytes.length + padding.length;
}
model.buffers[0].byteLength = offset;

const json = Buffer.from(JSON.stringify(model));
const paddedJson = Buffer.concat([json, Buffer.alloc((4 - json.length % 4) % 4, 0x20)]);
const header = Buffer.alloc(20);
header.write('glTF');
header.writeUInt32LE(2, 4);
header.writeUInt32LE(header.length + paddedJson.length + 8 + offset, 8);
header.writeUInt32LE(paddedJson.length, 12);
header.write('JSON', 16);
const binHeader = Buffer.alloc(8);
binHeader.writeUInt32LE(offset);
binHeader.write('BIN\0', 4);

const mobile = Buffer.concat([header, paddedJson, binHeader, ...chunks]);
await writeFile(new URL('cargo-ship-mobile.glb', directory), mobile);
console.log(`Mobile cargo ship: ${desktop.length} → ${mobile.length} bytes`);
