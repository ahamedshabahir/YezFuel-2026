import {acquireKTX2} from '../rendering/ktx2.js';
import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import manifest from './assets.json';
import {retainBinary} from './binary-cache.js';
import {disposeObject} from './resources.js';

export function createAssets(assetBase,mobile,mobileTextures=true){
  const base=new URL(assetBase.endsWith('/')?assetBase:assetBase+'/',document.baseURI).href;
  const controller=new AbortController(),textures=new Set();
 let ktxLease;
 const draco=new DRACOLoader().setDecoderPath(`${import.meta.env.BASE_URL}ocean-hero/draco/`).setWorkerLimit(1);
 const modelLoader=new GLTFLoader().setDRACOLoader(draco);
  const binaries=new Map();
  const check=()=>controller.signal.throwIfAborted();
  const maps=mobile&&mobileTextures&&manifest.mobileTextures?manifest.mobileTextures:manifest.textures;
  return {
    base,signal:controller.signal,
  configureRenderer(renderer){ktxLease??=acquireKTX2(renderer)},
  async model(){const model=await modelLoader.parseAsync(await this.binary('model'),base);this.checkObject(model.scene);return model},
    async binary(key){
      check();
      const url=new URL(manifest[key],base).href;
      if(!binaries.has(url))binaries.set(url,retainBinary(url));
      const bytes=await binaries.get(url).promise;check();return bytes;
    },
    async texture(name){
      const texture=await ktxLease.loader.loadAsync(new URL(maps[name],base).href);
      if(controller.signal.aborted){texture.dispose();check()}
      textures.add(texture);return texture;
    },
    checkObject(object){if(controller.signal.aborted){disposeObject(object);check()}},
    dispose(){controller.abort();ktxLease?.release();draco.dispose();for(const handle of binaries.values())handle.release();binaries.clear();for(const texture of textures)texture.dispose();textures.clear()}
  };
}
