import {test} from 'node:test';
import assert from 'node:assert/strict';
import {defenseGuide} from '../lib/defense-guide.mjs';
test('dual typing multiplies weaknesses, cancels neutral damage and respects immunity',()=>{
 const row=new Map(defenseGuide(['불꽃','비행']));
 assert.ok(row.get(4).includes('바위'));
 assert.ok(row.get(0).includes('땅'));
 assert.ok(row.get(.25).includes('풀'));
 assert.ok(![...row.values()].flat().includes('얼음'));
 assert.deepEqual(defenseGuide(['물','물']),defenseGuide(['물']));
 assert.deepEqual(defenseGuide(['unknown']),[]);
});
