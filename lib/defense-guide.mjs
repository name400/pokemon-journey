import chart from '../data/type-chart.json' with {type:'json'};
// Base type interactions only. Never infer hidden abilities or equipment.
export function defenseGuide(types){
 const unique=[...new Set(types)];
 if(!unique.length||unique.some(t=>!Object.hasOwn(chart,t)))return [];
 const groups=new Map();
 for(const [attack,row] of Object.entries(chart)){
  const factor=unique.reduce((n,t)=>n*row[t],1);
  if(factor===1)continue;
  if(!groups.has(factor))groups.set(factor,[]);
  groups.get(factor).push(attack);
 }
 return [...groups].sort(([a],[b])=>b-a);
}
