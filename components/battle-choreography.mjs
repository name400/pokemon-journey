// A move can be redirected, miss one of several recipients, or hit several
// times. Plan motion from the actual action block without mutating the replay.
const groups={
 dash:'tackle quickattack extremespeed flamecharge wildcharge voltswitch volttackle headbutt takedown doubleedge bodyslam aquajet shadowSneak ironhead waterfall pursuit trailblaze aerialace uturn zenheadbutt dragonrush bravebird headsmash highhorsepower bounce fly',
 cut:'scratch slash nightslash furycutter cut crosspoison xscissor metalclaw dragonclaw leafblade falseswipe sacredsword psychocut shadowclaw furySwipes razorShell aerialslash aircutter',
 fang:'bite crunch icefang firefang thunderfang psychicfangs hyperfang poisonfang superfang jawlock fishiousrend',
 strike:'pound doublekick doublehit machpunch firepunch icepunch thunderpunch lowsweep lowkick bulletpunch triplekick rocksmash armthrust closecombat drainpunch megapunch highjumpkick karatechop focuspunch',
 bolt:'thundershock thunder discharge nuzzle electroweb zapcannon spark electroball wildboltstorm',
 burst:'ember fireblast incinerate heatwave mysticalfire inferno lavaplume fusionflare flameburst eruption overheat',
 spray:'watergun bubble bubblebeam surf chillingwater brine scald whirlpool muddywater waterspout sparklingaria waterpulse',
 leaf:'vinewhip razorleaf magicalleaf seedbomb leafstorm leafage bulletseed grassknot branchpoke petalblizzard',
 ray:'aurorabeam hyperbeam solarbeam psybeam signalbeam chargebeam flashcannon moongeistbeam dragonbreath icywind frostbreath blizzard eternabeam dynamaxcannon originpulse hydrocannon',
 wave:'confusion psyshock disarmingvoice echoedvoice hypervoice snarl gust fairywind expandingforce dragonrage astonish hex drainingkiss twister swift',
 quake:'bulldoze magnitude mudshot mudslap rockthrow rocktomb stoneedge ancientpower dig earthpower fissure stompingtantrum',
 guard:'protect detect endure wideguard quickguard lightscreen reflect shelter irondefense defensecurl harden safeguard kingsShield',
 focus:'swordsdance growth howl dragonDance agility calmmind nastyplot workup bulkup meditate amnesia focusenergy quiverdance shellsmash tailglow cosmicpower',
 weaken:'growl leer tailwhip scaryface screech charm sandattack fakeTears metalSound babyDollEyes confuseray supersonic'
};
const moves=new Map(Object.entries(groups).flatMap(([style,ids])=>ids.toLowerCase().split(' ').map(id=>[id,style])));
export function choreography(event){
 if(event?.kind!=='move'||!event.moveId||event.moveId==='breakneckblitz')return '';
 const explicit=moves.get(String(event.moveId).toLowerCase());if(explicit)return explicit;
 if(event.category==='status')return '';
 if(event.category==='physical')return 'strike';
 return ({fire:'burst',water:'spray',ice:'ray',electric:'bolt',grass:'leaf',ground:'quake',rock:'quake',flying:'wave',psychic:'wave',fairy:'wave'})[event.type]||'orb';
}
export function recipients(events,index){
 const move=events[index],targets=[];
 if(move?.kind!=='move'||move.actorBoxId==null)return targets;
 for(let i=index+1;i<events.length;i++){
  const e=events[i];if(['move','switch'].includes(e.kind))break;
  if(e.kind!=='damage'||e.hit!==true||e.amount===0||e.moveId!==move.moveId||e.actorBoxId!==move.actorBoxId)continue;
  const id=e.targetBoxId??e.boxId;
  if(id==null||(e.targetSide!==0&&e.targetSide!==1)||targets.some(t=>t.side===e.targetSide&&t.id===String(id)))continue;
  targets.push({id:String(id),side:e.targetSide});
 }
 return targets;
}
export function sceneDuration(e){
 const style=choreography(e);
 if(!style)return 0;
 if(style==='dash')return ['quickattack','extremespeed','aquajet'].includes(e.moveId)?470:590;
 return ['fang','cut','strike'].includes(style)?540:['focus','guard','weaken'].includes(style)?630:790;
}
