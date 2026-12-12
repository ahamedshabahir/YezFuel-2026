// Shared byte requests only. Each renderer still owns and disposes its own GLTF
// scene and GPU resources; no mutable Three.js object is shared across contexts.
const entries=new Map();
export function retainBinary(url){
 let entry=entries.get(url);
 if(!entry){
  const controller=new AbortController();
  entry={controller,refs:0,promise:null};
  entry.promise=(async()=>{
   const response=await fetch(url,{signal:controller.signal});
   if(!response.ok)throw new Error(`Asset HTTP ${response.status}: ${url}`);
   let bytes=await response.arrayBuffer();
   const magic=new Uint8Array(bytes,0,Math.min(2,bytes.byteLength));
   if(magic[0]===0x1f&&magic[1]===0x8b){
    if(typeof DecompressionStream==='undefined')throw new Error('Native gzip DecompressionStream support is required; use the original export for older browsers.');
    bytes=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
   }
   controller.signal.throwIfAborted();return bytes;
  })().catch(error=>{if(entries.get(url)===entry)entries.delete(url);throw error});
  entries.set(url,entry);
 }
 entry.refs++;let released=false;
 return {promise:entry.promise,release(){
  if(released)return;released=true;
  if(--entry.refs===0){entry.controller.abort();if(entries.get(url)===entry)entries.delete(url)}
 }};
}
