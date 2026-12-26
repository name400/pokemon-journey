'use client';
import {useLayoutEffect,useRef} from 'react';
import type {BattleVisualEvent} from '../hooks/use-battle-playback';
import {choreography,recipients} from './battle-choreography.mjs';
type Point={x:number;y:number};
const palette:Record<string,string[]>={
 fire:['#ff4b21','#ffb725'],water:['#107cff','#60f4ff'],grass:['#14ad5c','#caff58'],electric:['#ff9400','#fff338'],ice:['#219bfc','#acfdff'],ghost:['#6c35d4','#ef94ff'],psychic:['#f52a90','#ffa8f7'],fairy:['#f55ac1','#ffd8f6'],dragon:['#4438df','#56e8ff'],dark:['#401357','#cc7adc'],poison:['#9824bf','#ff94e2'],steel:['#5e9abb','#d4ffff'],bug:['#4a961d','#deff33'],rock:['#9d5b39','#ffd790'],ground:['#934b2b','#ffb158'],flying:['#6497dc','#f0ffff'],fighting:['#c42d39','#ffb442'],normal:['#e18739','#ffefae']
};
const clamp=(v:number)=>Math.min(1,Math.max(0,v));
const tau=Math.PI*2;
export function BattleCinema({events,index,duration}:{events:BattleVisualEvent[];index:number;duration:number}){
 const canvas=useRef<HTMLCanvasElement>(null),event=events[index];
 const source=useRef({events,event,index,duration});
 useLayoutEffect(()=>{
  const el=canvas.current,scene=el?.closest<HTMLElement>('.bs-scene');
  if(!el||!scene||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const {event:e,events,index,duration}=source.current;
  const style=choreography(e),ctx=el.getContext('2d');
  if(!style||!ctx||duration<=0)return;
  const c=ctx;
  const nodes=Array.from(scene.querySelectorAll<HTMLElement>('.bs-combatant:not([data-hidden=true]):not([data-fainted=true])'));
  const find=(side:number,id?:string)=>nodes.find(n=>Number(n.dataset.battleSide)===side&&id!=null&&n.dataset.battleBoxid===String(id));
  const user=find(e.actorSide??e.side,e.actorBoxId??e.boxId);
  if(!user)return;
  const hits=recipients(events,index).map(t=>find(t.side,t.id)).filter((n):n is HTMLElement=>!!n);
  const area=scene.getBoundingClientRect();if(!area.width||!area.height)return;
  const W=el.width=640,H=el.height=Math.round(W*area.height/area.width),scale=Math.min(1,H/300);
  function point(n:HTMLElement):Point{
   const pos=n.dataset.sized==='true'?n.dataset.ground?.split(',').map(Number):null;
   if(pos?.length===3&&pos.every(Number.isFinite))return {x:pos[0]*W/100,y:pos[2]*H/100};
   const rect=n.getBoundingClientRect();return {x:(rect.left+rect.width/2-area.left)*W/area.width,y:(rect.top+rect.height/2-area.top)*H/area.height};
  }
  const from=point(user),aim=find(e.targetSide??1-e.side,e.targetBoxId);
  const ends=hits.length?hits.map(point):aim?[point(aim)]:[];
  const [edge,core]=palette[e.type||'normal']||palette.normal;
  const contact=['dash','fang','strike','cut'].includes(style);
  const pos=ends[0]||from,dir=pos.x<from.x?-1:1;
  const motions:Animation[]=[];
  // Push into the wind-up, then release the camera on contact. Only the
  // landscape moves so HP, controls and hit positions remain steady.
  const landscape=scene.querySelector<HTMLElement>('.bs-artboard');
  if(landscape?.animate&&ends.length&&hits.length){
   const zoom=style==='quake'?1.055:contact?1.025:1.045;
   const pan=dir*scene.clientWidth*.009;
   motions.push(landscape.animate([
    {transform:'none'},
    {transform:'scale('+zoom+') translateX('+pan+'px)',offset:.28},
    {transform:'scale('+zoom+') translateX('+(-pan)+'px)',offset:.66},
    {transform:'none'}
   ],{duration,easing:'ease-in-out'}));
   for(const target of hits){
    const image=target.querySelector<HTMLElement>('.bs-sprite img');
    if(image?.animate)motions.push(image.animate([
     {filter:'brightness(1)',offset:.52},
     {filter:'brightness(2.25) drop-shadow(0 0 5px '+core+')',offset:.68},
     {filter:'brightness(1.08)',offset:.87},
     {filter:'brightness(1)'}
    ],{duration}));
   }
  }
  const sprite=user.querySelector<HTMLElement>('.bs-sprite');
  if(sprite?.animate){
   const amount=contact&&ends.length===1&&hits.length?(style==='dash'?.75:.33):.045;
   const dx=(pos.x-from.x)*scene.clientWidth/W*amount,dy=(pos.y-from.y)*scene.clientHeight/H*amount;
   motions.push(sprite.animate([
    {translate:'0 0',scale:'1',offset:0},
    {translate:(-dir*scene.clientWidth*.022)+'px 2px',scale:'1.05 .9',offset:.23,easing:'cubic-bezier(.6,0,1,.5)'},
    {translate:dx+'px '+dy+'px',scale:contact?'1.08 .95':'1.04',filter:'brightness(1.38)',offset:contact?.54:.4},
    {translate:dx+'px '+dy+'px',scale:'1',offset:.64},
    {translate:'0 0',scale:'1',offset:1}
   ],{duration,easing:'linear'}));
  }
  function stroke(points:number[][],color:string,width:number){
   c.beginPath();for(const [i,[x,y]] of points.entries())if(i===0)c.moveTo(x,y);else c.lineTo(x,y);
   c.lineWidth=width*scale;c.strokeStyle=color;c.stroke();
  }
  function ring(x:number,y:number,r:number,col:string,width:number,flat=1){
   c.beginPath();c.ellipse(x,y,r*scale,r*scale*flat,0,0,tau);c.strokeStyle=col;c.lineWidth=width*scale;c.stroke();
  }
  function orb(x:number,y:number,r:number,col:string){
   c.beginPath();c.arc(x,y,r*scale,0,tau);c.fillStyle=col;c.fill();
  }
  function star(x:number,y:number,r:number,color:string){
   c.fillStyle=color;c.beginPath();for(let i=0;i<8;i++){const a=i*tau/8,l=r*scale*(i%2?.22:1);c.lineTo(x+Math.cos(a)*l,y+Math.sin(a)*l);}c.fill();
  }
  function scatter(x:number,y:number,t:number,num:number){
   c.globalAlpha=1-t;for(let i=0;i<num;i++){const a=i*2.4,r=(13+t*(40+i%5*9))*scale;star(x+Math.cos(a)*r,y+Math.sin(a)*r,(1-t)*9,i%2?core:'#fff');}
  }
  const start=performance.now();let frame=0;
  function draw(now:number){
   const t=clamp((now-start)/duration),wind=clamp(t/.34),flight=clamp((t-.28)/.46),hit=clamp((t-.57)/.43);
   c.clearRect(0,0,W,H);c.globalAlpha=1;
   if(t>=1)return;
   const shade=Math.sin(t*Math.PI);
   c.fillStyle='rgba(5,10,40,'+shade*(contact?.12:.27)+')';c.fillRect(0,0,W,H);
   if(style==='guard'||style==='focus'||style==='weaken'){
    const down=style==='weaken',p=down&&aim?pos:from,col=down?'#b691ff':style==='guard'?'#70ffff':'#ff814a';
    c.globalAlpha=shade;
    if(style==='guard'){for(let i=0;i<3;i++)ring(p.x,p.y,50+5*i+Math.sin(t*6)*6,i===1?'white':col,3,1.15);}
    else for(let i=0;i<13;i++){
     const f=(t*1.35+i*.41)%1,x=p.x+Math.sin(i*7)*47*scale,y=p.y+(down?1:-1)*(f-.5)*124*scale;
     c.globalAlpha=shade*Math.sin(Math.PI*f);stroke([[x,y],[x,y+(down?-1:1)*25*scale]],col,4);star(x,y,7,'#fff');
    }
   }else{
    if(wind<1&&!contact){c.globalAlpha=Math.sin(wind*Math.PI);ring(from.x,from.y,56*(1-wind)+7,core,3);orb(from.x,from.y,wind*14,'#fff');scatter(from.x,from.y,1-wind,14);}
    for(const end of ends){
     const x=end.x,y=end.y,dx=x-from.x,dy=y-from.y;
     const path=(p:number,lift=0)=>[from.x+dx*p,from.y+dy*p-lift*scale*Math.sin(p*Math.PI)];
     c.globalAlpha=clamp((t-.19)*7)*clamp((1-t)*4);
     if(contact){
      if(style==='dash'&&hits.length&&t<.7){
       const f=clamp((t-.29)*3.9);for(let i=-4;i<=4;i++){const a=path(Math.max(0,f-.25-Math.abs(i)*.05)),b=path(f*.94),j=i*6*scale;stroke([[a[0],a[1]+j],[b[0],b[1]+j]],i%3?'#fff9':core,i%2?2:4);}
      }
      if(!hits.length||t<.49)continue;
      if(style==='cut'){
       const q=clamp((t-.5)*5);for(let i=-1;i<=1;i++){const start=x+i*17*scale-dir*34*scale;
        const line=[[start,y+(-43+i*4)*scale],[start+dir*q*68*scale,y+(-43+i*4+q*86)*scale]];
        stroke(line,edge,9);stroke(line,'white',4);}
      }else if(style==='fang'){
       const gap=(1-clamp((t-.48)*5))*36;
       for(const sign of [-1,1])for(let j=-2;j<=2;j++){
        const a=x+j*16*scale,b=y+sign*(gap+24-Math.abs(j)*3)*scale;
        c.beginPath();c.moveTo(a-8*scale,b);c.lineTo(a+2*scale,b-sign*(j%2?18:29)*scale);c.lineTo(a+8*scale,b);c.closePath();c.strokeStyle=edge;c.lineWidth=3;c.stroke();c.fillStyle='#fff8e6';c.fill();
       }
      }else{ring(x,y,hit*65+4,core,5);star(x,y,47*(1-hit),'#fff');}
     }else if(style==='quake'){
      if(t>.3&&hits.length){for(let i=0;i<9;i++){const a=i*tau/9;const line=Array.from({length:6},(_,j)=>[x+Math.cos(a)*j*18*flight,y+scale*(25+Math.sin(a)*j*8*flight+Math.sin(i+j*4)*5)]);stroke(line,'#482035',7);stroke(line,core,2);}}
     }else if(style==='bolt'||style==='ray'){
      if(t>.26){const line=Array.from({length:18},(_,j)=>{const a=j/17*flight*(hits.length?1:.78),[u,v]=path(a);return [u,v+(style==='bolt'?Math.sin(j*12.3+Math.floor(t*19)*5)*Math.sin(a*Math.PI)*17*scale:0)]});
       stroke(line,edge,style==='bolt'?12:22);stroke(line,core,style==='bolt'?7:14);stroke(line,'#fff',4);}
     }else{
      for(let i=0;i<10;i++){
       const q=clamp((flight*1.48-i*.055))*(hits.length?1:.76);if(!q||q>=1)continue;
       const [u,v]=path(q,style==='spray'?38:style==='leaf'?Math.sin(i*4)*52:12);
       if(style==='wave'){if(i%2)continue;ring(u,v,12+q*26,core,4);ring(u,v,9+q*26,'#fff',1.5);}
       else if(style==='leaf'){c.save();c.translate(u,v);c.rotate(q*9+i);c.fillStyle=core;c.beginPath();c.ellipse(0,0,15*scale,6*scale,0,0,tau);c.fill();stroke([[-11,0],[10,0]],edge,2);c.restore();}
       else if(style==='burst'){
        const r=(19-1.1*i),a=Math.sin(t*30+i*2)*i*1.65*scale;
        c.save();c.translate(u,v+a);c.rotate(Math.atan2(dy,dx));
        for(let j=0;j<3;j++){
         const k=r*(1-j*.28)*scale;
         c.fillStyle=[edge,core,'#fffbd4'][j];
         c.beginPath();c.arc(0,0,k,-Math.PI/2,Math.PI/2);
         c.lineTo(-k*(2.3+Math.cos(i+t*23)),k*Math.sin(i+20*t));c.fill();
        }
        c.restore();
        star(u-dir*15*scale,v+a-10*scale,4,core);
       }
       else{const size=(style==='orb'?22:14)*(1-i*.069);const sy=v+Math.sin(i*4)*i*scale;orb(u,sy,size,edge);orb(u,sy,size*.75,core);orb(u-dir*size*.22,sy-size*.24,size*.32,'white');}
      }
     }
     if(hits.length&&t>.62){
      const f=clamp((t-.62)/.38);
      if(!contact){
       c.globalAlpha=(1-f)*.86;
       ring(x,y,10+f*70,edge,6*(1-f)+1);
       ring(x,y,10+f*62,'white',3*(1-f)+1);
       star(x,y,42*(1-f),'#fff');
      }
      scatter(x,y,f,14);
     }
    }
   }
   frame=requestAnimationFrame(draw);
  }
  frame=requestAnimationFrame(draw);
  return()=>{cancelAnimationFrame(frame);motions.forEach(m=>m.cancel());};
 },[]);
 return <canvas ref={canvas} className="journey-cinema" aria-hidden="true"/>;
}
