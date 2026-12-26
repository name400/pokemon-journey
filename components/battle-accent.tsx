import type {BattleVisualEvent} from '../hooks/use-battle-playback';
import type {CSSProperties} from 'react';

export function impactGrade(e:BattleVisualEvent){
 if(e.kind!=='damage'||!e.hit||e.amount===0)return 0;
 if(e.critical||e.hp===0)return 3;
 return (e.maxHp||0)>0&&(e.amount||0)/e.maxHp!>=.3?2:1;
}

export function HitAccent({event}:{event:BattleVisualEvent}){
 const grade=impactGrade(event);
 if(!grade)return null;
 const n=grade===3?18:grade===2?13:9;
 return <div className="strike-bloom" data-strength={grade}>
  <i className="strike-ring"/><i className="strike-core"/>
  {Array.from({length:n},(_,i)=><i key={i} className="strike-ray" style={{'--theta':(360*i/n+7*(i%3))+'deg','--reach':(40+(i*19)%37)+'%','--tail':(i%3===0?30:15)+'%'} as CSSProperties}><b/></i>)}
  {event.critical&&<em>급소!</em>}
 </div>
}

// Short one-shot envelopes follow the event clock. No audio assets or extra waits.
export function playAccent(ctx:AudioContext,e:BattleVisualEvent,speed:number){
 const start=ctx.currentTime,grade=impactGrade(e);
 function note(hz:number,end:number,duration:number,level:number,delay=0,shape:OscillatorType='sine'){
  const t=start+delay/speed,d=duration/speed,osc=ctx.createOscillator(),g=ctx.createGain();
  osc.type=shape;osc.frequency.setValueAtTime(hz,t);osc.frequency.exponentialRampToValueAtTime(end,t+d);
  g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(level,t+.004);
  g.gain.exponentialRampToValueAtTime(.0001,t+d);
  osc.connect(g);g.connect(ctx.destination);osc.start(t);osc.stop(t+d+.005);
 }
 if(grade){
  note(184+grade*32,46,.18+.05*grade,.052+.012*grade,0,'triangle');
  note(e.type==='electric'?2300:1220,160,.065,.022,0,'square');
  if(grade===3){note(68,38,.31,.08,.032);note(1540,1040,.17,.026,.04)}
 }else if(e.kind==='heal'||e.kind==='capture'&&e.caught){
  [523,659,784,1046].forEach((f,i)=>note(f,f*1.006,.19,.032,i*.05));
 }else if(e.kind==='faint')note(330,72,.31,.035,0,'triangle');
 else if(e.kind==='switch')note(270,920,.17,.029);
 else if(e.kind==='move'){
  const freq=({electric:920,fire:166,water:345,ice:760,psychic:590,grass:460} as Record<string,number>)[e.type||'']||290;
  note(freq*.5,freq*1.6,.16,.025,0,'triangle');
  if(e.category==='special'){
   note(freq,2*freq,.14,.014,.05);
   if(e.type==='electric')for(let i=0;i<5;i++)note(1750-i*93,260,.057,.012,.19+i*.045,'sawtooth');
   else if(e.type==='water'||e.type==='ice')for(let i=0;i<4;i++)note(355+i*75,986+i*140,.1,.022,.15+i*.06);
   else if(e.type==='fire'){note(248,48,.34,.042,.16,'triangle');note(138,65,.28,.014,.2,'sawtooth');}
   else note(freq*1.6,freq*.6,.23,.018,.16,'triangle');
  }else if(e.category==='physical'){note(540,95,.13,.025,.12,'triangle');note(160,62,.095,.033,.16);}
 }else note(440,264,.1,.018,0,'triangle');
}

// Keep extra layers inside the existing playback event so skip, pause and
// replay use the same clock. No timers persist after an event unmounts.
export function BattleLighting({event,phase,source,target}:{event:BattleVisualEvent;phase?:string;source:boolean;target:boolean}){
 const charge=source&&event.kind==='move'&&event.category==='special';
 const landing=phase==='reveal';
 const healing=target&&event.kind==='heal';
 const strike=target&&impactGrade(event)>0;
 if(!charge&&!landing&&!healing&&!strike)return null;
 const cue=charge?'charge':landing?'arrival':healing?'heal':'hit';
 return <div className="battle-light" data-cue={cue} data-grade={impactGrade(event)}>
   <div className="light-pool"/><div className="light-wave"/>
   <div className="light-sparks">{Array.from({length:strike?8:12},(_,i)=>{
      const angle=i*2.4,range=6+(i*7)%9;
      return <i key={i} style={{'--dx':Math.sin(angle)*range+'cqw','--dy':(healing?-range:Math.cos(angle)*range*.68)+'cqw','--delay':(i%4)*.045} as CSSProperties}/>;
   })}</div>
 </div>
}
