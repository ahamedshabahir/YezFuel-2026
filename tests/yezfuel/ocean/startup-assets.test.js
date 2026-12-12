import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { read } from 'ktx-parse';

const directory = new URL('../../../public/ocean-hero/webgl/optimized/', import.meta.url);

function readShip(name) {
  const bytes = readFileSync(new URL(name, directory));
  const jsonLength = bytes.readUInt32LE(12);
  const json = JSON.parse(bytes.subarray(20, 20 + jsonLength));
  const buffer = bytes.subarray(28 + jsonLength);
  return {
    bytes,
    json,
    view(index) {
      const {byteOffset = 0, byteLength} = json.bufferViews[index];
      return buffer.subarray(byteOffset, byteOffset + byteLength);
    },
  };
}

test('the mobile ship preserves geometry, materials and color while sending smaller data textures', () => {
  const desktop = readShip('cargo-ship.glb');
  const mobile = readShip('cargo-ship-mobile.glb');
  assert.ok(mobile.bytes.length < desktop.bytes.length / 2);
  assert.deepEqual(mobile.json.meshes, desktop.json.meshes);
  assert.deepEqual(mobile.json.materials, desktop.json.materials);
  assert.deepEqual(mobile.json.nodes, desktop.json.nodes);
  assert.deepEqual(mobile.json.accessors, desktop.json.accessors);
  const imageViews = new Set(desktop.json.images.map(image => image.bufferView));
  for (const [index] of desktop.json.bufferViews.entries()) {
    const original = desktop.view(index);
    const optimized = mobile.view(index);
    if (!imageViews.has(index)) {
      assert.deepEqual(optimized, original);
      continue;
    }
    const texture = read(original);
    if (texture.supercompressionScheme === 1) {
      assert.deepEqual(optimized, original);
    } else {
      const reduced = read(optimized);
      assert.equal(reduced.pixelWidth, texture.pixelWidth / 2);
      assert.equal(reduced.pixelHeight, texture.pixelHeight / 2);
      assert.deepEqual(reduced.levels.map(level => level.levelData), texture.levels.slice(1).map(level => level.levelData));
    }
  }
});
