import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import draco from 'draco3dgltf';

const base=new URL('../../../public/ocean-hero/',import.meta.url);
test('compressed hero preserves model geometry and uses Draco and KTX2',async()=>{
 const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});
 for(const [source,target] of [['cargo_ship.glb.gz','cargo-ship.glb'],['buoy.glb','buoy.glb'],['seagull.glb','seagull.glb']]){
  let original=await readFile(new URL(`webgl/models/${source}`,base));
  const compressed=await readFile(new URL(`webgl/optimized/${target}`,base));
  assert.ok(compressed.length<original.length*.4,`${target} transfer size`);
  if(source.endsWith('.gz'))original=gunzipSync(original);
  const before=await io.readBinary(original),after=await io.readBinary(compressed);
  const triangles=doc=>doc.getRoot().listMeshes().flatMap(mesh=>mesh.listPrimitives()).reduce((n,p)=>n+(p.getIndices()?.getCount()||0)/3,0);
  assert.equal(triangles(after),triangles(before));
  assert.equal(after.getRoot().listMeshes().length,before.getRoot().listMeshes().length);
  assert.ok(after.getRoot().listExtensionsRequired().some(e=>e.extensionName==='KHR_draco_mesh_compression'));
  if(target==='cargo-ship.glb'){
   assert.equal(after.getRoot().listTextures().length,9);
   for(const texture of after.getRoot().listTextures()){
    assert.equal(texture.getMimeType(),'image/ktx2');
    const bytes=texture.getImage(),view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
    assert.equal(view.getUint32(20,true)%4,0);
    assert.equal(view.getUint32(24,true)%4,0);
    assert.ok(view.getUint32(20,true)<=1024 && view.getUint32(24,true)<=1024);
   }
  }
 }
});

// Basis block compression requires the base-level dimensions to align to 4px.
test('all standalone KTX2 textures have block-aligned dimensions',async()=>{
 const root=new URL('../../../public/',import.meta.url);
 const paths=await readdir(root,{recursive:true});
 for(const path of paths.filter(p=>p.endsWith('.ktx2'))){
  const bytes=await readFile(new URL(path,root));
  assert.equal(bytes.readUInt32LE(20)%4,0,`${path} width`);
  assert.equal(bytes.readUInt32LE(24)%4,0,`${path} height`);
 }
});
