import {mountDubaiLogistics} from './main.js';

// Native lifecycle works on normal pages, Astro ClientRouter swaps, and re-entry.
// It is client-bundled by Astro; no framework hydration or global initialization.
class DubaiLogistics3D extends HTMLElement {
  connectedCallback(){
    if(this.controller)return;
    this.controller=mountDubaiLogistics(this,{
      assetBase:this.dataset.assetBase,
      quality:this.dataset.quality||'auto',
      debug:this.dataset.debug==='true',
      mobileTextures:this.dataset.mobileTextures!=='false',
      onContextRestored:()=>{this.disconnectedCallback();if(this.isConnected)this.connectedCallback()}
    });
  }
  disconnectedCallback(){this.controller?.destroy();this.controller=null}
}
if(!customElements.get('dubai-logistics-3d'))customElements.define('dubai-logistics-3d',DubaiLogistics3D);
