import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import draco from 'draco3dgltf';
const base=new URL('../../../public/dubai-logistics/',import.meta.url);
test('journey Draco preserves wheel names, material assignments and model bounds',async()=>{
 const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});
 const original=await readFile(new URL('models/vehicle.glb.gz',base)),compressed=await readFile(new URL('optimized/vehicle.glb',base));
 const before=await io.readBinary(gunzipSync(original)),after=await io.readBinary(compressed);
 const signature=doc=>({nodes:doc.getRoot().listNodes().map(n=>n.getName()).sort(),meshes:doc.getRoot().listMeshes().map(m=>m.listPrimitives().map(p=>p.getMaterial()?.getName()))});
 assert.deepEqual(signature(after),signature(before));
 // Draco removes degenerate faces. Compare spatial bounds rather than requiring
 // those zero-area triangles to survive encoding.
 const primitives=doc=>doc.getRoot().listMeshes().flatMap(m=>m.listPrimitives());
 for(const [i,p] of primitives(before).entries()){
  const q=primitives(after)[i];
  for(const bound of ['getMin','getMax']){
   const a=p.getAttribute('POSITION')[bound]([]),b=q.getAttribute('POSITION')[bound]([]);
   a.forEach((v,axis)=>assert.ok(Math.abs(v-b[axis])<.005,'quantized bounds within 5mm'));
  }
 }
 assert.ok(compressed.length<original.length*.5);
 assert.ok(after.getRoot().listExtensionsRequired().some(e=>e.extensionName==='KHR_draco_mesh_compression'));
});
test('journey texture variants include GPU-compressed mip chains within resolution budgets',async()=>{
 for(const size of [512,1024])for(const map of ['diff','nor_gl','rough','disp']){
  const bytes=await readFile(new URL(`optimized/${map}-${size}.ktx2`,base));
  const header=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  assert.equal(bytes.toString('ascii',1,4),'KTX');
  assert.equal(header.getUint32(20,true),size);assert.equal(header.getUint32(24,true),size);
  assert.ok(header.getUint32(40,true)>1,'mipmaps avoid aliasing while zooming');
  assert.ok(header.getUint32(44,true)>0,'Basis or Zstd supercompression');
 }
});
