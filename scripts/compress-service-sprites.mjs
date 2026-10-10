import sharp from 'sharp';
import {stat,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const report=[];
for(const variant of ['desktop','mobile'])for(const part of ['body','top','wheel']){
 const base=`public/dubai-logistics/optimized/sprites/${variant}/${part}`;
 await sharp(`${base}.png`).avif({lossless:true,effort:6,chromaSubsampling:'4:4:4'}).toFile(`${base}.avif`);
 const source=await sharp(`${base}.png`).ensureAlpha().raw().toBuffer({resolveWithObject:true});
 const result=await sharp(`${base}.avif`).ensureAlpha().raw().toBuffer({resolveWithObject:true});
 assert.equal(source.info.width,result.info.width);assert.equal(source.info.height,result.info.height);
 for(let i=0;i<source.data.length;i+=4){
  assert.equal(source.data[i+3],result.data[i+3],'alpha preserved');
  if(source.data[i+3])for(let c=0;c<3;c++)assert.equal(source.data[i+c],result.data[i+c],'visible pixels preserved');
 }
 report.push({variant,part,width:source.info.width,height:source.info.height,originalBytes:(await stat(`${base}.png`)).size,compressedBytes:(await stat(`${base}.avif`)).size});
}
await writeFile('src/data/services-compression-report.json',JSON.stringify(report,null,2)+'\n');
console.log(report);
