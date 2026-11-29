import assert from 'node:assert/strict';
import {test} from 'node:test';
import {pose,cameraAt} from '../render/motion.mjs';
test('scrubbing and rendering sample exactly the same pose',()=>{
  for(const style of ['orbit','push','pan']){
    const expected=cameraAt(style,.48);
    cameraAt(style,.97);
    assert.deepEqual(cameraAt(style,.48),expected);
    assert.notDeepEqual(expected,cameraAt(style,.92));
  }
  assert.notDeepEqual(pose('sequence',1,4),pose('layers',1,4));
});
