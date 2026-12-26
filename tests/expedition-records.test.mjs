import {test} from 'node:test';
import assert from 'node:assert/strict';
import {expeditionRecords} from '../lib/expedition-records.mjs';
import {classicGameView,applyClassicAction} from '../lib/rogue-classic-game.mjs';
import {createFixture} from './browser/ui-readability/fixture.mjs';
test('records include only ended slots and prior archives and exclude combat state',()=>{
 const doc=createFixture('battle'),s=doc.classic,r=s.slots[s.activeSlot];
 assert.deepEqual(expeditionRecords({}),[]);
 s.history=[{result:'battle',wave:4,endedAt:12,party:r.party}];
 assert.equal(expeditionRecords(doc).length,1);
 r.screen='victory';r.wave=200;r.endedAt=100;
 const before=structuredClone(doc),records=expeditionRecords(doc);
 assert.deepEqual(doc,before);
 assert.deepEqual(records.map(x=>x.wave),[200,4]);
 assert.ok(!('combat' in records[0])&&!('moves' in records[0].party[0]));
 applyClassicAction(doc,{action:'selectSlot',slot:s.activeSlot});
 const view=classicGameView(doc);
 assert.equal(view.run.screen,'victory');assert.equal(view.battle,null);
});
