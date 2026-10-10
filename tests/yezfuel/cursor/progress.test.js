import test from 'node:test';
import assert from 'node:assert/strict';
import {mountProgressCursor,scrollProgress} from '../../../src/features/yezfuel/cursor/progress.js';

test('page progress handles overscroll, reverse travel, resizing and short pages',()=>{
 assert.equal(scrollProgress(0,10000,1000),0);
 assert.equal(scrollProgress(4500,10000,1000),.5);
 assert.equal(scrollProgress(9000,10000,1000),1);
 assert.equal(scrollProgress(2250,10000,1000),.25);
 assert.equal(scrollProgress(4500,19000,1000),.25);
 assert.equal(scrollProgress(-40,10000,1000),0);
 assert.equal(scrollProgress(12000,10000,1000),1);
 assert.equal(scrollProgress(0,500,1000),0);
});

test('cursor respects touch, keyboard, reduced motion, dynamic page height and teardown',()=>{
 class Surface extends EventTarget {
  attrs=new Set();style={};
  setAttribute(key){this.attrs.add(key)}
  removeAttribute(key){this.attrs.delete(key)}
  toggleAttribute(key,on){on?this.attrs.add(key):this.attrs.delete(key)}
  closest(){return null}
 }
 const doc=new Surface(),win=new Surface(),root=new Surface(),ring=new Surface(),html=new Surface();
 const fine=new Surface(),reduced=new Surface(),forced=new Surface();
 fine.matches=true;reduced.matches=true;forced.matches=false;
 doc.documentElement=html;doc.body={};doc.hidden=false;doc.elementFromPoint=()=>null;doc.querySelector=()=>null;
 html.scrollHeight=10000;win.scrollY=4500;win.innerHeight=1000;
 root.querySelector=()=>ring;
 let resize,disconnected=false,id=0;
 const frames=new Map();
 const globals={document:doc,window:win,matchMedia:q=>q.includes('forced-colors')?forced:q.includes('reduced-motion')?reduced:fine,
  requestAnimationFrame:callback=>{frames.set(++id,callback);return id},cancelAnimationFrame:frame=>frames.delete(frame),
  MutationObserver:class {observe(){}disconnect(){}},
  ResizeObserver:class {constructor(fn){resize=fn}observe(){}disconnect(){disconnected=true}}};
 const previous=Object.fromEntries(Object.keys(globals).map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]));
 Object.assign(globalThis,globals);
 const emit=(type,properties={})=>{const event=new Event(type);Object.assign(event,properties);doc.dispatchEvent(event)};
 const flush=()=>{for(const [key,fn] of [...frames]){frames.delete(key);fn(100)}};
 try{
  const destroy=mountProgressCursor(root);
  assert.equal(frames.size,0,'no idle animation loop');
  emit('pointermove',{pointerType:'touch',clientX:50,clientY:50});
  assert.equal(root.attrs.has('data-visible'),false);
  emit('pointermove',{pointerType:'mouse',clientX:80,clientY:120});flush();
  assert.equal(root.style.transform,'translate3d(80px,120px,0)');
  assert.equal(ring.style.strokeDashoffset,'50');
  assert.equal(frames.size,0,'reduced motion settles immediately');
  html.scrollHeight=19000;resize();flush();
  assert.equal(ring.style.strokeDashoffset,'75');
  emit('keydown',{key:'Tab'});
  assert.equal(html.attrs.has('data-progress-cursor'),false,'native keyboard focus restores the native cursor');
  emit('pointermove',{pointerType:'mouse',clientX:80,clientY:120});flush();
  fine.matches=false;fine.dispatchEvent(new Event('change'));
  assert.equal(root.attrs.has('data-visible'),false);
  fine.matches=true;emit('pointermove',{pointerType:'mouse',clientX:90,clientY:130});
  destroy();
  assert.equal(disconnected,true);assert.equal(frames.size,0);
  emit('pointermove',{pointerType:'mouse',clientX:100,clientY:140});
  assert.equal(root.attrs.has('data-visible'),false,'listeners removed on disconnect');
 }finally{
  for(const [key,descriptor] of Object.entries(previous)){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key]}
 }
});
