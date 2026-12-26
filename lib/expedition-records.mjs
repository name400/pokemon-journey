export function expeditionRecords(data){
 const classic=data?.classic;
 const current=(classic?.slots||[]).filter(r=>['victory','abandoned','defeat'].includes(r?.screen));
 return [...current,...(classic?.history||[]).slice(0,100)].filter(Boolean).map(r=>({
  wave:r.wave,result:r.result||r.screen,endedAt:r.endedAt||r.updatedAt||0,
  party:(r.party||[]).slice(0,6).map(p=>({id:p.id,artId:p.artId,name:p.name,level:p.level,shiny:p.shiny}))
 })).sort((a,b)=>b.endedAt-a.endedAt);
}
