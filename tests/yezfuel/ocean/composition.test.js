import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {updateHeroCamera} from '../../../src/features/yezfuel/ocean/hero-camera.js';
import {worldJourney, applyJourneyCamera} from '../../../src/features/yezfuel/ocean/world-journey.js';
import {heroComposition, shipCenterProgress, COMPOSITION_END} from '../../../src/features/yezfuel/ocean/composition.js';

test('paper starts when the vessel reaches the actual camera center', () => {
  for (const [width,height] of [[1440,900],[1024,768],[390,844],[844,390]]) {
    const offset = {x:0,y:.3,z:-.3};
    const mobile = width < 1024, progress = shipCenterProgress(mobile,offset) * 4;
    const camera = new T.PerspectiveCamera(10,width/height,.5,700), pointer = new T.Vector2();
    updateHeroCamera(camera,1,pointer,pointer,mobile,false);
    const journey = worldJourney(progress,mobile);
    applyJourneyCamera(camera,journey.distance);
    const vessel = new T.Vector3(journey.ship.x,-.15+offset.y,journey.ship.z+offset.z).project(camera);
    assert.ok(Math.abs(vessel.y)<1e-12);
    const before = heroComposition(progress-.01,mobile,offset), at = heroComposition(progress,mobile,offset);
    assert.equal(before.expansion,0);
    assert.equal(at.expansion,0);
    assert.ok(at.headingOpacity>0 && at.headingOpacity<1,'title fades while ship remains in view');
    assert.ok(heroComposition(progress+.1,mobile,offset).expansion>0);
  }
});

test('opaque sheet reaches all viewport edges before native departure', () => {
  for (const mobile of [false,true]) {
    const start = heroComposition(0,mobile);
    assert.equal(start.headingOpacity,1);
    assert.ok(start.panelY>=1,'paper cannot flash in the original hero');
    for (const p of [COMPOSITION_END*4,3.75,4,5]) {
      const pose=heroComposition(p,mobile);
      assert.equal(pose.headingOpacity,0);
      assert.equal(pose.panelY,0);
      assert.equal(pose.scaleX,1);
      assert.equal(pose.scaleY,1);
      assert.ok(pose.complete);
    }
  }
});

test('forward, reverse and rapid jumps return identical continuous composition states', () => {
  for (const mobile of [false,true]) for (const offset of [undefined,{y:.3305656538956927,z:-.3}]) {
    const samples=Array.from({length:1001},(_,i)=>i*4/1000);
    const forward=samples.map(p=>heroComposition(p,mobile,offset));
    const backward=[...samples].reverse().map(p=>heroComposition(p,mobile,offset)).reverse();
    assert.deepEqual(forward,backward);
    for(let i=1;i<forward.length;i++) {
      const a=forward[i-1],b=forward[i];
      assert.ok(b.headingOpacity<=a.headingOpacity);
      assert.ok(b.panelY<=a.panelY);
      assert.ok(b.scaleX>=a.scaleX && b.scaleY>=a.scaleY);
      assert.ok(Math.abs(b.panelY-a.panelY)<.007,'no discontinuity at any phase boundary');
    }
    for(const p of [4,0,3,1,4,2,0]) assert.deepEqual(heroComposition(p,mobile,offset),forward[p*250]);
  }
});

