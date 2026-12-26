// Heights are metres. A logarithmic curve keeps small and large species distinct
// while limiting obstruction on a shared battlefield.
export function classicSpeciesScale(mon, heights) {
  const key=String(mon?.battleAppearance||mon?.rogueBattleSpecies||'').toLowerCase().replace(/[^a-z0-9]/g,'');
  const byKey=heights?.byKey||{}, byId=heights?.byId||{};
  const candidates=[byKey[key],byId[String(mon?.id)]];
  const height=candidates.find(value=>Number.isFinite(value)&&value>0);
  return height===undefined?1:Math.max(.65,Math.min(1.35,.82+.32*Math.log2(1+height)));
}

// Width of the square image box as a fraction of the stage. Apply height
// once, after removing transparent margins, then bound its visible rectangle.
export function stageFootprint(own, multi, species, preference, aspect, width, height) {
  const size = Math.max(.78, Math.min(1.22, 1 + (species - 1.12)*.78)) * preference;
  const w = Math.max(.16,width), h = Math.max(.16,height);
  const ideal = multi ? (own?.124:.111) : (own?.223:.165);
  const limitW = multi ? .133 : own?.293:.221;
  const limitH = multi ? .255 : own?.437:.273;
  return Math.min(ideal*size/Math.max(w,h*.93),limitW/w,limitH/aspect/h,multi?.283:own?.475:.37);
}
