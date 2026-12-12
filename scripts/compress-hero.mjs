import {readFile,writeFile,mkdir,mkdtemp,copyFile,stat} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {tmpdir} from 'node:os';
import {join,dirname,resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
import sharp from 'sharp';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';

const root=resolve('public/ocean-hero'),work=await mkdtemp(join(tmpdir(),'yez-hero-'));
const output=join(root,'webgl/optimized');await mkdir(output,{recursive:true});
const bin=process.env.KTX_BIN || '';
const env={...process.env,PATH:bin?`${bin}:${process.env.PATH}`:process.env.PATH};
const cli=resolve('node_modules/.bin/gltf-transform');
const run=(...args)=>execFileSync(cli,args,{env,stdio:'inherit'});
await writeFile(join(work,'cargo.glb'),gunzipSync(await readFile(join(root,'webgl/models/cargo_ship.glb.gz'))));
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);
const document=await io.read(join(work,'cargo.glb'));
for(const texture of document.getRoot().listTextures()) {
 if(texture.getMimeType()==='image/webp')texture.setImage(await sharp(texture.getImage()).resize({width:1024,height:1024,fit:'inside',withoutEnlargement:true}).png().toBuffer()).setMimeType('image/png');
}
for(const extension of document.getRoot().listExtensionsUsed())if(extension.extensionName==='EXT_texture_webp')extension.dispose();
await io.write(join(work,'png.glb'),document);
run('dedup',join(work,'png.glb'),join(work,'dedup.glb'));
run('uastc',join(work,'dedup.glb'),join(work,'data.glb'),'--slots','{normalTexture,occlusionTexture,metallicRoughnessTexture}','--level','2','--rdo-lambda','0.75','--zstd','18','--jobs','2');
run('etc1s',join(work,'data.glb'),join(work,'textures.glb'),'--quality','200','--jobs','2');
run('draco',join(work,'textures.glb'),join(output,'cargo-ship.glb'),'--quantize-position','14','--quantize-normal','12','--quantize-texcoord','14');
for(const name of ['buoy','seagull'])run('draco',join(root,`webgl/models/${name}.glb`),join(output,`${name}.glb`),'--quantize-position','14','--quantize-normal','12','--quantize-texcoord','14');
const textures=['clouds/atmosphere-cloud-v2.png',...Array.from({length:4},(_,i)=>`clouds/cloud${i+3}.webp`),'water-normal.webp','ocean-envmap.jpg'];
for(const name of textures){
 const stem=name.replace(/\.[^.]+$/,'');const png=join(work,`${stem.replaceAll('/','-')}.png`);const target=join(output,`${stem}.ktx2`);
 await mkdir(dirname(target),{recursive:true});const input=sharp(join(root,'webgl/textures',name));const metadata=await input.metadata();
 await input.resize(Math.ceil(metadata.width/4)*4,Math.ceil(metadata.height/4)*4).png().toFile(png);
 execFileSync(bin?join(bin,'toktx'):'toktx',['--t2',...(name==='ocean-envmap.jpg'?['--encode','etc1s','--qlevel','200']:['--encode','uastc','--uastc_quality','2','--zcmp','18']),'--genmipmap','--lower_left_maps_to_s0t0','--assign_oetf',name.includes('atmosphere')?'srgb':'linear','--threads','2',target,png],{env,stdio:'inherit'});
}
await mkdir(join(root,'draco'),{recursive:true});
for(const name of ['draco_decoder.wasm','draco_wasm_wrapper.js'])await copyFile(resolve('node_modules/three/examples/jsm/libs/draco/gltf',name),join(root,'draco',name));
for(const name of ['basis_transcoder.js','basis_transcoder.wasm'])await copyFile(resolve('node_modules/three/examples/jsm/libs/basis',name),join(root,'basis',name));
console.log('Cargo ship:',(await stat(join(output,'cargo-ship.glb'))).size,'bytes');
await import('./compress-hero-mobile.mjs');
