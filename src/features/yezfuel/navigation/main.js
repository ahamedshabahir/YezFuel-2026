import {scrollPageTo} from '../scroll/main.js';
import {mountNavigationMotion} from './motion.js';
import {journeyPhases, entryViewports} from '../journey/continuation.js';
import {TITLE_START, CONTENT_SPEED} from '../experience/scene/content-motion.js';
import {heroMetrics} from '../ocean/section-scroll.js';

export function mountNavigation(root) {
 const abort=new AbortController(),options={signal:abort.signal};
 const toggle=root.querySelector('.nav_toggle');
 const links=root.querySelector('.nav_menu');
 const disposeMotion=mountNavigationMotion(root);
 const mobile=matchMedia('(max-width:899px)'),reduced=matchMedia('(prefers-reduced-motion:reduce)');
 const hero=document.querySelector('[data-ocean-hero]'),network=document.querySelector('[data-network]');
 const journey=document.querySelector('[data-journey-logistics]'),services=document.querySelector('[data-journey-services]');
 const aboutPanel=hero?.parentElement?.querySelector('[data-ocean-about]');
 const about=aboutPanel||network?.querySelector('[data-network-destinations]'),fact=network?.querySelector('[data-network-fact]');
 const why=journey?.querySelector('[data-journey-desert-intro]');
 const targets={home:hero,about,achieve:fact,services:services?.querySelector('[data-services-logistics-intro]'),why,contact:document.querySelector('contact-section')};
 const ids={home:'home',about:'about-us',achieve:'achieve',services:'our-services',why:'why-us',contact:'contact'};
 for(const [key,element] of Object.entries(targets))if(element&&!element.id)element.id=ids[key];
 const pageTop=element=>scrollY+element.getBoundingClientRect().top;
 let openedAt=0;
 const setOpen=open=>{
  root.toggleAttribute('data-open',open);links.inert=mobile.matches&&!open;
  toggle.setAttribute('aria-expanded',String(open));toggle.setAttribute('aria-label',open?'Close navigation':'Open navigation');
  if(open)openedAt=scrollY;
 };
 const close=()=>setOpen(false);
 close();
 const position=key=>{
  const header=0; // The transparent navbar leaves with native scrolling.
  if(key==='home')return 0;
  if(key==='contact'&&targets.contact)return pageTop(targets.contact);
  if(key==='about'&&hero&&aboutPanel)return hero.hasAttribute('data-poster-only')?pageTop(aboutPanel):pageTop(hero)+heroMetrics(innerHeight).range;
  if(key==='about'&&network)return pageTop(network);
  if(key==='achieve'&&network&&fact){
   const height=network.querySelector('[data-network-stage]').clientHeight;
   return pageTop(network)+fact.offsetTop-(height+header-fact.offsetHeight)/2;
  }
  if(!journey||!services)return targets[key]?pageTop(targets[key]):0;
  const height=innerHeight,width=journey.clientWidth;
  const phases=journeyPhases(0,width),base=pageTop(journey);
  if(key==='why'&&why){
   const top=Math.max(header+24,(height+header-why.offsetHeight)/2);
   const progress=TITLE_START+(1-top/height)/CONTENT_SPEED;
   return base+(phases.servicesRange-entryViewports(width)+progress*phases.desertRange)*height;
  }
  if(key==='services'){
   // Arrive at the opening pose; subsequent scrolling starts the journey.
   return base;
  }
  return base;
 };
 const go=key=>{
  close();
  const top=Math.max(0,position(key));
  scrollPageTo(top, {immediate:reduced.matches});
  history.pushState(null,'',`#${ids[key]}`);
  if(key==='contact')targets.contact?.focus({preventScroll:true});
  for(const link of root.querySelectorAll('[data-nav]')){
   if(link.dataset.nav===key)link.setAttribute('aria-current','location');else link.removeAttribute('aria-current');
  }
 };
 root.addEventListener('click',event=>{
  if(event.target===root||event.target===links){close();return}
  const link=event.target.closest('a[data-nav],a.nav_logo');
  if(!link||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||event.button!==0)return;
  const destination=new URL(link.href,location.href);
  if(destination.origin!==location.origin||destination.pathname!==location.pathname)return;
  event.preventDefault();go(link.dataset.nav||'home');
 },options);
 toggle.addEventListener('click',()=>setOpen(!root.hasAttribute('data-open')),options);
 document.addEventListener('click',event=>{
  if(!root.contains(event.target))close();
  const link=event.target.closest('#footer a[data-footer-nav]');
  if(!link||!targets[link.dataset.footerNav]||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||event.button!==0)return;
  event.preventDefault();go(link.dataset.footerNav);
 },options);
 document.addEventListener('keydown',event=>{
  if(!root.hasAttribute('data-open'))return;
  if(event.key==='Escape'){close();toggle.focus();return}
  if(event.key==='Tab'){
   const focusable=[...root.querySelectorAll('a[href],button:not(:disabled)')];
   const first=focusable[0],last=focusable.at(-1);
   if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus()}
   else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus()}
  }
 },options);
 window.addEventListener('scroll',()=>{if(root.hasAttribute('data-open')&&Math.abs(scrollY-openedAt)>8)close()},{...options,passive:true});
 mobile.addEventListener('change',()=>close(),options);
 return ()=>{abort.abort();close();links.inert=false;disposeMotion()};
}
