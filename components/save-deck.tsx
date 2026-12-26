'use client';
import {useRef} from 'react';
import {Play,Plus,Trophy,MapPin,Users,Clock3,Flag,Coins,Check,ChevronRight} from 'lucide-react';
import PokemonImage from './pokemon-image';
import {classicDisplayPokemonName} from '@/lib/rogue-display-name.mjs';
import {sceneryKey,sceneryUrl} from './arena-scene.mjs';
import {CHALLENGE_TYPES} from './rogue-starter-logic';
import './save-deck.css';

type Member={id:number;name:string;nickname?:string;level:number;hp?:number;maxHp?:number;shiny?:boolean;status?:string};
type Slot={slot:number;id?:string;screen:string;wave:number;biomeId:number;biomeName:string;money:number;party:Member[];updatedAt?:number;challenges?:{id:number;value:number}[]};
type Props={slots:Slot[];selected:number;busy:boolean;confirmSlot:number|null;onPreview:(n:number)=>void;onRecords:()=>void;onContinue:(n:number)=>void;onConfirm:(n:number|null)=>void;onNew:(n:number)=>void};
const results:Record<string,string>={victory:'완주',defeat:'패배',abandoned:'종료'};
const labels:Record<string,string>={battle:'배틀 중',reward:'보상 선택',route:'경로 선택',learn:'기술 습득',mystery:'이벤트',evolution:'진화 선택',capture:'포획 성공',safari:'사파리'};
const stamp=new Intl.DateTimeFormat('ko-KR',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false});
function name(mon:Member){return mon.nickname||classicDisplayPokemonName(mon);}
function PartyMember({mon}:{mon:Member}){
 const percent=mon.hp!=null&&mon.maxHp?Math.max(0,Math.min(100,100*mon.hp/mon.maxHp)):null;
 return <div className="sd-mon" data-down={percent===0||undefined}>
  <PokemonImage mon={mon} className="sd-art" alt="" eager/>
  <div><strong title={name(mon)}>{mon.shiny&&<i aria-label="색이 다른 모습">★</i>}{name(mon)}</strong>
   <div className="sd-detail">Lv.{mon.level} {percent===0?' · 기절':mon.status?' · '+mon.status:''}</div>
   {percent!==null&&<div className="sd-hp" title={'HP '+mon.hp+' / '+mon.maxHp} role="meter" aria-label={name(mon)+' HP'} aria-valuemin={0} aria-valuemax={mon.maxHp} aria-valuenow={mon.hp}><i style={{width:percent+'%',background:percent<=20?'#f36958':percent<=50?'#ffd766':'#4ce1ab'}}/></div>}
  </div>
 </div>;
}
export default function SaveDeck({slots,selected,busy,confirmSlot,onPreview,onRecords,onContinue,onConfirm,onNew}:Props){
 const buttons=useRef<Array<HTMLButtonElement|null>>([]);
 const slot=slots.find(s=>s.slot===selected)||slots[0];if(!slot)return null;
 const saved=!!slot.id&&!results[slot.screen],confirm=confirmSlot===slot.slot&&saved;
 const key=sceneryKey(slot.biomeId),img=!saved||key==='town'?'/game/scenery/foothills.webp':key==='cave'?'/game/scenery/crystal-pass.webp':sceneryUrl(key);
 const challenge=slot.challenges?.map(c=>c.id===0?c.value+'세대':c.id===1?CHALLENGE_TYPES[c.value-1]+' 타입':'챌린지').join(' · ');
 return <section className="save-deck" aria-label="저장 슬롯 선택">
  <div className="sd-top"><h2>저장 슬롯 선택</h2><button onClick={onRecords} disabled={busy}><Trophy size={17}/>도전 기록</button></div>
  <div className="sd-tabs" role="group" aria-label="저장 슬롯 미리보기">{slots.map((s,i)=>
    <button key={s.slot} ref={node=>{buttons.current[i]=node}} aria-pressed={s.slot===slot.slot} disabled={busy} onClick={()=>onPreview(s.slot)}
     onKeyDown={event=>{const k=event.key,d=k==='ArrowUp'||k==='ArrowLeft'?-1:k==='ArrowDown'||k==='ArrowRight'?1:0;if(!d)return;event.preventDefault();const idx=(i+d+slots.length)%slots.length;buttons.current[idx]?.focus();onPreview(slots[idx].slot)}}>
     <span className="sd-num">{String(s.slot+1).padStart(2,'0')}</span>
     <span className="sd-choice"><b>{s.id&&!results[s.screen]?s.biomeName:'새로운 모험'}</b><small>{(!results[s.screen]&&s.wave?'W.'+s.wave:'비어 있음')}</small></span>
     {!results[s.screen]&&s.party[0]?<PokemonImage mon={s.party[0]} className="sd-mini" variant="sprite" normalizeSprite alt=""/>:<Plus size={23}/>}
    </button>)}</div>
  <article key={slot.slot} className="sd-preview" aria-live="polite">
   <div className="sd-vista" style={{backgroundImage:'linear-gradient(90deg,#08182eec, #08182e80 42%,transparent 82%),linear-gradient(0deg,#071a2aad,transparent 42%),url('+img+')'}}>
    <div className="sd-location"><MapPin size={17}/>{saved?slot.biomeName:'출발 준비'}</div>
    <h3>{saved?<>{slot.wave} 웨이브</>:'새로운 모험'}</h3>
    <div className="sd-note">{saved?<><Flag size={15}/>{labels[slot.screen]||'진행 중'}<Coins size={16}/>₽ {slot.money.toLocaleString('ko-KR')}</>:'최대 6마리 · 총 10포인트'}</div>
    {saved&&<div className="sd-progress"><progress aria-label="웨이브 진행도" value={slot.wave} max={200}/><span>{slot.wave} / 200</span></div>}
   </div>
   {saved?<><div className="sd-meta"><b><Users size={17}/>파티 {slot.party.length} / 6</b>{challenge&&<span>{challenge}</span>}{!!slot.updatedAt&&Number.isFinite(new Date(slot.updatedAt).getTime())&&<time><Clock3 size={14}/>{stamp.format(slot.updatedAt)}</time>}</div>
   <div className="sd-team">{Array.from({length:6},(_,i)=>slot.party[i]?<PartyMember key={i} mon={slot.party[i]}/>:<div key={i} className="sd-empty" aria-label="빈 자리"><i/></div>)}</div></>:<div className="sd-start"><i/><b>함께할 파트너를 선택하세요</b><span>해금한 스타터와 영구 개체값은 그대로 유지됩니다.</span></div>}
   {confirm?<div className="sd-confirm"><p>슬롯 {slot.slot+1}의 기존 도전은 새 파티로 출발하면 기록에 보관됩니다.</p><button disabled={busy} onClick={()=>onConfirm(null)}>취소</button><button disabled={busy} onClick={()=>onNew(slot.slot)}>새 파티 편성</button></div>:
   <div className="sd-actions">{saved&&<button className="sd-main" disabled={busy} onClick={()=>onContinue(slot.slot)}><Play size={17} fill="currentColor"/>계속하기</button>}
   <button className={!saved?'sd-main':''} disabled={busy} onClick={()=>saved?onConfirm(slot.slot):onNew(slot.slot)}><Plus size={18}/>새 도전 시작</button></div>}
  </article>
  <div className="sd-foot"><span><Check size={15}/>{busy?'저장 중…':'자동 저장 완료'}</span><span>슬롯 {slot.slot+1} <ChevronRight size={14}/>{saved?challenge||'클래식':'스타터 편성'}</span></div>
 </section>
}
