import test from 'node:test';
import assert from 'node:assert/strict';
import {spring,particleTarget} from '../../../src/features/yezfuel/footer/particles.js';

test('pointer scatters only nearby pixels and all targets return to the exact wordmark',()=>{
 const pointer={active:true,x:100,y:100};
 const near=particleTarget(120,100,pointer,100,.5);
 assert.ok(near.x>120);assert.ok(near.scale<1);
 assert.deepEqual(particleTarget(220,100,pointer,100,.5),{x:220,y:100,angle:0,scale:1});
 assert.deepEqual(particleTarget(120,100,{...pointer,active:false},100,.5),{x:120,y:100,angle:0,scale:1});
 const center=particleTarget(100,100,pointer,100,.2);
 assert.ok(Object.values(center).every(Number.isFinite));
});

test('particle recovery is frame-rate independent and settles without drift',()=>{
 for(const fps of [20,30,60,120]){
  let x=300,velocity=-100;
  for(let i=0;i<fps;i++)[x,velocity]=spring(x,velocity,100,1/fps);
  const exact=spring(300,-100,100,1);
  assert.ok(Math.abs(x-exact[0])<1e-9);
  assert.ok(Math.abs(velocity-exact[1])<1e-9);
  assert.ok(Math.abs(x-100)<.01);
 }
 assert.deepEqual(spring(100,0,100,1/60),[100,0]);
});
