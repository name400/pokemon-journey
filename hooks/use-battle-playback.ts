'use client';
import { useCallback, useEffect, useRef, useState } from 'react';

export type BattleVisualEvent = {
  kind?: string; side: number; targetSide?: number; boxId?: string; actorBoxId?: string;
  targetBoxId?: string; teamIndex?: number; type?: string; category?: string; hit?: boolean;
  move?: string; moveId?: string; text?: string; hp?: number; maxHp?: number; beforeHp?: number;
  amount?: number; status?: string | null; pokemon?: Record<string, any>; cause?: string;
  critical?: boolean; silent?: boolean; ball?: string; ballId?: string; shakes?: number; caught?: boolean;
  actorSide?: number; actorTeamIndex?: number; actorSlot?: number;
  targetSlot?: number; activeSlot?: number; slot?: number; transformation?: 'zpower' | 'dynamax-start' | 'dynamax-end' | 'terastallize';
  weather?: string; terrain?: string;
};
export type BattlePlaybackFrame = {
  anim: string; eventKey: string; event: BattleVisualEvent | null; index: number;
  playing: boolean; sourceKey: string; durationMs: number;
};
const idleFrame = (): BattlePlaybackFrame => ({ anim: '', eventKey: '', event: null, index: -1, playing: false, sourceKey: '', durationMs: 0 });
export function battleAnimationClass(event: BattleVisualEvent): string {
  const side = event.side === 1 ? 1 : 0;
  const type = /^[a-z]+$/.test(event.type || '') ? event.type : 'normal';
  const category = ['physical', 'special', 'status'].includes(event.category || '') ? event.category : 'physical';
  const kind = /^[a-z]+$/.test(event.kind || '') ? event.kind : 'move';
  return `event-actor-${side} event-kind-${kind} fx-${type} category-${category}${event.hit === true ? ' event-hit' : ''}`;
}

export type BattleDisplay = { teams: any[][]; active: number[]; activeBySide: number[][]; weather?:string; terrain?:string; weatherLocked?:boolean };
// Older single-battle snapshots omitted these presentation fields. Recover
// them only for the same individual and explicitly matching appearance.
function restoreLegacySpriteFields(mon:any, side:number, battle:any) {
  if(mon?.boxId==null||mon?.id==null||!mon?.battleAppearance)return mon;
  const candidates=(battle.teams?.[side]||[]).filter((current:any)=>current?.boxId!=null&&String(current.boxId)===String(mon.boxId));
  const current=candidates.length===1?candidates[0]:null;
  if(!current||current.id!==mon.id||current.battleAppearance!==mon.battleAppearance||!!current.shiny!==!!mon.shiny)return mon;
  const restored={...mon};
  for(const key of ['sourceImage','sourceBackImage','sourceShinyImage','sourceShinyBackImage','sourceAppearanceMissing'])if(!Object.prototype.hasOwnProperty.call(mon,key)&&Object.prototype.hasOwnProperty.call(current,key))restored[key]=current[key];
  return restored;
}
export function battleDisplay(battle: any, before = false, normalizeFainted = false, delayEntry = normalizeFainted): BattleDisplay {
  const teams = before && Array.isArray(battle.before) ? battle.before : battle.teams;
  const active = before && Array.isArray(battle.beforeActive) ? battle.beforeActive : battle.active;
  const multiple = before && Array.isArray(battle.beforeActiveBySide) ? battle.beforeActiveBySide : battle.activeBySide;
  const activeBySide = [0, 1].map(side => Array.isArray(multiple?.[side]) ? multiple[side].map((index: number) => Number.isInteger(index) ? index : -1) : [active?.[side] ?? 0]);
  const shownActive=[...(active||[0,0])];
  // New encounter DTOs already contain the incoming roster. Keep those slots
  // empty until their entry event, instead of showing them once before replay
  // and then making the same Pokémon enter again. Ordinary switches retain the
  // different outgoing member; later move-induced switches are not entry setup.
  if(before&&delayEntry)for(const event of (battle.events||[]) as BattleVisualEvent[]){
    if(event.kind==='move')break;if(event.kind!=='switch')continue;
    const side=event.targetSide??event.side,slot=event.targetSlot??event.activeSlot??event.slot??0;
    if(side!==0&&side!==1||!Number.isInteger(slot)||slot<0)continue;
    const id=event.targetBoxId??event.boxId??event.pokemon?.boxId,index=activeBySide[side]?.[slot];
    if(id!=null&&teams?.[side]?.[index]?.boxId!=null&&String(teams[side][index].boxId)===String(id)){activeBySide[side][slot]=-1;if(slot===0)shownActive[side]=-1;}
  }
  return { teams: (teams || [[], []]).map((team: any[],side:number) => team.map(mon => ({ ...(before ? restoreLegacySpriteFields(mon,side,battle) : mon), ...(normalizeFainted ? { fainted: Number.isFinite(mon.hp) && mon.hp <= 0 } : {}) }))), active: shownActive, activeBySide, weather:before&&typeof battle.beforeWeather==='string'?battle.beforeWeather:battle.weather||'',terrain:before&&typeof battle.beforeTerrain==='string'?battle.beforeTerrain:battle.terrain||'',weatherLocked:battle.weather==='fog'&&battle.beforeWeather==='fog' };
}
export type BattleEventLocation = { side: number; index: number; slot: number; boxId?: string };
/** Explicit identity wins over side/slot hints, including friendly fire and switches. */
export function battleEventLocation(display: BattleDisplay, event: BattleVisualEvent, role: 'actor' | 'target' = 'target'): BattleEventLocation | null {
  const actor = role === 'actor';
  const boxId = actor ? event.actorBoxId || (event.kind === 'move' ? event.boxId : undefined) : event.targetBoxId || (event.kind !== 'move' ? event.boxId : undefined);
  const sideHint = actor ? event.actorSide ?? event.side : event.targetSide ?? event.side;
  const bySide = display.activeBySide || display.active.map(index => [index]);
  // Legacy capture events identify the wild target in `side`/`boxId`, not the
  // thrower. Anchor the ball to a living active on the opposing side instead.
  if (actor && (event.kind === 'capture' || event.kind === 'captureAttempt') && !boxId) {
    const target = battleEventLocation(display, event, 'target');
    const side = event.actorSide === 0 || event.actorSide === 1 ? event.actorSide : target ? 1 - target.side : -1;
    if (side !== 0 && side !== 1) return null;
    const requested = event.actorSlot;
    const slot = Number.isInteger(requested) && requested! >= 0 && display.teams[side]?.[bySide[side]?.[requested!]]?.hp > 0 ? requested! : bySide[side]?.findIndex(index => display.teams[side]?.[index]?.hp > 0) ?? -1;
    const index = bySide[side]?.[slot];
    if (slot < 0 || !Number.isInteger(index) || !display.teams[side]?.[index]) return null;
    return { side, index, slot, boxId: display.teams[side][index].boxId };
  }
  if (boxId !== undefined) {
    for (const side of [sideHint === 1 ? 1 : 0, sideHint === 1 ? 0 : 1]) {
      const index = display.teams[side]?.findIndex(mon => String(mon.boxId) === String(boxId)) ?? -1;
      if (index >= 0) return { side, index, slot: bySide[side]?.indexOf(index) ?? -1, boxId: String(boxId) };
    }
    return null;
  }
  const side = sideHint === 1 ? 1 : 0;
  const explicitIndex = actor ? event.actorTeamIndex : event.teamIndex;
  const explicitSlot = actor ? event.actorSlot : event.targetSlot ?? event.activeSlot ?? event.slot;
  const index = Number.isInteger(explicitIndex) ? explicitIndex! : Number.isInteger(explicitSlot) ? bySide[side]?.[explicitSlot!] : bySide[side]?.length === 1 ? bySide[side][0] : -1;
  if (!Number.isInteger(index) || !display.teams[side]?.[index]) return null;
  return { side, index, slot: bySide[side]?.indexOf(index) ?? -1, boxId: display.teams[side][index].boxId };
}
/** An entering sprite exists only after the switch has reached the display state. */
export function visibleSwitchLocation(display:BattleDisplay,event:BattleVisualEvent):BattleEventLocation|null {
  if(event.kind!=='switch')return null;
  const location=battleEventLocation(display,event);
  return location&&location.slot>=0?location:null;
}
/** Stage only a confirmed new Mega form of a visible combatant. Legacy or
 * ambiguous events still apply immediately; this is presentation, not state. */
export function visibleNewMegaLocation(display:BattleDisplay,event:BattleVisualEvent):BattleEventLocation|null {
  if(event.kind!=='form'||event.pokemon?.mega!==true)return null;
  const location=battleEventLocation(display,event);
  if(!location||location.slot<0)return null;
  const before=display.teams[location.side]?.[location.index];
  return before&&before.mega!==true?location:null;
}
/** Apply explicit server state only; damage is never inferred from move power. */
export function applyBattleEvent(display: BattleDisplay, event: BattleVisualEvent): BattleDisplay {
  if(event.kind==='weather'&&typeof event.weather==='string')return display.weatherLocked?display:{...display,weather:event.weather};
  if(event.kind==='terrain'&&typeof event.terrain==='string')return {...display,terrain:event.terrain};
  if (!['damage', 'heal', 'status', 'switch', 'faint', 'form'].includes(event.kind || '') && !(event.kind === 'effect' && (event.pokemon?.boosts || Number.isFinite(event.hp)))) return display;
  const location = battleEventLocation(display, event);
  if (!location) return display;
  const { side, index } = location, team = display.teams[side] || [];
  if (!team[index]) return display;
  const changed = { ...team[index], ...(event.pokemon || {}) };
  if (Number.isFinite(event.maxHp)) changed.maxHp = Math.max(1, event.maxHp!);
  if (Number.isFinite(event.hp)) changed.hp = Math.max(0, Math.min(changed.maxHp, event.hp!));
  if (event.kind === 'faint') { changed.hp = 0; changed.fainted = true; }
  else if ((Number.isFinite(event.hp) && event.hp! > 0) || (event.kind === 'switch' && Number.isFinite(changed.hp) && changed.hp > 0)) changed.fainted = false;
  if (Object.prototype.hasOwnProperty.call(event, 'status')) changed.status = event.status;
  const teams = [...display.teams]; teams[side] = [...team]; teams[side][index] = changed;
  const active = [...display.active], activeBySide = (display.activeBySide || display.active.map(index => [index])).map(indices => [...indices]);
  if (event.kind === 'switch') {
    let slot = event.activeSlot ?? event.targetSlot ?? event.slot;
    if (!Number.isInteger(slot)) {
      const emptySlots = activeBySide[side].map((member, slotIndex) => !team[member] || team[member].hp <= 0 ? slotIndex : -1).filter(slotIndex => slotIndex >= 0);
      slot = activeBySide[side].length === 1 ? 0 : location.slot >= 0 ? location.slot : emptySlots.length === 1 ? emptySlots[0] : undefined;
    }
    if (Number.isInteger(slot) && slot! >= 0 && slot! < activeBySide[side].length) activeBySide[side][slot!] = index;
    active[side] = activeBySide[side].find(member => member >= 0) ?? index;
  }
  return { ...display, teams, active, activeBySide };
}
/** Same-render double input and stale request completion guard. */
export class BattleSubmissionGate {
  private key = ''; private locked = false;
  reset(key: string) { this.key = key; this.locked = false; }
  enter(key: string) { if (this.key !== key) this.reset(key); if (this.locked) return false; this.locked = true; return true; }
  release(key: string) { if (this.key === key) this.locked = false; }
}

type PlaybackOptions = {
  onFrame: (frame: BattlePlaybackFrame) => void; reducedMotion?: () => boolean;
  onEventCompleted?: (frame: BattlePlaybackFrame) => void;
  onInterrupted?: () => void;
  enabled?: () => boolean; speed?: () => number;
  minimumDisplayMs?: (event: BattleVisualEvent) => number;
  durationMs?: number | ((event: BattleVisualEvent) => number); gapMs?: number; maxDurationMs?: number | ((events: readonly BattleVisualEvent[]) => number);
};
export class BattlePlaybackController {
  private generation = 0; private pending = new Set<() => void>();
  private interruptions = 0;
  private completed = new Set<string>(); private superseded = new Set<string>();
  private active: { key: string; generation: number; promise: Promise<boolean> } | null = null;
  constructor(private options: PlaybackOptions) {}
  private emit(frame:BattlePlaybackFrame) { try { this.options.onFrame(frame); } catch {} }
  private remember(set: Set<string>, key: string) { set.add(key); if (set.size > 128) set.delete(set.values().next().value!); }
  private wait(ms: number, generation: number): Promise<boolean> {
    if (ms <= 0) return Promise.resolve(generation === this.generation);
    return new Promise(resolve => {
      let finished = false;
      const finish = () => { if (finished) return; finished = true; clearTimeout(timer); this.pending.delete(finish); resolve(generation === this.generation); };
      const timer = setTimeout(finish, ms); this.pending.add(finish);
    });
  }
  skipDelays(): void { this.interruptions++; this.options.onInterrupted?.(); this.emit(idleFrame()); for (const finish of [...this.pending]) finish(); }
  /** Manual/unmount cancellation permits StrictMode to replay the same source. */
  cancel(): void { this.generation++; this.active = null; for (const finish of [...this.pending]) finish(); this.emit(idleFrame()); }
  play(events: readonly BattleVisualEvent[], sourceKey: string | number): Promise<boolean> {
    const key = String(sourceKey);
    if (this.completed.has(key) || this.superseded.has(key)) {
      if (!this.active) this.emit(idleFrame());
      return Promise.resolve(false);
    }
    if (this.active?.key === key) return this.active.promise;
    if (this.active) this.remember(this.superseded, this.active.key);
    this.cancel(); const generation = this.generation;
    let resolve!: (value: boolean) => void;
    const promise = new Promise<boolean>(done => { resolve = done; });
    this.active = { key, generation, promise };
    const settle = (done: boolean) => {
      if (done) this.remember(this.completed, key);
      if (this.active?.generation === generation) {
        this.active = null;
        this.emit(idleFrame());
      }
      resolve(done);
    };
    void this.run(Array.isArray(events) ? events.filter(Boolean) : [], key, generation).then(settle, () => settle(false));
    return promise;
  }
  private async run(events: readonly BattleVisualEvent[], key: string, generation: number): Promise<boolean> {
    const limit = this.options.maxDurationMs;
    const budget = Math.max(0, (typeof limit === 'function' ? limit(events) : limit) ?? 2800), deadline = Date.now() + budget;
    const nominal = events.map(event => Math.max(0, typeof this.options.durationMs === 'function' ? this.options.durationMs(event) : this.options.durationMs ?? 700));
    const initialSpeed = Math.max(.25, this.options.speed?.() || 1);
    const minimum = events.map(event => Math.max(0, this.options.minimumDisplayMs?.(event) || 0));
    const total = nominal.reduce((sum, duration, i) => sum + Math.max(minimum[i],duration / initialSpeed), 0) + Math.max(0, events.length - 1) * (this.options.gapMs ?? 16);
    const scale = total > budget && total > 0 ? budget / total : 1;
    this.emit({ ...idleFrame(), playing: true, sourceKey: key });
    for (let index = 0; index < events.length; index++) {
      if (generation !== this.generation) return false;
      if (this.options.reducedMotion?.() || this.options.enabled?.() === false) break;
      if (Date.now() >= deadline) break;
      if (index > 0) { this.emit({ ...idleFrame(), playing: true, sourceKey: key }); if (!await this.wait(Math.min((this.options.gapMs ?? 16) * scale, Math.max(0, deadline - Date.now())), generation)) return false; if (this.options.reducedMotion?.() || this.options.enabled?.() === false) break; }
      const event = events[index];
      const planned=nominal[index] * scale / Math.max(.25, this.options.speed?.() || 1),remaining=Math.max(0, deadline-Date.now());
      const duration = Math.min(planned,remaining),interruption=this.interruptions,started=performance.now();
      const frame={ anim: battleAnimationClass(event), eventKey: `${key}:${generation}:${index}`, event, index, playing: true, sourceKey: key, durationMs: duration };
      this.emit(frame);
      if (!await this.wait(duration, generation)) return false;
      // Retire the effect but keep the last narration and the submission lock.
      // The next frame must not replay damage, audio, or switch callbacks.
      const hold = Math.min(minimum[index] - duration, deadline - Date.now());
      if (hold > 0 && interruption === this.interruptions) {
        this.emit({ ...idleFrame(), playing: true, sourceKey: key });
        if (!await this.wait(hold, generation)) return false;
      }
      if (duration>0 && remaining>=planned && interruption===this.interruptions && !this.options.reducedMotion?.() && this.options.enabled?.()!==false && performance.now()-started>=duration-1) this.options.onEventCompleted?.(frame);
    }
    if (generation !== this.generation) return false;
    this.emit(idleFrame()); return true;
  }
}
type HookOptions = Pick<PlaybackOptions,'durationMs'|'minimumDisplayMs'|'gapMs'|'maxDurationMs'|'onEventCompleted'|'onInterrupted'> & {enabled?: boolean; speed?: number};
/** A false result means superseded/cancelled/duplicate, so do not apply its delayed response. */
export function useBattlePlayback(options: HookOptions = {}) {
  const [frame, setFrame] = useState<BattlePlaybackFrame>(idleFrame);
  const mounted = useRef(false), reducedMotion = useRef(false), currentOptions = useRef(options); currentOptions.current = options;
  const controller = useRef<BattlePlaybackController | null>(null);
  if (!controller.current) controller.current = new BattlePlaybackController({
    reducedMotion: () => reducedMotion.current, enabled: () => currentOptions.current.enabled !== false, speed: () => currentOptions.current.speed || 1,
    durationMs: event => { const duration = currentOptions.current.durationMs; return typeof duration === 'function' ? duration(event) : duration ?? 700; },
    minimumDisplayMs: event => currentOptions.current.minimumDisplayMs?.(event) ?? 0,
    gapMs: options.gapMs, maxDurationMs: events => {const limit=currentOptions.current.maxDurationMs;return typeof limit==='function'?limit(events):limit??2800;}, onFrame: next => { if (mounted.current) setFrame(next); },
    onEventCompleted: frame => {if(mounted.current)currentOptions.current.onEventCompleted?.(frame);},onInterrupted:()=>{if(mounted.current)currentOptions.current.onInterrupted?.();},
  });
  useEffect(() => {
    mounted.current = true;
    const query = window.matchMedia('(prefers-reduced-motion: reduce)'); reducedMotion.current = query.matches;
    const onChange = () => { reducedMotion.current = query.matches; if (query.matches) controller.current!.skipDelays(); };
    query.addEventListener('change', onChange);
    return () => { mounted.current = false; query.removeEventListener('change', onChange); controller.current!.cancel(); };
  }, []);
  useEffect(() => { if (options.enabled === false) controller.current!.skipDelays(); }, [options.enabled]);
  const play = useCallback((events: readonly BattleVisualEvent[], sourceKey: string | number) => mounted.current ? controller.current!.play(events, sourceKey) : Promise.resolve(false), []);
  const cancel = useCallback(() => controller.current!.cancel(), []);
  return { ...frame, play, cancel };
}
