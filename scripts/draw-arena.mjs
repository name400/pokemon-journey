// Draw the game landscapes on a 320 x 180 pixel grid. Run from the project root.
import sharp from 'sharp';
import names from '../data/rogue-ui-names.json' with {type:'json'};
import {sceneryKey} from '../components/arena-scene.mjs';
const W=320,H=180;
const out='public/game/scenery/';
const colors=new Map();
function rgb(code){
 if(!colors.has(code))colors.set(code,Buffer.from(code,'hex'));
 return colors.get(code);
}
const palettes={
 field:'469fc8 8ed4e4 e8f5db 76b9ad 448f8b 255b67 6baa69 97cb71 bfdc7c dced99',
 coast:'438dc3 84cfe5 ddfafa 6bb8ca 338daa 235b85 3f9cb4 59bfd1 8cdae0 e0f6cd',
 sand:'6db9dc b4e1e5 fff7d5 d9b27d b17a5b 764960 d79661 edb878 f5cf8c fce4a8',
 city:'478ad2 9edaeb fff6d7 8bbdd4 688eae 3f587b 689eac 99c3c4 bddad0 f4f4cc',
 sunset:'7769aa ed9a90 ffdf96 ae8198 785d88 443e69 755f85 a08396 c69493 f7c39a',
 night:'222344 494775 fdba7a 584978 403a66 272641 4a476e 635a86 7b7196 bba2af',
 ice:'73b7db cbeaf5 f8ffff a3cbdf 72a9c7 446793 88b9d3 b6dcea d1eff5 ffffff',
 fire:'5a405e dd6750 ffce64 974458 6f3754 422f4d 693a50 8f5260 a46359 e98e54',
 cave:'1e2549 325b7c 92fbec 386888 2c466c 202c51 35547b 507096 6a91ab 9bc9cb',
 fairy:'46457e 927bc0 ffc5f4 866bb2 5f528e 372f63 66579c 8e7fb7 b49aca f2c2e4',
 forest:'58b8be a2dbc4 f7efb8 68b596 328474 1c535b 479562 73b869 9dcf74 d2e984'
};
const groups={
 city:'metropolis laboratory stadium factory',sunset:'construction_site slum ruins',night:'graveyard abyss space end',ice:'ice_cave snowy_forest mountain',cave:'cave seabed power_plant',
 coast:'beach sea lake island',sand:'desert wasteland badlands',fire:'volcano',forest:'swamp jungle forest tall_grass',fairy:'fairy_cave temple crystal-pass'
};
async function draw(name){
 const theme=Object.keys(groups).find(k=>groups[k].split(' ').includes(name))||'field';
 let seed=[...name].reduce((v,c)=>v*31+c.charCodeAt(0)|0,7);
 const rand=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(seed*n/4294967296)};
 const is=(...keys)=>keys.includes(name);
 const [sky,haze,light,far,mid,ink,shade,ground,sun,shine]=palettes[theme].split(' ');
 const data=Buffer.alloc(W*H*3);
 function box(x,y,w,h,color){
  x=Math.round(x);y=Math.round(y);
  const l=Math.max(0,x),r=Math.min(W,x+Math.round(w));
  if(l>=r)return;
  for(let row=Math.max(0,y);row<Math.min(H,y+Math.round(h));row++)data.fill(rgb(color),(row*W+l)*3,(row*W+r)*3);
 }
 function oval(x,y,w,h,c){
  for(let i=-h;i<=h;i++){
   const span=Math.round(w*Math.sqrt(1-(i/(h+.25))**2));
   box(x-span,y+i,span*2+1,1,c);
  }
 }
 function line(x,y,X,Y,c,t=1){
  const n=Math.max(1,Math.abs(X-x),Math.abs(Y-y));
  for(let i=0;i<=n;i++)box(x+(X-x)*i/n,y+(Y-y)*i/n,t,t,c);
 }
 function cloud(x,y,w){
  for(const [a,b,c] of [[0,1,1],[7,4,2],[12,8,3],[22,5,2],[28,3,1]]){
   box(x+a*w,y-b*w,(c*6+2)*w,b*w,light);
   box(x+(a+2)*w,y-(b+1)*w,(c*5-1)*w,2*w,light);
  }
  box(x-6,y,47*w,w,light);box(x+12,y+3,16*w,1,light);
 }
 function ridge(y,color,amp,period){
  const a=rand(20);
  for(let x=0;x<W;x+=2){
   const d=Math.abs((x+a)%period-period/2);
   const h=Math.floor(d*amp/period+Math.sin((x+a)/8)*2+Math.sin(x/3));
   box(x,y-h,2,75-y+h,color);
  }
 }
 function pine(x,y,h){
  box(x-1,y-h,3,h,ink);
  for(let j=0;j<3;j++){
   const top=y-h+j*h*.18;
   for(let i=0;i<h*.48;i+=2){
    const d=Math.floor(i*.52)+j;
    box(x-d,top+i,2*d+1,2,ink);
    box(x-d,top+i,d+2,2,theme==='ice'?shine:mid);
    if(i%6===0)box(x-d,top+i,d,1,theme==='ice'?sun:'66ae78');
   }
  }
 }
 function bush(x,y,w,deep=false){
  const c=theme==='ice'?['507592','92c0d2','eef9ff']:deep?['205455','337767','59a66d']:['256461','419361','86bf64'];
  for(const [off,r] of [[0,w],[-w*.68,w*.65],[w*.72,w*.52]]){
   const a=x+off,b=y-r*.64;
   oval(a,b,r,Math.ceil(r*.84),c[0]);oval(a-1,b-2,r-1,Math.ceil(r*.69),c[1]);
   for(let i=0;i<r*1.7;i++)box(a-r*.76+rand(r*1.3),b-r*.65+rand(r*.48),3+rand(3),2,c[2]);
  }
 }
 function tree(x,y,h){
  box(x-3,y-h,7,h,'474250');box(x-1,y-h,3,h,'896750');box(x-4,y-2,10,2,'474250');
  bush(x,y-h*.47,h*.46,true);bush(x-3,y-h*.74,h*.37);
 }
 function window(x,y,w,h){
  box(x,y,w,h,ink);box(x+1,y+1,w-2,h-2,'78b6cb');box(x+1,y+1,w-2,2,'d5f5e9');box(x+Math.floor(w/2),y,1,h,ink);box(x-1,y+h,w+2,1,'d59a66');
 }
 function house(x,y,w,red){
  const base=red?'c7564e':'4079a5',eave=red?'873f4d':'315177';
  box(x,y-19,w,19,ink);box(x+1,y-17,w-2,16,'f8e2b1');box(x+w-6,y-17,5,16,'d4a67f');
  box(x+5,y-31,4,11,eave);box(x+4,y-31,6,2,ink);
  for(let i=0;i<12;i++){
   const j=Math.floor(i*.72);box(x+5-j,y-29+i,w-10+j*2,1,i===0?ink:i%4===1?(red?'f88562':'6fabc5'):base);
  }
  box(x-4,y-18,w+8,2,ink);window(x+4,y-13,9,8);window(x+w-14,y-13,9,8);
  box(x+w/2-4,y-12,9,12,ink);box(x+w/2-3,y-11,7,10,'976451');box(x+w/2+1,y-6,2,1,'ffdf78');
 }
 function mill(x,y){
  for(let i=0;i<32;i++){const w=5+Math.floor(i/6);box(x-w,y-32+i,w*2,1,ink);box(x-w+1,y-32+i,w*2-2,1,'fff0be');box(x+3,y-32+i,w-4,1,'e6b87f')}
  for(let i=0;i<10;i++)box(x-i,y-41+i,2*i+1,1,'b44141');
  for(const [a,b] of [[2,1],[-1,2],[-2,-1],[1,-2]]){
   line(x,y-31,x+a*10,y-31+b*10,ink,2);
   for(let i=4;i<10;i++)line(x+a*i,y-31+b*i,x+a*i-b*2,y-31+b*i+a*2,i%3?'fff4ce':'d59468',2);
  }
  oval(x+1,y-30,3,3,ink);oval(x+1,y-30,1,1,'ffc763');
 }
 function tower(x,w,h,front){
  const y=64-h,face=front?mid:far;
  box(x,y,w,h,face);box(x+w*.72,y,w*.28,h,front?ink:mid);box(x+2,y-3,w/2,3,face);
  if(w>16)box(x+w/3,y-8,1,6,mid);
  box(x,y,w,1,front?far:haze);
  for(let i=4;i<h-2;i+=5)for(let j=2;j<w*.7-1;j+=4)box(x+j,y+i,2,3,rand(6)===0?light:front?far:haze);
 }
 function arch(x,y){
  for(let i=0;i<35;i++){
   let a=Math.floor(i*.29);box(x-3-a,y-35+i,7+2*a,1,ink);box(x-2-a,y-35+i,3+a,1,mid);box(x-a,y-35+i,2,1,far);
  }
 }
 function crystal(x,y,h){
  let w=Math.ceil(h*.21);
  for(let i=0;i<h;i++){
   let r=Math.min(w,Math.floor(i*.6));
   box(x-r,y-h+i,r*2+1,1,ink);box(x-r+1,y-h+i,r,1,theme==='fairy'?'ec99ef':'54ccdc');box(x,y-h+i,r,1,theme==='fairy'?'a46acc':'4485c4');
   if(i<h*.48)box(x-r+1,y-h+i,2,1,light);
  }
 }
 box(0,0,W,H,sky);box(0,19,W,54,haze);
 if(theme==='city'||theme==='field'||theme==='coast'){
  const layers=theme==='field'?['5db1d5','72c2df','87cfe2']:['59a1da','73b7e0','8dcee7'];
  for(let i=0;i<3;i++)box(0,6+i*5,W,6,layers[i]);
 }
 for(let x=0;x<W;x+=3)box(x,17+rand(4),3,3,haze);
 const night=['night','fairy','cave'].includes(theme);
 if(night){
  for(let i=0;i<89;i++)box(rand(W),rand(55),1,1,rand(2)?light:shine);
  oval(140,22,12,12,'fff2ba');oval(145,18,10,10,haze);
 }else{
  oval(163,20,12,12,'fff4c2');
  cloud(-9,23,1);cloud(49,13,1);cloud(155,31,1);cloud(224,17,2);
  for(let i=0;i<4;i++){const x=92+i*9,y=22+Math.abs(2-i)*3;box(x,y,2,1,mid);box(x+2,y+1,1,1,mid);box(x+3,y,2,1,mid)}
 }
 const urban=['city','sunset'].includes(theme)&&!is('ruins');
 const cave=is('cave','crystal-pass','ice_cave','fairy_cave','seabed','abyss');
 const ocean=['coast'].includes(theme);
 if(urban){
  for(let x=-3;x<W;){const w=10+rand(13);tower(x,w,16+rand(22),false);x+=w+2}
  for(let x=-6;x<W;){const w=13+rand(17);tower(x,w,12+rand(20),true);x+=w+rand(9)}
  if(is('metropolis','stadium','laboratory')){
   // Lattice broadcasting tower with a two-storey observation deck.
   const x=126;
   for(let i=0;i<46;i++){
    const w=Math.round(1+Math.pow(i/46,2)*13);
    box(x-w,12+i,2,1,'ad484f');box(x+w,12+i,2,1,'ad484f');
    if(i%7===0)box(x-w,12+i,w*2,2,'f1cf96');
    if(i>22){box(x-w+(i%8)*w/4,12+i,2,1,'ad484f');box(x+w-(i%8)*w/4,12+i,2,1,'ad484f')}
   }
   box(x,2,2,14,'b95154');box(x,5,2,3,'ffead5');
   for(const yy of [17,30]){box(x-7,yy,16,5,ink);box(x-6,yy,14,1,'ffe3ab');box(x-4,yy+2,10,1,'a1e1ea')}
  }else{
   for(let i=0;i<3;i++){const x=64+i*29;box(x,12+i*6,9,44,ink);for(let j=0;j<4;j++)box(x,14+i*6+j*7,8,4,'ec9071')}
  }
  box(0,53,W,14,mid);
  for(let i=0;i<49;i++)box(rand(W),54+rand(12),5+rand(14),1,far);
  for(const x of [2,42,80,157,186,284,317]){tree(x,64,24+rand(12));bush(x-8,63,7,true)}
  // Distant tram crossing the river and the plants along the promenade.
  if(is('metropolis')){
   box(0,49,320,2,'537791');box(0,51,320,1,'c0e2df');
   for(let x=0;x<320;x+=26)box(x,52,4,5,mid);
   for(let x=89;x<139;x+=19){
    box(x,42,18,7,'e9eed7');box(x+1,41,15,1,'527799');box(x,47,18,1,'ea6552');
    for(let j=1;j<16;j+=4)box(x+j,43,3,3,'637fad');
   }
  }
  box(0,54,W,2,ink);box(0,54,W,1,shine);box(0,62,W,1,ink);
  for(let i=0;i<W;i+=10)box(i,56,2,10,ink);
  for(const x of [12,72,185,307]){
   box(x,35,2,31,ink);box(x-2,37,6,3,ink);box(x-3,30,8,7,ink);box(x-2,31,6,5,'fff6b0');box(x-1,28,4,2,ink);
  }
 }else if(cave){
  box(0,0,W,72,mid);
  for(let i=0;i<19;i++){
   const x=rand(W),h=15+rand(45),w=7+rand(18);
   box(x,66-h,w,h,far);box(x+2,66-h,w/3,h,shade);
  }
  for(let x=0;x<W;x+=3){let h=Math.round(9+5*Math.sin(x*.1)+6*Math.sin(x*.033)+rand(9));box(x,0,3,h,ink)}
  for(const x of [0,10,44,123,156,301,314])arch(x,67);
  for(const x of [4,22,61,135,144,181,288,309]){crystal(x,66,19+rand(24));crystal(x+9,66,10+rand(10))}
  for(let i=0;i<25;i++)box(rand(W),rand(52),2,2,light);
 }else if(is('space','end')){
  oval(81,51,34,34,mid);oval(77,47,31,31,far);
  for(let i=0;i<6;i++)line(32,67+i,128,29+i,i%3?shine:mid);
  ridge(69,ink,16,32);
 }else{
  ridge(56,far,45,81);ridge(65,mid,38,57);
  if(ocean){
   box(0,46,W,24,mid);box(0,48,W,22,shade);box(0,55,W,12,ground);
   for(let i=0;i<105;i++)box(rand(W),48+rand(19),3+rand(11),1,rand(3)?sun:shine);
   if(is('island','beach')){for(let j=0;j<16;j++)box(72-j/4,26+j*2,8+j/4,2,j%3?'ffecda':'ca5451');box(70,18,11,9,ink);box(72,20,7,5,light);box(68,17,15,2,'bb4145')}
   else {line(128,54,128,28,ink);for(let i=0;i<19;i++)box(127-i*.65,30+i,i*.65,1,'fff2c6');box(110,51,26,3,ink)}
  }else if(theme==='sand'||theme==='fire'){
   for(const x of [8,28,77,147,190,292,307])arch(x,65+rand(5));
   if(theme==='fire'){for(let i=0;i<46;i++){box(88-i,17+i,18+i*2,1,ink);box(92+Math.sin(i*.35)*4,17+i,4,1,'ff7235')}box(86,16,22,3,'ffbe47')}
   if(is('desert'))for(const x of [32,80,188,300]){box(x,39,5,28,'387866');box(x-5,52,15,4,'387866');box(x-6,46,4,8,'387866');box(x+8,44,4,9,'387866')}
  }else{
   for(let x=0;x<W;x+=9)pine(x,64,9+rand(15));
   if(is('town','dojo','foothills')){house(27,65,51,true);house(110,65,42,false);house(244,65,48,true)}
   if(is('plains','meadow','foothills'))mill(is('plains')?132:121,66);
   if(is('temple','ruins','graveyard','power_plant'))for(const x of [12,30,92,150,277,308]){box(x,32,10,35,ink);box(x+1,32,6,35,far);box(x-2,30,14,4,shade)}
   if(theme==='forest'||theme==='ice')for(let x=4;x<W;x+=24+rand(16))pine(x,63,22+rand(34));
   if(theme==='field'||theme==='forest'){
    for(const x of [0,14,93,172,304,318])tree(x,66,24+rand(21));
    for(let x=-5;x<W;x+=14+rand(10))bush(x,69,4+rand(7));
   }
  }
 }
 if(urban||theme==='field'||theme==='forest'){
  for(const x of [-2,8,18,26,78,91,177,291,301,312,320]){
   bush(x,66,5+rand(4),true);
   for(let j=0;j<6;j++){const cx=x-6+rand(13),cy=61+rand(5);box(cx,cy,2,2,j%3?'f58a76':'fbe680');box(cx,cy,1,1,'fff2ce')}
  }
 }
 const stone=urban||is('dojo','temple','ruins','power_plant');
 const beach=is('beach','island');
 const base=beach?'f3d497':ground;
 box(0,66,W,H,base);box(0,66,W,3,beach?'fffbcd':sun);
 if(stone){
  for(let y=69,dh=5;y<H;y+=dh,dh+=3){
   box(0,y,W,1,shade);box(0,y+1,W,1,sun);
   for(let x=160;x<=360;x+=42){
    for(const side of [1,-1])line(160+side*(x-151)*(1+(y-69)/115),y,160+side*(x-151)*(1+(y-69+dh+3)/115),y+dh+3,shade);
   }
  }
  if(urban){
   for(let i=0;i<77;i++){
    const x=rand(W),y=72+rand(102);
    box(x,y,rand(7)+2,1,rand(2)?sun:shade);
   }
   for(const side of [-1,1]){
    for(let i=0;i<54;i++){
     const cx=side===1?320-rand(25):rand(25),cy=84+rand(52);box(cx,cy,rand(14)+2,1,shade);
    }
   }
  }
  // Inlaid court markings.
  line(0,68,319,147,shine,2);
  oval(160,108,32,13,shine);oval(160,108,28,11,base);line(132,101,188,115,shine,2);oval(160,108,9,4,shine);oval(160,108,5,2,base);
 }else{
  box(0,81,W,5,beach?'edc883':shade);box(0,86,W,1,beach?'ffe8ab':sun);
  for(let i=0;i<225;i++){
   const x=rand(W),y=69+rand(113),color=beach?(i%2?'e6b872':'fff1b2'):rand(2)?shade:sun;
   box(x,y,2+rand(7),1,color);
   if(i%3===0)box(x+3,y-1,3,1,color);
   if((theme==='forest'||theme==='field')&&i%5===0){line(x,y,x-2,y-3,shade);line(x,y,x+3,y-4,shade)}
  }
  if(cave)for(const x of [0,11,304,319])crystal(x,146+rand(28),24+rand(40));
  if(theme==='field'||theme==='forest')for(let x=-7;x<W;x+=14){bush(x,189,8+rand(13),true);if(x%3===0)oval(x,170+rand(9),2,2,'ffda73')}
 }
 // Multi battles position each battler separately and already draw their own floor rings.
 if (!is('foothills','crystal-pass')) {
  await sharp(data,{raw:{width:W,height:H,channels:3}}).webp({lossless:true}).toFile(out+name+'-multi.webp');
 }
 // Edge detail is intentionally sparse around each sprite.
 for(const [x,y,w,h] of [[237,85,59,10],[90,130,89,15]]){
  const meadow=theme==='field'||theme==='forest';
  const lip=meadow?'508553':shade;
  oval(x,y+3,w+2,h,lip);oval(x,y+1,w+1,h,ink);oval(x,y,w,h,shine);oval(x,y,w-3,h-1,lip);oval(x,y,w-6,h-2,beach?'fff1b2':sun);
  if(meadow)for(let j=0;j<37;j++){
   const a=rand(314)/100,xx=x+Math.cos(a)*(w-3),yy=y+Math.sin(a)*h;
   line(xx,yy,xx+2,yy-3,shade);line(xx,yy,xx-1,yy-2,sun);
  }
  if(urban){
   oval(x,y,w-9,h-3,ground);oval(x,y,w-11,h-4,sun);
   for(let j=0;j<6;j++){const a=j*Math.PI/3;box(x+Math.cos(a)*(w-5)-3,y+Math.sin(a)*(h-1),6,1,shine)}
  }
  for(let i=0;i<18;i++)box(x+rand(w)-w/2,y+rand(h)-h/2,2+rand(5),1,beach?'f3d497':i%3?base:shine);
 }
 await sharp(data,{raw:{width:W,height:H,channels:3}}).webp({lossless:true}).toFile(out+name+'.webp');
}
for(const key of [...Object.keys(names.biomesById).map(sceneryKey),'stadium','foothills','crystal-pass'])await draw(key);
