import test from 'node:test';
import assert from 'node:assert/strict';
import {trustTransition,TRUST_HANDOFF_START,TRUST_HANDOFF_END} from '../../../src/features/yezfuel/trust/transition.js';

test('Trust wipe completely enters and exits without moving its content',()=>{
 for(const [width,height] of [[390,844],[1024,720],[1280,720],[2560,1080],[844,390]]){
  const before=trustTransition(TRUST_HANDOFF_START,width,height);
  const after=trustTransition(TRUST_HANDOFF_END,width,height);
  assert.equal(before.edge,0);assert.equal(before.opacity,0);
  assert.equal(after.edge,1);assert.equal(after.opacity,1);assert.equal(after.blur,0);
  assert.equal(after.vertical,width<768);
 }
});

test('one shared phase reverses exactly, including a fast skip in either direction',()=>{
 const states=[0,.74,.8,.88,.94,1,.88,.74,0].map(p=>trustTransition(p,1280,720));
 assert.deepEqual(states[3],states[6]);assert.deepEqual(states[1],states[7]);assert.deepEqual(states[0],states[8]);
 for(const state of states){
  assert.ok(state.edge>=0&&state.edge<=1);
  assert.ok(state.opacity>=0&&state.opacity<=1);
  assert.ok(!('contentY' in state),'No translating or staggered Trust content');
 }
});

test('reduced motion uses the existing white completion',()=>{
 const options={reduced:true};
 assert.equal(trustTransition(.9,390,844,options).paperOpacity,0);
 const middle=trustTransition(.9735,390,844,options);
 assert.equal(middle.edge,1);
 assert.ok(Math.abs(middle.paperOpacity-.5)<1e-10);
 const end=trustTransition(1,390,844,options);
 assert.equal(end.paperOpacity,1);assert.equal(end.interactive,true);
});
