// Every hero asset is local and respects Astro deployments under a base path.
export const asset = path => `${(import.meta.env?.BASE_URL || '/')}ocean-hero/${path.replace(/^\//, '')}`;

// Explicit gzip packaging preserves every decoded GLB byte on static hosts.
export async function loadPackedGLB(loader, manager, path) {
 const url=asset(path);manager.itemStart(url);
 try {
  const response=await fetch(url);
  if(!response.ok)throw new Error(`Asset HTTP ${response.status}: ${url}`);
  let bytes=await response.arrayBuffer();
  const magic=new Uint8Array(bytes,0,Math.min(2,bytes.byteLength));
  if(magic[0]===0x1f&&magic[1]===0x8b){
   if(typeof DecompressionStream==='undefined')throw new Error('This browser needs native gzip DecompressionStream support.');
   bytes=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  }
  return await loader.parseAsync(bytes,new URL('.',new URL(url,document.baseURI)).href);
 } catch(error){manager.itemError(url);throw error}
 finally{manager.itemEnd(url)}
}
