import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { build } from 'esbuild';
import {battleReadingMs} from '../components/battle-reading.mjs';

await fs.mkdir('.sites-runtime/tests', { recursive: true });
await build({
  entryPoints: ['hooks/use-battle-playback.ts'],
  outfile: '.sites-runtime/tests/battle-playback.mjs',
  bundle: true, format: 'esm', platform: 'node', external: ['react'],
});
const { BattlePlaybackController, BattleSubmissionGate, battleDisplay, applyBattleEvent } = await import('../.sites-runtime/tests/battle-playback.mjs');
const event = { side: 0, type: 'water', category: 'special', hit: true };

assert.equal(battleReadingMs('효과가 굉장했다!'),1800);
assert.equal(battleReadingMs('기술에 맞은 상대는 다음 턴에 움직일 수 없다.')>1800,true);
assert.equal(battleReadingMs('마비!', 'slow'),2700);
assert.equal(battleReadingMs('마비!', 'fast'),0);
assert.equal(battleReadingMs('  '),0);
assert.equal(battleReadingMs('가'.repeat(120)),5000);
{
 const frames=[],done=[];
 const controller=new BattlePlaybackController({
  durationMs:24,minimumDisplayMs:e=>e.text?75:0,speed:()=>2,gapMs:0,
  onFrame:f=>frames.push({...f,at:performance.now()}),onEventCompleted:f=>done.push(f.index)
 });
 await controller.play([{...event,text:'명중!'},event],'text');
 const visible=frames.filter(f=>f.event);
 assert.equal(visible.length,2);
 assert.equal(visible[0].durationMs,12,'text must not stretch an attack');
 assert.ok(visible[1].at-visible[0].at>=69,'2x playback must leave the reading time intact');
 assert.deepEqual(done,[0,1]);
 assert.ok(frames.some(f=>f.playing&&!f.event&&f.at>visible[0].at&&f.at<visible[1].at));
 const interrupted=new BattlePlaybackController({onFrame(){},onEventCompleted:()=>done.push(-1),durationMs:1,minimumDisplayMs:()=>2000});
 const active=interrupted.play([event],'interrupt');
 await new Promise(resolve=>setTimeout(resolve,16));
 interrupted.cancel();
 assert.equal(await active,false);
 assert.deepEqual(done,[0,1]);
}

let frames = [];
const queue = new BattlePlaybackController({ onFrame: frame => frames.push(frame), durationMs: 1, gapMs: 0 });
assert.equal(await queue.play([event, event], 'match:revision:1'), true);
const active = frames.filter(frame => frame.event);
assert.equal(active.length, 2);
assert.notEqual(active[0].eventKey, active[1].eventKey);
assert.equal(frames.at(-1).anim, '');
const count = frames.filter(frame => frame.event).length;
assert.equal(await queue.play([event], 'match:revision:1'), false);
assert.equal(frames.filter(frame => frame.event).length, count, 'Duplicate revisions must not replay events');
assert.equal(frames.at(-1).playing, false, 'A duplicate completion must release the presentation lock');

frames = [];
const reduced = new BattlePlaybackController({ onFrame: frame => frames.push(frame), durationMs: 10000, reducedMotion: () => true });
assert.equal(await reduced.play([event, event], 'reduce:1'), true);
assert.equal(frames.filter(frame => frame.event).length, 0);
assert.equal(frames.at(-1).anim, '');

frames = [];
const cancellable = new BattlePlaybackController({ onFrame: frame => frames.push(frame), durationMs: 10000 });
const pending = cancellable.play([event, event], 'cancel:1');
cancellable.cancel();
assert.equal(await pending, false);
assert.equal(frames.at(-1).anim, '');

const superseded = cancellable.play([event], 'old:2');
const current = cancellable.play([], 'new:3');
assert.equal(await superseded, false);
assert.equal(await current, true);

let preference = false;
const toggled = new BattlePlaybackController({ onFrame() {}, reducedMotion: () => preference, durationMs: 10000 });
const toggledResult = toggled.play([event, event], 'preference:1');
preference = true;
toggled.skipDelays();
assert.equal(await toggledResult, true, 'Changing preference must apply the completed server response');

const remount = new BattlePlaybackController({ onFrame() {}, durationMs: 10000 });
const interruptedMount = remount.play([event], 'strict-mode');
remount.cancel();
assert.equal(await interruptedMount, false);
assert.equal(await remount.play([], 'strict-mode'), true, 'StrictMode cancellation must not poison the source key');

const dynamicFrames = [];
const dynamic = new BattlePlaybackController({onFrame:frame=>dynamicFrames.push(frame),durationMs:20,gapMs:0,maxDurationMs:events=>events.some(item=>item.kind==='switch')?60:5});
assert.equal(await dynamic.play([{side:0,kind:'switch'},event],'dynamic:1'),true);
assert.equal(dynamicFrames.filter(frame=>frame.event).length,2,'A switch-specific budget preserves subsequent events in order');
assert.ok(dynamicFrames.find(frame=>frame.event?.kind==='switch').durationMs>5,'Switch event is not compressed to the default budget');

const gate = new BattleSubmissionGate();
assert.equal(gate.enter('decision:1'), true);
assert.equal(gate.enter('decision:1'), false, 'Same-render double commands are blocked');
gate.reset('decision:2');
assert.equal(gate.enter('decision:2'), true);
gate.release('decision:1');
assert.equal(gate.enter('decision:2'), false, 'An old request must not release the new command');
gate.release('decision:2');
assert.equal(gate.enter('decision:2'), true);

const sample = { teams: [[{boxId:'a',hp:10,maxHp:30}], [{boxId:'b',hp:4,maxHp:40},{boxId:'c',hp:20,maxHp:40}]], before: [[{boxId:'a',hp:30,maxHp:30}], [{boxId:'b',hp:40,maxHp:40},{boxId:'c',hp:40,maxHp:40}]], active:[0,1], beforeActive:[0,0] };
const legacySprite={teams:[[{boxId:'p',id:4,battleAppearance:'charmander',sourceBackImage:'back.png',hp:5}],[]],before:[[{boxId:'p',id:4,battleAppearance:'charmander',hp:10}],[]],active:[0,0]};
assert.equal(battleDisplay(legacySprite,true).teams[0][0].sourceBackImage,'back.png');
assert.equal(battleDisplay(legacySprite,true).teams[0][0].hp,10,'legacy recovery cannot replace earlier HP');
for(const changed of [{id:5},{boxId:'other'},{battleAppearance:'charizardmegax'},{shiny:true}]){const different=structuredClone(legacySprite);Object.assign(different.teams[0][0],changed);assert.equal(battleDisplay(different,true).teams[0][0].sourceBackImage,undefined,'do not borrow an image from a different individual or form');}
const explicit=structuredClone(legacySprite);explicit.before[0][0].sourceBackImage=null;assert.equal(battleDisplay(explicit,true).teams[0][0].sourceBackImage,null,'an explicit earlier image decision wins');
const ambiguous=structuredClone(legacySprite);ambiguous.teams[0].push({...ambiguous.teams[0][0]});assert.equal(battleDisplay(ambiguous,true).teams[0][0].sourceBackImage,undefined,'duplicate identifiers are ambiguous');
let display = battleDisplay(sample, true);
assert.equal(display.teams[1][0].hp, 40, 'The final HP must not leak into the pre-impact view');
display = applyBattleEvent(display, {side:0,targetSide:1,boxId:'b',kind:'damage',hp:4,maxHp:40,amount:36});
assert.equal(display.teams[1][0].hp, 4);
assert.equal(display.teams[0][0].hp, 30);
display = applyBattleEvent(display, {side:1,targetSide:1,boxId:'c',kind:'switch',teamIndex:1,hp:40,maxHp:40});
assert.equal(display.active[1],1);
display = applyBattleEvent(display, {side:1,targetSide:0,boxId:'a',kind:'damage',hp:10,maxHp:30,amount:20});
assert.equal(display.teams[0][0].hp,10,'Absolute side numbers must remain correct for side=1 viewers');
const doubles={teams:[[{boxId:'left',hp:30,maxHp:30},{boxId:'right',hp:30,maxHp:30},{boxId:'nextLeft',hp:20,maxHp:20},{boxId:'nextRight',hp:25,maxHp:25}],[{boxId:'foeLeft',hp:30,maxHp:30},{boxId:'foeRight',hp:30,maxHp:30}]],active:[0,0],activeBySide:[[0,1],[0,1]]};
let shown=battleDisplay(doubles);
shown=applyBattleEvent(shown,{kind:'switch',side:0,activeSlot:1,boxId:'nextRight',hp:25,maxHp:25});
assert.deepEqual(shown.activeBySide,[[0,3],[0,1]],'A right-slot switch must leave the other three actors intact');
shown=applyBattleEvent(shown,{kind:'switch',side:0,activeSlot:0,boxId:'nextLeft',hp:20,maxHp:20});
assert.deepEqual(shown.activeBySide,[[2,3],[0,1]],'Sequential switch events preserve each side and slot');
console.log('Battle playback cancellation, revision deduplication, unique FX keys, and reduced motion: passed');
