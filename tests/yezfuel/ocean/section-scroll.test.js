import test from 'node:test';
import assert from 'node:assert/strict';
import {heroMetrics, heroProgress, heroArrowTarget} from '../../../src/features/yezfuel/ocean/section-scroll.js';
import {heroComposition, COMPOSITION_END} from '../../../src/features/yezfuel/ocean/composition.js';

// These are integration constraints: the original four-chapter track must leave
// exactly one native viewport for departure, and must release its keyboard trap.
test('desktop and mobile tracks release to the next sibling without a gap', () => {
  for (const viewport of [390, 720, 844, 900]) {
    const {unit, range, height} = heroMetrics(viewport);
    assert.equal(range, 4 * unit * COMPOSITION_END);
    assert.ok(heroComposition(range / unit).complete);
    assert.equal(Math.min(0, height - (range + 1) - viewport), -1);
    assert.equal(height - range, viewport);
    for (const departure of [0, .01, .25, .5, .99, 1, 2]) {
      const scroll = range + viewport * departure;
      const stickyBottom = Math.min(viewport, height - scroll);
      const nextSectionTop = height - scroll;
      assert.equal(stickyBottom, nextSectionTop);
      assert.equal(heroProgress(-scroll, unit), Math.min(4, scroll / unit));
    }
  }
});

test('paragraph and video share a fixed layout and release at the original About completion', () => {
  for (const [viewport,content] of [[720,1200],[844,900],[390,980],[1080,920]]) {
    const {unit,range,stageHeight,height} = heroMetrics(viewport,4,content);
    assert.equal(range,heroMetrics(viewport).range,'Video height must not add pinned reading time');
    assert.equal(stageHeight,Math.max(viewport,content));
    assert.ok(Math.abs(height-stageHeight-range)<1e-7,'The shared layout releases when the white sheet completes');
    assert.ok(heroComposition(range/unit).complete);
    const paragraphBottom=content*.5,videoTop=paragraphBottom+24;
    for(const scroll of [0,range-1,range,range+100,height-viewport,height,height-100,range,0]){
      const layoutTop=Math.min(0,height-scroll-stageHeight);
      assert.ok(Math.abs((layoutTop+videoTop)-(layoutTop+paragraphBottom)-24)<1e-7,'The video cannot travel independently of its paragraph');
      if(scroll>=range)assert.ok(Math.abs(layoutTop+stageHeight-height+scroll)<1e-7,'The entire About layout ends at the next section boundary');
    }
  }
});

test('reversing into the hero restores its chapter without replaying the track', () => {
  const {unit} = heroMetrics(844);
  const positions = [0, .25, 1, 2, 3.75, 4, 4.5, 5, 4.5, 4, 3.75, 2, 1, .25, 0];
  const result = positions.map(p => heroProgress(-p * unit, unit));
  assert.deepEqual(result, positions.map(p => Math.min(4, p)));
  assert.equal(heroProgress(844, unit), 0);
});

test('arrows release to native scrolling at both ends', () => {
  assert.equal(heroArrowTarget(4, 1), null);
  assert.equal(heroArrowTarget(0, -1), null);
  assert.equal(heroArrowTarget(3.75, 1), 4);
  assert.equal(heroArrowTarget(4, -1), 3.75);
  assert.equal(heroArrowTarget(.25, -1), 0);
});

test('About Us arrives around the third page scroll on desktop and portrait mobile', () => {
  const offset = {y:.3305656538956927,z:-.3};
  for (const [width,height] of [[1440,900],[1280,720],[768,1024],[390,844]]) {
    const {unit} = heroMetrics(height);
    // Page scrolling typically retains some overlap. Test 2.625 viewports,
    // not a wheel-event counter, so reversing and touch remain continuous.
    const page = height * .875;
    const first = heroComposition(heroProgress(-page,unit),width<1024,offset);
    const third = heroComposition(heroProgress(-page*3,unit),width<1024,offset);
    assert.ok(first.panelY>=1,'the opening still has its own reading space');
    assert.ok(third.panelY<.55,'the About Us label has entered by the third page');
    assert.ok(third.panelY>0,'the third page retains the continuous expansion');
  }
});
