import assert from 'node:assert/strict';
import heights from '../data/battle-heights.json' with {type:'json'};
import {classicSpeciesScale} from '../lib/rogue-battle-scale.mjs';
const s=mon=>classicSpeciesScale(mon,heights);
assert.ok(s({id:25})<s({id:1}));
assert.ok(s({id:1})<s({id:150}));
assert.ok(s({id:3,battleAppearance:'venusaur-mega'})>s({id:3,battleAppearance:'venusaur'}));
assert.ok(s({id:321})<=1.35);
assert.equal(s({id:999999}),1);
assert.equal(classicSpeciesScale({id:1},{byId:{'1':-10},byKey:{}}),1);
assert.equal(classicSpeciesScale({id:1,battleAppearance:'invalid'},{byId:{'1':1},byKey:{invalid:NaN}}),1.14);
console.log('Battle species/form height scale: distinction, bounds and fallback passed');
import {stageFootprint} from '../lib/rogue-battle-scale.mjs';
for(const own of [false,true])for(const multi of [false,true])for(const pref of [.85,1,1.15])for(const shape of [[1,1],[1,.25],[.25,1],[.47,.63]])for(const aspect of [1.4,16/9,2.1]){
 const [w,h]=shape;
 const widths=[.82,1.1,1.35].map(stature=>stageFootprint(own,multi,stature,pref,aspect,w,h));
 assert.ok(widths[0]<=widths[1]&&widths[1]<=widths[2]);
 for(const width of widths){
  assert.ok(width>0&&width*w<=(multi?.133:own?.293:.221)+1e-6);
  assert.ok(width*h*aspect<=(multi?.255:own?.437:.273)+1e-6);
 }
}
assert.equal(stageFootprint(true,false,1,1,16/9,1,1),stageFootprint(true,false,1,1,16/9,.5,.5)*.5);
