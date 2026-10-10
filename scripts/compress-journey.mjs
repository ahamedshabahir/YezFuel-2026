import {readFile,writeFile,mkdir,mkdtemp,stat} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
import sharp from 'sharp';
import {terrainHeight} from '../src/features/yezfuel/experience/scene/terrain.js';
const base=resolve('public/dubai-logistics'),output=join(base,'optimized');
const work=await mkdtemp(join(tmpdir(),'yez-journey-'));await mkdir(output,{recursive:true});
const bin=process.env.KTX_BIN||'',report={textures:[],model:{}};
await writeFile(join(work,'vehicle.glb'),gunzipSync(await readFile(join(base,'models/vehicle.glb.gz'))));
execFileSync(resolve('node_modules/.bin/gltf-transform'),['draco',join(work,'vehicle.glb'),join(output,'vehicle.glb'),'--quantize-position','14','--quantize-normal','12','--quantize-texcoord','14'],{stdio:'inherit'});
report.model={sourceBytes:(await stat(join(base,'models/vehicle.glb.gz'))).size,compressedBytes:(await stat(join(output,'vehicle.glb'))).size};
for(const size of [512,1024])for(const map of ['diff','nor_gl','rough','disp']){
 const source=join(base,`textures/sand-${map}.jpg`),png=join(work,`${map}-${size}.png`),target=join(output,`${map}-${size}.ktx2`);
 await sharp(source).resize(size,size,{fit:'inside',withoutEnlargement:true}).png().toFile(png);
 execFileSync(bin?join(bin,'toktx'):'toktx',['--t2',...(map==='nor_gl'?['--encode','uastc','--uastc_quality','2','--zcmp','18']:['--encode','etc1s','--qlevel','200']),'--genmipmap','--lower_left_maps_to_s0t0','--assign_oetf',map==='diff'?'srgb':'linear','--threads','2',target,png],{stdio:'inherit'});
 report.textures.push({map,size,bytes:(await stat(target)).size});
}
// Bake the deterministic sky-visibility map at build time, never during scroll.
const size=128,data=new Uint8Array(size*size);
for(let z=0;z<size;z++)for(let x=0;x<size;x++){
 const wx=(x+.5)/size*264-132,wz=(z+.5)/size*264-132,h=terrainHeight(wx,wz);let visibility=0;
 for(let i=0;i<8;i++){const dx=Math.cos(i*Math.PI/4),dz=Math.sin(i*Math.PI/4);let horizon=0;
  for(const distance of [3,8,18])horizon=Math.max(horizon,(terrainHeight(wx+dx*distance,wz+dz*distance)-h)/distance);
  visibility+=1-horizon/Math.sqrt(1+horizon*horizon);
 }data[z*size+x]=Math.round(255*Math.max(.58,visibility/8));
}
const occlusion=join(work,'occlusion.png');
await sharp(data,{raw:{width:size,height:size,channels:1}}).png().toFile(occlusion);
execFileSync(bin?join(bin,'toktx'):'toktx',['--t2','--encode','uastc','--zcmp','18','--assign_oetf','linear',join(output,'occlusion.ktx2'),occlusion],{stdio:'inherit'});
await writeFile('src/data/journey-compression-report.json',JSON.stringify(report,null,2)+'\n');
console.log(report);
