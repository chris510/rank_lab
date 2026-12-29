import {test} from 'node:test';
import assert from 'node:assert/strict';
import {verifiedPicks} from '../web/moments.mjs';

const file = {name: 'match.webm',size: 5000};
const point = {Kind:'fight',GameMS:30000,VideoMS:8000};
const index = {Version:1, Name:file.name,Size:file.size,ElapsedMS:14000,Picks:[point]};
test('markers only bind to consistent recordings and valid targets', () => {
  assert.deepEqual(verifiedPicks(index,file,14000),[point]);
  for (const bad of [{Name:'other.mp4'},{Size:500},{Version:2},{Picks:[point,point,point,point]},
    {ElapsedMS:18000}, {Picks:[{...point,VideoMS:-1}]}, {Picks:[{...point,VideoMS:14000}]},
    {Picks:[{...point,Kind:'constructor'}]}, {Picks:[{...point,GameMS:'30000'}]}]) {
    assert.throws(() => verifiedPicks({...index,...bad},file,14000));
  }
});
