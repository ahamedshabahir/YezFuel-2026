// Each builder owns one worker; cancellation releases it even during generation.
export function createTerrainBuilder(signal){
 const worker=new Worker(new URL('./terrain-worker.js',import.meta.url),{type:'module'});
 return {shape(positions,ox,oz){
  signal.throwIfAborted();
  return new Promise((resolve,reject)=>{
   const cleanup=()=>signal.removeEventListener('abort',cancel);
   const cancel=()=>{worker.terminate();cleanup();reject(new DOMException('Aborted','AbortError'))};
   signal.addEventListener('abort',cancel,{once:true});
   worker.onmessage=({data})=>{cleanup();resolve(data)};
   worker.onerror=event=>{cleanup();reject(new Error(event.message))};
   worker.postMessage({positions,ox,oz},[positions.buffer]);
  });
 },dispose(){worker.terminate()}};
}
