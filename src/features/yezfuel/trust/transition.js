// The final Why Us point clears before the Trust paper wipe begins.
// Consume the existing desert tail; neither preceding timeline gains a hold.
export const TRUST_HANDOFF_START=.745;
export const TRUST_HANDOFF_END=.995;
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>{const t=clamp(x);return t*t*(3-2*t)};

export function trustTransition(desert,width,height,{reduced=false}={}){
 const progress=clamp((desert-TRUST_HANDOFF_START)/(TRUST_HANDOFF_END-TRUST_HANDOFF_START));
 // The same feathered boundary moves right on desktop and down on mobile.
 const vertical=width<768;
 const length=vertical?height*1.45:Math.max(width*1.85,height*2.2);
 const extent=vertical?height:width;
 const position=-length*.52+progress*(extent+length*1.04);
 const edge=clamp((position-length*.12)/extent);
 const fallback=smooth((desert-.952)/(.995-.952));
 const opacity=reduced?fallback:smooth((progress-.28)/.44);
 return {progress,vertical,
  edge:reduced?1:edge,
  paperOpacity:reduced?fallback:1,
  opacity,blur:8*(1-opacity),
  interactive:desert>=TRUST_HANDOFF_END};
}
