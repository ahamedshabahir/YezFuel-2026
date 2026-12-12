import test from 'node:test';
import assert from 'node:assert/strict';
import {shapeTerrainTile} from '../../../src/features/yezfuel/experience/scene/terrain-tile.js';
import {terrainHeight} from '../../../src/features/yezfuel/experience/scene/terrain.js';
test('worker terrain preserves original heights and normals',()=>{
 const {positions,normals}=shapeTerrainTile(new Float32Array([-22,0,-22,0,0,0,22,0,22]),44,-88);
 for(let i=0;i<positions.length;i+=3){
  const x=positions[i]+44,z=positions[i+2]-88;
  assert.ok(Math.abs(positions[i+1]-terrainHeight(x,z))<1e-5);
  const nx=terrainHeight(x-.18,z)-terrainHeight(x+.18,z),nz=terrainHeight(x,z-.18)-terrainHeight(x,z+.18),length=Math.hypot(nx,.36,nz);
  assert.ok(Math.abs(normals[i]-nx/length)<1e-6);
  assert.ok(Math.abs(normals[i+1]-.36/length)<1e-6);
  assert.ok(Math.abs(normals[i+2]-nz/length)<1e-6);
 }
});
