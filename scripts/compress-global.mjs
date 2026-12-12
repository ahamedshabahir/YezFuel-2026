import {readFile,mkdir,mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve,join} from 'node:path';
import {execFileSync} from 'node:child_process';
import sharp from 'sharp';
const root=resolve('public/global-network');
const work=await mkdtemp(join(tmpdir(),'yez-global-'));
const source=(await readFile(join(root,'globe-map.svg'),'utf8')).replaceAll('#7A716E','#627490').replaceAll('stroke="black"','stroke="#0b2a50"');
const toktx=process.env.KTX_BIN?join(process.env.KTX_BIN,'toktx'):'toktx';
await mkdir(join(root,'optimized'),{recursive:true});
for(const width of [1024,2048,4096]){
 const input=join(work,`map-${width}.png`);
 await sharp(Buffer.from(source)).resize(width,width/2).flatten({background:'#0b2a50'}).png().toFile(input);
 execFileSync(toktx,['--t2','--encode','uastc','--uastc_quality','2','--zcmp','18','--genmipmap','--lower_left_maps_to_s0t0','--assign_oetf','srgb','--threads','2',join(root,`optimized/globe-map-${width}.ktx2`),input],{stdio:'inherit'});
}
