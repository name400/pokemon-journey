'use client';
import {useEffect,useState} from 'react';
import {Trophy,Flag} from 'lucide-react';
import PokemonImage from './pokemon-image';
type Entry={wave:number,result:string,party:any[],endedAt:number};
const label=(s:string)=>s==='victory'?'완주':s==='defeat'?'패배':s==='abandoned'?'도전 종료':'슬롯 교체';
export function FinishStage({run,next,records}:{run:any,next:()=>void,records:()=>void}){
 const won=run.screen==='victory';
 const [focus,setFocus]=useState(0);
 const mon=run.party[focus];
 return <section className="exp-stage" data-win={won}>
  <header>{won?<Trophy size={34}/>:<Flag size={30}/>}<small>{won?'HALL OF FAME':'EXPEDITION RECORD'}</small>
  <h2>{won?'200 웨이브 완주!':run.wave+' 웨이브 · '+label(run.screen)}</h2>
  <p>{run.biome?.name}　·　₽ {Number(run.money).toLocaleString('ko-KR')}　·　파티 {run.party.length}마리</p></header>
  <div className="exp-podium">{run.party.map((p:any,i:number)=><button key={i} aria-pressed={focus===i} onClick={()=>setFocus(i)}><PokemonImage mon={p} className="exp-mon"/><strong>{p.shiny?'★ ':''}{p.name}</strong><small>Lv. {p.level}</small></button>)}</div>
  {mon&&<div className="exp-detail" aria-live="polite"><b>{mon.name} · {mon.abilityName}</b><span>{mon.moves?.join('  /  ')}</span></div>}
  <p>{won&&run.challengeResult?'챌린지 리본을 조건에 맞는 포켓몬과 이전 진화 단계에 기록했습니다.':'스타터 해금과 사탕은 다음 도전으로 이어집니다.'}</p>
  <div className="exp-actions"><button className="rogue-button" onClick={records}>도전 기록</button><button className="rogue-button rogue-button-primary" onClick={next}>다음 도전 준비</button></div>
 </section>
}
export function Records({back}:{back:()=>void}){
 const [rows,setRows]=useState<Entry[]|null>(null),[fail,setFail]=useState(false),[retry,setRetry]=useState(0),[wins,setWins]=useState(false),[page,setPage]=useState(0);
 useEffect(()=>{
  const controller=new AbortController();
  setFail(false);
  fetch('/api/rogue-classic?records=1',{cache:'no-store',signal:controller.signal}).then(async r=>{
   if(!r.ok)throw Error();
   const data=await r.json() as {records?:Entry[]};if(!Array.isArray(data.records))throw Error();
   if(!controller.signal.aborted)setRows(data.records);
  }).catch(()=>{if(!controller.signal.aborted)setFail(true)});
  return ()=>controller.abort();
 },[retry]);
 const completed=rows?.filter(r=>r.result==='victory')||[],list=wins?completed:rows||[];
 return <section className="exp-records">
  <div className="exp-actions"><button className="rogue-button" onClick={back}>저장 슬롯</button><h2>도전 기록</h2><button className="rogue-button" aria-pressed={wins} onClick={()=>{setWins(!wins);setPage(0)}}>{wins?'전체 보기':'완주만 보기'}</button></div>
  {fail?<button className="rogue-button" onClick={()=>setRetry(n=>n+1)}>불러오기 실패 · 다시 시도</button>:!rows?<p>기록을 불러오는 중…</p>:<>
   <p>보관 기록 {rows.length}회　·　완주 {completed.length}회　·　최고 {Math.max(0,...rows.map(r=>r.wave))} 웨이브</p>
   {!list.length&&<p>{wins?'아직 완주한 도전이 없습니다.':'도전 종료 후 이곳에서 파티를 다시 볼 수 있어요.'}</p>}
   {list.slice(page*4,page*4+4).map((r,i)=><article key={i} data-win={r.result==='victory'}><div><b>{r.wave} 웨이브 · {label(r.result)}</b><small>{r.endedAt?new Date(r.endedAt).toLocaleDateString('ko-KR'):''}</small></div><div>{r.party.map((p,j)=><span key={j} title={p.name}><PokemonImage mon={p} className="exp-mini"/><small>{p.shiny?'★ ':''}{p.name} Lv.{p.level}</small></span>)}</div></article>)}
   {list.length>4&&<div className="exp-actions"><button className="rogue-button" disabled={!page} onClick={()=>setPage(page-1)}>이전</button>{page+1} / {Math.ceil(list.length/4)}<button className="rogue-button" disabled={(page+1)*4>=list.length} onClick={()=>setPage(page+1)}>다음</button></div>}
  </>}
 </section>
}
