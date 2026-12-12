import sharp from 'sharp';
import {readdir,stat,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import assert from 'node:assert/strict';
sharp.concurrency(2);
const folders=['services','footer','global-network','trust','case-studies','ocean-hero/static/images','dubai-logistics/services'];
const sources=[];
for(const folder of folders)for(const name of await readdir(`public/${folder}`))if(/\.(png|jpe?g|webp)$/i.test(name))sources.push(join('public',folder,name));
for(const variant of ['desktop','mobile'])for(const part of ['body','top','wheel'])sources.push(`public/dubai-logistics/optimized/sprites/${variant}/${part}.png`);
const results=[];
for(const source of sources){
 const output=source.replace(/\.(png|jpe?g|webp)$/i,'.avif');
 const metadata=await sharp(source).metadata();
 const logo=source.endsWith('/trust/icv-logo.png');
 const serviceCover=/\/services\/[^/]+-0\.jpg$/.test(source);
 const lossless=!logo&&(metadata.hasAlpha||source.includes('/sprites/')||source.includes('/map-'));
 await sharp(source).rotate().avif({quality:logo?85:serviceCover?62:72,lossless,effort:6,chromaSubsampling:'4:4:4',bitdepth:8}).toFile(output);
 const check=await sharp(output).metadata();
 assert.equal(check.width,metadata.autoOrient.width);assert.equal(check.height,metadata.autoOrient.height);
 if(lossless){
  const a=await sharp(source).rotate().ensureAlpha().raw().toBuffer();const b=await sharp(output).ensureAlpha().raw().toBuffer();
  assert.equal(a.length,b.length);
  for(let i=0;i<a.length;i+=4){assert.equal(a[i+3],b[i+3],`${source}: alpha`);if(a[i+3])for(let c=0;c<3;c++)assert.equal(a[i+c],b[i+c],`${source}: visible pixels`)}
 }
 const originalBytes=(await stat(source)).size,bytes=(await stat(output)).size;
 const previousWebP=source.includes('/sprites/')?(await stat(source.replace('.png','.webp'))).size:null;
 results.push({source,output,lossless,width:check.width,height:check.height,originalBytes,previousWebP,bytes});
 console.log(output,originalBytes,'→',bytes);
}
await writeFile('src/data/avif-compression-report.json',JSON.stringify({images:results,sourceBytes:results.reduce((n,r)=>n+(r.previousWebP??r.originalBytes),0),avifBytes:results.reduce((n,r)=>n+r.bytes,0),retainedFormats:{svg:'Vector logos/icons remain scalable',icons:'PNG/ICO retained for browser and webclip compatibility',social:'JPEG retained for social preview compatibility',webgl:'KTX2 textures and original build inputs retained; AVIF is not GPU texture compression'}},null,2)+'\n');
