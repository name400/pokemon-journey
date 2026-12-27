// Numeric IDs are also used by the route selector and saved runs.
const keys='town plains grass tall_grass metropolis forest sea swamp beach lake seabed mountain badlands cave desert ice_cave meadow power_plant volcano graveyard dojo factory ruins wasteland abyss space construction_site jungle fairy_cave temple slum snowy_forest'.split(' ');
const catalog={...keys,40:'island',41:'laboratory',50:'end'};
const locations=new Set([...Object.values(catalog),'stadium']);
const adventure={city:'metropolis',coast:'beach',lava:'volcano',gym:'stadium',league:'stadium',electric:'metropolis',fire:'volcano',rock:'badlands',water:'beach',poison:'swamp',ice:'ice_cave',ground:'desert',ghost:'graveyard',fighting:'dojo',steel:'factory',psychic:'temple',fairy:'fairy_cave',shore:'beach',dragon:'mountain',bug:'forest',flying:'plains',dark:'slum',normal:'town'};
export function sceneryKey(value){
 const input=String(value??'').toLowerCase();
 if(locations.has(input))return input;
 if(Object.hasOwn(catalog,input))return catalog[input];
 return Object.hasOwn(adventure,input)?adventure[input]:'meadow';
}
export const sceneryUrl=(value,multiple=false)=>'/game/scenery/'+sceneryKey(value)+(multiple?'-multi':'')+'.webp';
