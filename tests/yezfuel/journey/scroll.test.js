import test from 'node:test';
import assert from 'node:assert/strict';
import {journeyPhases,mobileContinuationProgress,MOBILE_CENTER_END,desktopContinuation} from '../../../src/features/yezfuel/journey/continuation.js';
import {serviceLayout,servicesAt} from '../../../src/features/yezfuel/services/timeline.js';
import {storyAt} from '../../../src/features/yezfuel/experience/scene/story.js';
import {trustTransition} from '../../../src/features/yezfuel/trust/transition.js';

test('mobile services and Why Us text follow a swipe at near native speed',()=>{
 const width=390,height=844;
 const phases=journeyPhases(0,width);
 const layout=serviceLayout(width,height,{ribbonHeight:1615});
 const start=journeyPhases(1,width),end=journeyPhases(1+100/height,width);
 const servicesTravel=servicesAt(start.services,layout).ribbonY-servicesAt(end.services,layout).ribbonY;
 assert.ok(servicesTravel>=75&&servicesTravel<=125,`${servicesTravel} pixels of services movement per 100 pixels of scroll`);
 const before=storyAt(journeyPhases(phases.servicesRange+1,width).desert).heading.y;
 const after=storyAt(journeyPhases(phases.servicesRange+1+100/height,width).desert).heading.y;
 assert.ok((before-after)*height>=75&&(before-after)*height<=125);
 assert.ok(phases.total<=9,'Mobile must not require the old 26-screen pinned journey');
});

test('mobile truck projections stay aligned through the shorter shared handoff',()=>{
 for(const width of [320,390,430,767]){
  const {servicesRange,total}=journeyPhases(0,width);
  for(const progress of [MOBILE_CENTER_END,.98,.99,1,.99,MOBILE_CENTER_END]){
   const shared=journeyPhases(progress*servicesRange,width);
   assert.ok(Math.abs(shared.desert-mobileContinuationProgress(progress))<1e-12);
  }
  const end=journeyPhases(total,width);
  assert.ok(Math.abs(end.desert-1)<1e-12);
  assert.equal(trustTransition(end.desert,width,844).interactive,true);
  assert.equal(storyAt(end.desert).white,1);
 }
});

test('desktop timing and departure stay unchanged',()=>{
 for(const width of [768,1024,1440]){
  const phases=journeyPhases(0,width);
  assert.ok(Math.abs(phases.servicesRange-10.682)<1e-12);
  assert.ok(Math.abs(phases.total-24.682)<1e-12);
  assert.equal(phases.desertRange,15);
  assert.equal(desktopContinuation(0,900).progress,.464);
  assert.equal(desktopContinuation(1,900).desertY,0);
  assert.equal(journeyPhases(phases.total,width).desert,1);
 }
});
