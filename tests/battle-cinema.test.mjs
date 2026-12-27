import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import names from '../data/rogue-ui-names.json' with {type:'json'};
import {sceneryKey,sceneryUrl} from '../components/arena-scene.mjs';
import {choreography,recipients,sceneDuration} from '../components/battle-choreography.mjs';
import {classicSlotSummaries} from '../lib/rogue-classic-state.mjs';
import {createFixture} from './browser/ui-readability/fixture.mjs';
import {applyClassicAction,classicGameView} from '../lib/rogue-classic-game.mjs';

test('Every classic biome and route resolves to a different local WebP',()=>{
 const ids=Object.keys(names.biomesById);
 assert.equal(new Set(ids.map(sceneryKey)).size,ids.length);
 for(const id of [...ids,'stadium']){
  const path=sceneryUrl(id);
  assert.equal(sceneryUrl(sceneryKey(id)),path);
  assert.notEqual(path,sceneryUrl(id,true));
  assert.equal(readFileSync('public'+sceneryUrl(id,true)).toString('ascii',8,12),'WEBP');
  assert.equal(readFileSync('public'+path).toString('ascii',8,12),'WEBP');
 }
 assert.equal(sceneryKey('city'),'metropolis');
 assert.equal(sceneryKey('../../unknown'),'meadow');
});
test('A spread attack follows only confirmed recipients, once per target, within this action',()=>{
 const move={kind:'move',actorBoxId:'a',moveId:'surf',side:0,type:'water',category:'special'};
 const hit={...move,kind:'damage',amount:19,hit:true,targetSide:1,targetBoxId:'b'};
 const events=[move,hit,hit,{...hit,hit:false,targetBoxId:'c'},{...hit,amount:0,targetBoxId:'d'},
  {...hit,actorBoxId:'other',targetBoxId:'e'},{...hit,targetSide:0,targetBoxId:'friend'},move,{...hit,targetBoxId:'next'}];
 assert.deepEqual(recipients(events,0),[{side:1,id:'b'},{side:0,id:'friend'}]);
 for(const kind of ['miss','immune','switch'])assert.deepEqual(recipients([move,{...hit,kind}],0),[]);
 assert.equal(choreography(move),'spray');
 assert.equal(choreography({...move,moveId:'breakneckblitz'}),'');
 assert.equal(choreography({...move,moveId:'growl',category:'status'}),'weaken');
 assert.equal(choreography(hit),'');
 assert.ok(sceneDuration({...move,moveId:'quickattack'})<sceneDuration(move));
});
test('A real classic turn animates from the actor to the damaged target and previews current HP',()=>{
 const doc=createFixture('pp-empty');
 doc.classic.slots[0].biome=13;
 applyClassicAction(doc,{action:'turn',command:{type:'move',move:'ember'}});
 const {events}=classicGameView(doc).battle;
 const index=events.findIndex(e=>e.kind==='move'&&e.moveId==='ember');
 assert.equal(choreography(events[index]),'burst');
 assert.deepEqual(recipients(events,index),[{side:1,id:'foe'}]);
 const run=doc.classic.slots[0];
 run.combat.teams[0][0].hp=2;
 const slot=classicSlotSummaries(doc)[0];
 assert.equal(slot.biomeName,'동굴');
 assert.equal(slot.party[0].hp,2);
 assert.ok(slot.party[0].maxHp>2);
});
