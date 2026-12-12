export function createWhyUs(root){
  const layer=root.querySelector('[data-journey-desert-us]'),title=layer.querySelector('[data-journey-desert-intro]');
  const points=[...layer.querySelectorAll('[data-journey-desert-point]')];
  const parts=points.map(point=>[point.querySelector('[data-journey-desert-point-number]'),point.querySelector('h3'),point.querySelector('p')]);
  let height=1,offsetScale=1,titleHeight=0,pointHeights=[];
  const measure=()=>{
    height=layer.clientHeight;
    // Preserve the layered motion on phones without throwing text beyond both
    // edges of a narrow viewport. Desktop retains the measured reference offsets.
    offsetScale=layer.clientWidth<=760?Math.min(1,layer.clientWidth/1000):1;
    titleHeight=title.offsetHeight;
    pointHeights=points.map(point=>point.offsetHeight);
  };
  const observer=new ResizeObserver(measure);observer.observe(layer);measure();
  const translate=(element,x,y)=>element.style.transform=`translate3d(${x.toFixed(3)}px,${y.toFixed(3)}px,0)`;
  return {update(story){
    const heading=story.heading;
    title.style.opacity=heading.opacity.toFixed(5);
    title.style.transform=`translate3d(0,${(heading.y*height).toFixed(3)}px,0) scale(${heading.scale.toFixed(5)})`;
    title.style.filter=heading.blur>.005?`blur(${heading.blur.toFixed(3)}px)`:'none';
    const titleVisible=heading.y*height<height&&heading.y*height+titleHeight>0;
    title.setAttribute('aria-hidden',String(!titleVisible));
    let anyVisible=titleVisible;
    points.forEach((point,i)=>{
      const state=story.items[i];
      translate(point,0,state.y*height);
      parts[i].forEach((part,j)=>translate(part,state.parts[j].x*offsetScale,state.parts[j].y*offsetScale));
      const visible=state.y*height+state.parts[0].y*offsetScale<height&&state.y*height+pointHeights[i]+state.parts[2].y*offsetScale>0;
      point.setAttribute('aria-hidden',String(!visible));anyVisible||=visible;
    });
    layer.style.setProperty('--readability',story.readability.toFixed(5));
    layer.setAttribute('aria-hidden',String(!anyVisible));
  },dispose(){observer.disconnect()}};
}
