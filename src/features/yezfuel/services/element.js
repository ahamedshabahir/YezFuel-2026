import {mountServices} from './main.js';
class LogisticsServices3D extends HTMLElement {
 connectedCallback(){if(this.controller)return;this.controller=mountServices(this)}
 disconnectedCallback(){this.controller?.destroy();this.controller=null}
}
if(!customElements.get('logistics-services-3d'))customElements.define('logistics-services-3d',LogisticsServices3D);
