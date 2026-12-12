// The final Why Us point has cleared before the foreground tanker enters.
// Consume the existing desert tail; neither preceding timeline gains a hold.
export const TRUST_HANDOFF_START=.745;
export const TRUST_HANDOFF_END=.995;
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>{const t=clamp(x);return t*t*(3-2*t)};

export function trustTransition(desert,width,height,{reduced=false,ready=true}={}){
 const progress=clamp((desert-TRUST_HANDOFF_START)/(TRUST_HANDOFF_END-TRUST_HANDOFF_START));
 // Follow the cab: rightward on desktop, down the portrait viewport on mobile.
 // A feathered boundary under the tank joins the existing clouds to white.
 const vertical=width<768;
 const length=vertical?height*1.45:Math.max(width*1.85,height*2.2);
 const thickness=length*3.8/14.4;
 const extent=vertical?height:width;
 const position=-length*.52+progress*(extent+length*1.04);
 const edge=clamp((position-length*.12)/extent);
 const fallback=smooth((desert-.952)/(.995-.952));
 const opacity=reduced||!ready?fallback:smooth((progress-.28)/.44);
 return {progress,vertical,x:vertical?width*.5:position,y:vertical?position:height*.62,length,thickness,
  edge:reduced||!ready?1:edge,
  paperOpacity:reduced||!ready?fallback:1,
  opacity,blur:8*(1-opacity),
  truckVisible:ready&&!reduced&&progress>0&&progress<1,
  interactive:desert>=TRUST_HANDOFF_END};
}
