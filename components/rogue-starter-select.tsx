'use client';
import {TERA_TYPES,TERA_LABELS,fixedTeraType} from '@/lib/tera-type.mjs';

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { ArrowLeft, ArrowRight, Check, ChevronLeft, ChevronRight, Flag, LockKeyhole, Minus, Plus, Search, Sparkles, Users, X } from 'lucide-react';
import PokemonImage from './pokemon-image';
import {classicDisplayPokemonName} from '@/lib/rogue-display-name.mjs';
import optionDescriptions from '@/data/starter-option-descriptions.json';
import {STAT_NAMES,NATURE_EFFECTS,genderName,points,normalizeMoves,defaultStarterSelection,starterSelectionError,starterAddReason,validateStarterTeam,starterStatsForNature,starterChallengeError,CHALLENGE_TYPES,EXTRA_CHALLENGES,CHALLENGE_RIBBON_NAMES,projectStarterChallenges,type StarterChallenge,type StarterEntry,type StarterSelection,type RogueStarterSelectProps} from './rogue-starter-logic';
export {defaultStarterSelection,starterCostTotal,starterSelectionError,starterAddReason,validateStarterTeam,starterStatsForNature} from './rogue-starter-logic';
export type {StarterStat,StarterStats,StarterEntry,StarterSelection,StarterTeamValidation,RogueStarterSelectProps} from './rogue-starter-logic';
import './rogue-starter-select.css';

type PickerOption={value:string;label:string;description?:string;disabled?:boolean};
function StarterPicker({label,value,options,disabled,onChange}:{label:string;value:string;options:PickerOption[];disabled?:boolean;onChange:(value:string)=>void}){const ref=useRef<HTMLDetailsElement>(null);const chosen=options.find(o=>o.value===value);return <details className="rss-picker" ref={ref} onToggle={event=>{if(disabled)event.currentTarget.open=false;}}><summary aria-label={label+' · '+(chosen?.label||'선택')} aria-disabled={disabled||undefined}>{chosen?.label||'등록 후 확인'}</summary><div className="rss-picker-list" role="group" aria-label={label+' 선택'}>{options.map(option=><button type="button" key={option.value} disabled={disabled||option.disabled} aria-pressed={option.value===value} onClick={()=>{onChange(option.value);if(ref.current)ref.current.open=false;}}><span>{option.label}</span>{option.description&&<small>{option.description}</small>}</button>)}</div></details>}
const PAGE_SIZE = 48;
export default function RogueStarterSelect({ starters: originalStarters, budget = 10, busy, error, onStart, onCancel, onReduceCost, onUnlockPassive, onBuySpeciesEgg }: RogueStarterSelectProps) {
  const [team, setTeam] = useState<StarterSelection[]>([]);
  const [drafts, setDrafts] = useState<Record<number, StarterSelection>>({});
  const [focusedId, setFocusedId] = useState<number | null>(null);
  const [rovingId, setRovingId] = useState<number | null>(null);
  const [generation, setGeneration] = useState(0);
  const [challengeGeneration, setChallengeGeneration] = useState(0);
  const [challengeType, setChallengeType] = useState(0);
  const [extraChallenges,setExtraChallenges]=useState<Record<number,number>>({});
  const starters=useMemo(()=>projectStarterChallenges(originalStarters,extraChallenges),[originalStarters,extraChallenges]);
  const [query, setQuery] = useState('');
  const [unlockedOnly, setUnlockedOnly] = useState(false);
  const [page, setPage] = useState(0);
  const [pane, setPane] = useState<'catalog' | 'detail'>('catalog');
  const [detailPage,setDetailPage]=useState<'summary'|'moves'|'candy'>('summary');
  const [submitting, setSubmitting] = useState(false);
  const [reducing, setReducing] = useState(false);
  const [localError, setLocalError] = useState('');
  const [status, setStatus] = useState('');
  const root = useRef<HTMLElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const detailHeading = useRef<HTMLHeadingElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const mounted = useRef(true);
  const actionLock = useRef(false);
  const id = useId();
  const locked = busy || submitting || reducing;
  const entries = useMemo(() => new Map(starters.map(entry => [entry.id, entry])), [starters]);
  const focused = entries.get(focusedId ?? -1) || starters.find(entry => entry.unlocked) || starters[0];
  const draft = focused ? drafts[focused.id] || team.find(member => member.id === focused.id) || defaultStarterSelection(focused) : null;
  const selected = !!focused && team.some(member => member.id === focused.id);
  const validation = validateStarterTeam(starters, team, budget);
  const challengeError = starterChallengeError(starters, team, challengeGeneration, challengeType);
  const teamLuck=extraChallenges[4]?0:Math.min(14,team.reduce((total,member)=>{const entry=entries.get(member.id);return total+(member.shiny&&entry?Math.max(1,Math.min(3,(member.variant??((entry.luck??1)-1))+1)):0);},0));
  const filtered = useMemo(() => {
    const text = query.trim().toLocaleLowerCase('ko-KR');
    return starters.filter(entry => (!generation || entry.generation === generation) && (!unlockedOnly || entry.unlocked) && (!text || `${classicDisplayPokemonName(entry)} ${entry.formName || ''} ${entry.id} ${entry.speciesId}`.toLocaleLowerCase('ko-KR').includes(text)));
  }, [starters, generation, unlockedOnly, query]);
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pages - 1);
  const visible = filtered.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE);
  const tabStop = visible.some(entry => entry.id === rovingId) ? rovingId : visible[0]?.id;
  const addReason = focused ? starterAddReason(starters, team, focused.id, budget) : '포켓몬을 선택하세요.';
  const draftError = focused && draft ? starterSelectionError(focused, { ...draft, moves: normalizeMoves(draft.moves) }) : null;
  const selectedStats = focused && draft ? starterStatsForNature(focused.stats, draft.nature) : null;
  const natureEffect = draft ? NATURE_EFFECTS[draft.nature] : undefined;

  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => {
    if (pane === 'detail' && typeof window !== 'undefined' && window.matchMedia('(max-width: 800px)').matches) detailHeading.current?.focus();
  }, [pane, focusedId]);

  function inspect(entry: StarterEntry) {
    setFocusedId(entry.id); setPane('detail'); setLocalError('');
  }
  function updateDraft(patch: Partial<StarterSelection>) {
    if (!focused || !draft || locked) return;
    const next = { ...draft, ...patch, id: focused.id };
    setDrafts(previous => ({ ...previous, [focused.id]: next }));
    setTeam(previous => previous.map(member => member.id === focused.id ? { ...next, moves: normalizeMoves(next.moves) } : member));
    setLocalError('');
  }
  function updateMove(slot: number, move: string) {
    if (!draft) return;
    const moves = Array.from({ length: 4 }, (_, index) => draft.moves[index] || '');
    moves[slot] = move;
    updateDraft({ moves });
  }
  function remove(id: number) {
    if (locked) return;
    setTeam(previous => previous.filter(member => member.id !== id));
    setStatus(`${entries.get(id)?.name || '포켓몬'}을(를) 파티에서 제외했습니다.`); setLocalError('');
  }
  function addFocused() {
    if (!focused || !draft || locked) return;
    const reason = starterAddReason(starters, team, focused.id, budget) || draftError;
    if (reason) { setLocalError(reason); return; }
    setTeam(previous => starterAddReason(starters, previous, focused.id, budget) ? previous : [...previous, { ...draft, moves: normalizeMoves(draft.moves) }]);
    setStatus(`${classicDisplayPokemonName(focused)}을(를) 파티에 추가했습니다.`); setLocalError('');
  }
  async function start() {
    if (actionLock.current || locked) return;
    const result = validateStarterTeam(starters, team, budget);
    if (!result.valid || challengeError) { setLocalError(challengeError || result.error || '파티를 확인해 주세요.'); return; }
    actionLock.current = true; setSubmitting(true); setLocalError('');
    const challenges: StarterChallenge[] = [...EXTRA_CHALLENGES.filter(c=>extraChallenges[c.id]).map(c=>({id:c.id,value:extraChallenges[c.id]})),...(challengeGeneration ? [{id: 0 as const, value: challengeGeneration}] : []), ...(challengeType ? [{id: 1 as const, value: challengeType}] : [])];
    try { await onStart(team.map(member => ({ ...member, moves: [...member.moves] })), challenges.length ? challenges : undefined); }
    catch (cause) { if (mounted.current) setLocalError(cause instanceof Error ? cause.message : '도전을 시작하지 못했습니다. 다시 시도해 주세요.'); }
    finally { actionLock.current = false; if (mounted.current) setSubmitting(false); }
  }
  async function reduceCost() {
    if (!focused || !onReduceCost || locked || actionLock.current) return;
    actionLock.current = true; setReducing(true); setLocalError('');
    try { const result=await onReduceCost(focused.id); if(result && mounted.current)setStatus(classicDisplayPokemonName(focused)+'의 스타터 비용을 낮췄습니다.'); }
    catch (cause) { if (mounted.current) setLocalError(cause instanceof Error ? cause.message : '비용을 감소시키지 못했습니다.'); }
    finally { actionLock.current = false; if (mounted.current) setReducing(false); }
  }
  async function unlockPassive() {
    const cost=focused?.passive?.cost;
    if (!focused || !onUnlockPassive || !cost || locked || actionLock.current) return;
    actionLock.current = true; setReducing(true); setLocalError('');
    try { const result=await onUnlockPassive(focused.id, cost); if(result && mounted.current)setStatus(classicDisplayPokemonName(focused)+'의 패시브 특성을 해금했습니다.'); }
    catch (cause) { if (mounted.current) setLocalError(cause instanceof Error ? cause.message : '패시브 특성을 해금하지 못했습니다.'); }
    finally { actionLock.current = false; if (mounted.current) setReducing(false); }
  }
  async function buySpeciesEgg(){
    const cost=focused?.sameEggCost;if(!focused||!onBuySpeciesEgg||!cost||locked||actionLock.current)return;
    actionLock.current=true;setReducing(true);setLocalError('');
    try{const result=await onBuySpeciesEgg(focused.id,cost);if(result&&mounted.current)setStatus(classicDisplayPokemonName(focused)+'의 알을 받았습니다.');}
    catch(cause){if(mounted.current)setLocalError(cause instanceof Error?cause.message:'알을 교환하지 못했습니다.');}
    finally{actionLock.current=false;if(mounted.current)setReducing(false);}
  }
  function returnToList() {
    setPane('catalog');
    requestAnimationFrame(() => { grid.current?.querySelector<HTMLElement>(`[data-starter-id="${rovingId || focused?.id || ''}"]`)?.focus(); });
  }
  function gridKeyboard(event: KeyboardEvent<HTMLDivElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const buttons = [...(grid.current?.querySelectorAll<HTMLButtonElement>('[data-starter-id]') || [])];
    const index = buttons.indexOf(event.target as HTMLButtonElement);
    if (index < 0 || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return;
    const columns = grid.current ? getComputedStyle(grid.current).gridTemplateColumns.split(' ').length : 1;
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 : index + ({ ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns }[event.key] || 0);
    event.preventDefault(); event.stopPropagation(); buttons[Math.max(0, Math.min(buttons.length - 1, next))]?.focus();
  }
  function resetFilters() { setQuery(''); setGeneration(0); setUnlockedOnly(false); setPage(0); }
  function turnPage(next: number) {
    setPage(next); setRovingId(null);
    requestAnimationFrame(() => { grid.current?.scrollTo({ top: 0 }); grid.current?.querySelector<HTMLButtonElement>('[data-starter-id]')?.focus(); });
  }

  return <section className="rogue-starters-screen" ref={root} aria-label="스타터 파티 편성" aria-busy={locked} onKeyDown={event => {
    if (event.key === 'Escape' && pane === 'detail' && !locked && !(event.target as HTMLElement).matches('select')) { event.preventDefault(); event.stopPropagation(); returnToList(); }
  }}>
    <header className="rss-header"><button className="rss-back" onClick={onCancel} disabled={locked} aria-label="스타터 선택에서 돌아가기"><ArrowLeft size={20} aria-hidden="true"/></button><div><span className="rss-eyebrow">CLASSIC / BUILD YOUR STARTING TEAM</span><h2>이번 모험의 파트너</h2><p>최대 6마리, 합계 {points(budget)}포인트 안에서 파티를 편성하세요.</p></div><div className={`rss-budget ${validation.remaining < 0 ? 'is-over' : ''}`} aria-label={`사용 포인트 ${points(validation.cost)}, 최대 ${points(budget)}, 파티 행운 ${teamLuck}`}><small>스타터 포인트 · 행운 {teamLuck}</small><b>{points(validation.cost)}<span> / {points(budget)}</span></b><span>남은 포인트 {points(Math.max(0, validation.remaining))}</span></div></header>

    <div className="rss-party"><div className="rss-party-label"><Users size={18} aria-hidden="true"/><b>출발 파티</b><span>{team.length} / 6</span></div><ol className="rss-slots">{Array.from({ length: 6 }, (_, index) => {
      const member = team[index], entry = member ? entries.get(member.id) : null;
      return <li key={index} className={member ? 'is-filled' : ''}>{member && entry ? <><button className="rss-slot-main" onClick={() => inspect(entry)} disabled={locked} aria-label={`${index + 1}번 ${classicDisplayPokemonName(entry)}, ${points(entry.cost)}포인트, 설정 보기`}><PokemonImage mon={{ ...entry, shiny: member.shiny, variant: member.variant }} variant="sprite" alt=""/><span><b>{classicDisplayPokemonName(entry)}</b><small>{points(entry.cost)} PT{member.shiny && ' · 이로치'}</small></span></button><button className="rss-slot-remove" disabled={locked} onClick={() => remove(member.id)} aria-label={`${classicDisplayPokemonName(entry)} 파티에서 제외`}><X size={16} aria-hidden="true"/></button></> : member ? <><span className="rss-slot-missing">정보 갱신 필요</span><button className="rss-slot-remove" disabled={locked} onClick={() => remove(member.id)} aria-label="정보가 없는 포켓몬 제외"><X size={16} aria-hidden="true"/></button></> : <button className="rss-slot-empty" disabled={locked} onClick={() => { setPane('catalog'); requestAnimationFrame(() => search.current?.focus()); }} aria-label={`${index + 1}번 빈 파티 자리, 포켓몬 찾기`}><span>0{index + 1}</span><Plus size={18} aria-hidden="true"/><small>파트너 추가</small></button>}</li>;
    })}</ol><div className="rss-point-track" role="meter" aria-label="스타터 포인트 사용량" aria-valuemin={0} aria-valuemax={budget} aria-valuenow={Math.min(budget, validation.cost)}><i className={validation.remaining < 0 ? 'is-over' : ''} style={{ transform: `scaleX(${Math.min(1, Math.max(0, validation.cost / Math.max(.001, budget)))})` }}/></div></div>

    <div className="rss-pane-nav"><button className={pane === 'catalog' ? 'is-active' : ''} aria-pressed={pane === 'catalog'} onClick={returnToList}><Search size={17} aria-hidden="true"/>포켓몬 목록</button><button className={pane === 'detail' ? 'is-active' : ''} aria-pressed={pane === 'detail'} disabled={!focused} onClick={() => setPane('detail')}>선택 포켓몬 설정<ChevronRight size={17} aria-hidden="true"/></button></div>

    <div className="rss-layout" data-pane={pane}>
      <div className="rss-catalog"><div className="rss-catalog-controls"><div className="rss-search-row"><label className="rss-search" htmlFor={`${id}-search`}><Search size={18} aria-hidden="true"/><input id={`${id}-search`} ref={search} type="search" autoComplete="off" value={query} placeholder="포켓몬 이름 · 도감 번호" aria-label="스타터 이름 또는 도감 번호 검색" disabled={locked} onChange={event => { setQuery(event.target.value); setPage(0); }}/></label><label className="rss-unlocked-filter"><input type="checkbox" checked={unlockedOnly} disabled={locked} onChange={event => { setUnlockedOnly(event.target.checked); setPage(0); }}/><span>해금만 보기</span></label></div><div className="rss-generations" aria-label="세대별 스타터 필터">{Array.from({ length: 10 }, (_, gen) => <button key={gen} className={generation === gen ? 'is-active' : ''} aria-pressed={generation === gen} disabled={locked} onClick={() => { setGeneration(gen); setPage(0); }}>{gen === 0 ? '전체' : `${gen}세대`}</button>)}</div><div className="rss-list-caption"><span>{filtered.length.toLocaleString('ko-KR')}종 · {starters.filter(entry => entry.unlocked).length.toLocaleString('ko-KR')}종 해금</span><span>한 페이지 {PAGE_SIZE}마리</span></div></div>
        {visible.length ? <div className="rss-mon-grid" ref={grid} onKeyDown={gridKeyboard} aria-label="스타터 목록">{visible.map(entry => {
          const teamIndex = team.findIndex(member => member.id === entry.id);
          return <button key={entry.id} className={`rss-mon ${entry.unlocked ? '' : 'is-locked'} ${focused?.id === entry.id ? 'is-focused' : ''} ${teamIndex >= 0 ? 'is-chosen' : ''}`} disabled={locked} tabIndex={tabStop === entry.id ? 0 : -1} data-starter-id={entry.id} onFocus={() => setRovingId(entry.id)} onClick={() => inspect(entry)} aria-pressed={focused?.id === entry.id} aria-label={`${classicDisplayPokemonName(entry)}, ${points(entry.cost)}포인트, ${teamIndex >= 0 ? `파티 ${teamIndex + 1}번` : entry.unlocked ? '해금됨' : '포획·부화로 등록'}, 상세 보기`}><span className="rss-mon-meta"><span>{teamIndex >= 0 ? <><Check size={12} aria-hidden="true"/>{teamIndex + 1}</> : !entry.unlocked ? <LockKeyhole size={13} aria-hidden="true"/> : `#${entry.speciesId}`}</span><b>{points(entry.cost)}</b></span><span className="rss-mon-art"><PokemonImage mon={entry} variant="sprite" normalizeSprite alt=""/></span><b className="rss-mon-name">{classicDisplayPokemonName(entry)}</b>{entry.pokerus&&<span className="rss-pokerus">포켓러스</span>}{!entry.unlocked && <span className="rss-locked-label">포획·부화로 등록</span>}</button>;
        })}</div> : <div className="rss-no-results"><Search size={30} aria-hidden="true"/><h3>조건에 맞는 포켓몬이 없습니다.</h3><p>이름이나 세대 필터를 바꿔보세요.</p><button className="rss-button rss-button-outline" disabled={locked} onClick={resetFilters}>필터 초기화</button></div>}
        <div className="rss-pagination"><button disabled={locked || currentPage === 0} onClick={() => turnPage(currentPage - 1)} aria-label="이전 스타터 목록 페이지"><ChevronLeft size={19} aria-hidden="true"/>이전</button><span><b>{currentPage + 1}</b> / {pages}</span><button disabled={locked || currentPage + 1 >= pages} onClick={() => turnPage(currentPage + 1)} aria-label="다음 스타터 목록 페이지">다음<ChevronRight size={19} aria-hidden="true"/></button></div>
      </div>

      <aside className="rss-detail" aria-label="선택한 스타터 설정">{focused && draft && selectedStats ? <><div className="rss-detail-heading"><button className="rss-detail-back" onClick={returnToList} aria-label="포켓몬 목록으로 돌아가기"><ArrowLeft size={18} aria-hidden="true"/>목록</button><span className="rss-eyebrow">PARTNER DATA / GEN {focused.generation}</span><div className="rss-detail-identity"><div className="rss-detail-sprite" key={focused.id}><PokemonImage mon={{ ...focused, shiny: draft.shiny, variant: draft.variant }} variant="battle" eager/></div><div><h3 ref={detailHeading} tabIndex={-1}>{classicDisplayPokemonName(focused)}</h3><span className="rss-type-row">{focused.types.map(type => <span key={type}>{type}</span>)}</span>{(focused.challengeRibbons?.generations.length||focused.challengeRibbons?.types.length||focused.challengeRibbons?.other?.length)?<p>챌린지 리본 · {[...(focused.challengeRibbons?.generations||[]).map(g=>`${g}세대`),...(focused.challengeRibbons?.types||[]).map(t=>CHALLENGE_TYPES[t-1]).filter(Boolean),...(focused.challengeRibbons?.other||[]).map(key=>CHALLENGE_RIBBON_NAMES[key]).filter(Boolean)].join(' · ')}</p>:null}<span className="rss-detail-cost">{points(focused.cost)}<small>포인트</small>{!!focused.costReduction && <span>감소 {focused.costReduction}회</span>}</span></div></div></div>
        {!focused.unlocked && <div className="rss-lock-note"><LockKeyhole size={18} aria-hidden="true"/><div><b>아직 해금되지 않았습니다.</b><p>포켓몬을 포획하거나 알을 부화하면 스타터로 등록됩니다.</p></div></div>}
        <nav className="rss-detail-tabs" aria-label="스타터 설정 분류"><button type="button" aria-pressed={detailPage==='summary'} onClick={()=>setDetailPage('summary')}>설정 · 능력치</button><button type="button" aria-pressed={detailPage==='moves'} onClick={()=>setDetailPage('moves')}>출발 기술</button><button type="button" aria-pressed={detailPage==='candy'} onClick={()=>setDetailPage('candy')}>사탕 · 강화</button></nav><div className="rss-detail-body" data-detail-page={detailPage}><div className="rss-config-grid"><div className="rss-field"><span>특성</span><StarterPicker label="특성" value={draft.ability} disabled={locked||!focused.unlocked||!focused.abilities.length} options={focused.abilities.map(ability=>({value:ability.key,label:ability.name,description:(optionDescriptions.abilities as Record<string,string>)[ability.key]||'효과 설명을 확인할 수 없습니다.'}))} onChange={value=>updateDraft({ability:value})}/></div><div className="rss-field"><span>성격</span><StarterPicker label="성격" value={draft.nature} disabled={locked||!focused.unlocked||!focused.natures.length} options={focused.natures.map(nature=>{const effect=NATURE_EFFECTS[nature.key],label=(key:string)=>STAT_NAMES.find(([stat])=>stat===key)?.[1]||key;return {value:nature.key,label:nature.name,description:effect?label(effect[0])+' 상승 · '+label(effect[1])+' 하락':'능력치 보정 없음'};})} onChange={value=>updateDraft({nature:value})}/></div><label className="rss-field" htmlFor={`${id}-gender`}><span>성별</span><select id={`${id}-gender`} value={draft.gender} disabled={locked || !focused.unlocked || !focused.genders.length} onChange={event => updateDraft({ gender: event.target.value })}>{focused.genders.length ? focused.genders.map(gender => <option key={gender} value={gender}>{genderName(gender)}</option>) : <option value="N">성별 없음</option>}</select></label><div className="rss-field"><span>색상</span><div className="rss-shiny-controls"><button aria-pressed={!draft.shiny} className={!draft.shiny ? 'is-active' : ''} disabled={locked || !focused.unlocked} onClick={() => updateDraft({ shiny: false })}>일반</button><button aria-pressed={draft.shiny} className={draft.shiny ? 'is-active' : ''} disabled={locked || !focused.unlocked || !focused.shinyUnlocked} onClick={() => updateDraft({ shiny: true })} aria-label={focused.shinyUnlocked ? '색이 다른 모습 선택' : '색이 다른 포켓몬을 포획하거나 부화해 등록'}><Sparkles size={14} aria-hidden="true"/>{focused.shinyUnlocked ? '이로치' : <LockKeyhole size={13} aria-hidden="true"/>}</button></div>{draft.shiny && <label className="rss-field"><span>이로치 변종</span><select aria-label="이로치 변종" value={draft.variant ?? focused.shinyVariants?.at(-1) ?? 0} disabled={locked} onChange={event=>updateDraft({variant:Number(event.target.value)})}>{(focused.shinyVariants||[]).map(v=><option key={v} value={v}>{["노랑 · 행운 1","파랑 · 행운 2","빨강 · 행운 3"][v]}</option>)}</select></label>}</div></div>
          <label className="rss-field"><span>테라스탈 타입</span><select aria-label="테라스탈 타입" value={draft.teraType||focused.teraTypes?.[0]||''} disabled={locked||!focused.unlocked||!!fixedTeraType(focused.speciesId)} onChange={event=>updateDraft({teraType:event.target.value||undefined})}>{(focused.teraTypes||[]).map((type:string)=><option key={type} value={type}>{TERA_LABELS[TERA_TYPES.indexOf(type)]||type}</option>)}</select></label>
          {focused.passive?.key && <div className="rss-candy rss-passive"><div><b>패시브 · {focused.passive.name || focused.passive.key}</b><span>보유 사탕 {focused.candies || 0}개</span></div>{focused.passive.unlocked ? <label><input type="checkbox" checked={draft.passive !== false} disabled={locked || !focused.unlocked} onChange={event=>updateDraft({passive:event.target.checked})}/> 패시브 사용</label> : focused.passive.cost && onUnlockPassive ? <button className="rss-button rss-button-outline" disabled={locked || !focused.unlocked || (focused.candies || 0)<focused.passive.cost} onClick={()=>void unlockPassive()}>{reducing?'적용 중…':'사탕 '+focused.passive.cost+'개로 해금'}</button> : <span>진화 전 스타터에서 해금</span>}</div>}
          <div className="rss-stats"><div className="rss-section-heading"><h4>능력치와 영구 IV</h4><span>Lv.5 · EV 0</span></div><div className="rss-radar-layout"><svg className="rss-radar" viewBox="-24 -16 168 152" role="img" aria-label={'능력치 비교 그래프. '+STAT_NAMES.map(([stat,name])=>name+' '+selectedStats[stat]).join(', ')}><polygon className="rss-radar-grid" points="60,10 103.3,35 103.3,85 60,110 16.7,85 16.7,35"/><polygon className="rss-radar-grid" points="60,35 81.65,47.5 81.65,72.5 60,85 38.35,72.5 38.35,47.5"/>{STAT_NAMES.map(([stat],i)=>{const angle=(Math.PI*2*i/6)-Math.PI/2;return <line key={stat} className="rss-radar-axis" x1="60" y1="60" x2={60+50*Math.cos(angle)} y2={60+50*Math.sin(angle)}/>})}{STAT_NAMES.map(([stat,name],i)=>{const angle=(Math.PI*2*i/6)-Math.PI/2,x=60+57*Math.cos(angle),y=60+57*Math.sin(angle);return <text key={'label-'+stat} className="rss-radar-label" x={x} y={y} textAnchor={i===0||i===3?'middle':i<3?'start':'end'} dominantBaseline="middle">{name==='특수공격'?'특공':name==='특수방어'?'특방':name}</text>})}<polygon className="rss-radar-value" points={STAT_NAMES.map(([stat],i)=>{const angle=(Math.PI*2*i/6)-Math.PI/2,scale=selectedStats[stat]/Math.max(1,...STAT_NAMES.map(([key])=>selectedStats[key]));return (60+50*scale*Math.cos(angle))+','+(60+50*scale*Math.sin(angle));}).join(' ')}/></svg><table><thead><tr><th scope="col">능력</th><th scope="col">능력치</th><th scope="col">IV / 31</th></tr></thead><tbody>{STAT_NAMES.map(([stat, name]) => <tr key={stat}><th scope="row">{name}{natureEffect?.[0] === stat ? <span className="rss-nature-up" aria-label="성격으로 상승">↑</span> : natureEffect?.[1] === stat ? <span className="rss-nature-down" aria-label="성격으로 하락">↓</span> : null}</th><td>{selectedStats[stat]}</td><td><span className="rss-iv-track" aria-hidden="true"><i style={{ transform: `scaleX(${Math.max(0, Math.min(1, focused.ivs[stat] / 31))})` }}/></span><b>{focused.ivs[stat]}</b></td></tr>)}</tbody></table></div><p>그래프는 이 포켓몬의 최고 능력치를 기준으로 비교합니다. IV는 31이 최대입니다.</p></div>
          <fieldset className="rss-moves" disabled={locked || !focused.unlocked}><legend>출발 기술 <span>고유 기술 1–4개</span></legend>{[0, 1, 2, 3].map(slot => <div key={slot} className="rss-move"><span>0{slot + 1}</span><StarterPicker label={slot+1+'번 출발 기술'} value={draft.moves[slot]||''} disabled={locked||!focused.unlocked} options={[{value:'',label:'선택하지 않음'},...[...new Set(focused.moves)].map(move=>({value:move,label:move,description:(optionDescriptions.moves as Record<string,string>)[move]||'효과 설명을 확인할 수 없습니다.',disabled:draft.moves.some((chosen,index)=>index!==slot&&chosen===move)}))]} onChange={value=>updateMove(slot,value)}/></div>)}</fieldset>
          {onReduceCost && focused.unlocked && (focused.reductionCost || 0) > 0 && <div className="rss-candy"><div><b>스타터 비용 감소</b><span>보유 사탕 {focused.candies || 0}개</span></div><button className="rss-button rss-button-outline" disabled={locked || (focused.candies || 0) < (focused.reductionCost || 0)} onClick={() => void reduceCost()}><Minus size={15} aria-hidden="true"/>{reducing ? '적용 중…' : `사탕 ${focused.reductionCost}개 사용`}</button>{(focused.candies || 0) < (focused.reductionCost || 0) && <p>사탕 {(focused.reductionCost || 0) - (focused.candies || 0)}개가 더 필요합니다.</p>}</div>}
          {onBuySpeciesEgg && focused.unlocked && !!focused.sameEggCost && <div className="rss-candy"><div><b>이 스타터의 알</b><span>보유 사탕 {focused.sameEggCandies || 0}개</span></div><button className="rss-button rss-button-outline" disabled={locked || (focused.sameEggCandies || 0) < focused.sameEggCost} onClick={() => void buySpeciesEgg()}>사탕 {focused.sameEggCost}개로 알 교환</button></div>}
          <div className="rss-add-area">{selected ? <><p><Check size={16} aria-hidden="true"/>파티에 편성됨 · 설정 변경은 바로 적용됩니다.</p><button className="rss-button rss-button-outline" disabled><Check size={18} aria-hidden="true"/>파티 편성 완료</button><button className="rss-remove-link" disabled={locked} onClick={() => remove(focused.id)}>이 포켓몬을 파티에서 제외</button></> : <><button className="rss-button rss-button-primary" disabled={locked || !!addReason || !!draftError} onClick={addFocused}><Plus size={19} aria-hidden="true"/>파티에 추가<span>{points(focused.cost)} PT</span></button>{(addReason || draftError) && <p className="rss-add-reason">{addReason || draftError}</p>}</>}</div>
        </div></> : <div className="rss-detail-empty"><Users size={34} aria-hidden="true"/><h3>첫 파트너를 찾아보세요.</h3><p>목록에서 포켓몬을 고르면 능력과 출발 기술을 확인할 수 있습니다.</p></div>}</aside>
    </div>

    <details className="rss-challenge"><summary>챌린지 설정 {challengeGeneration || challengeType || Object.values(extraChallenges).some(Boolean) ? '· 선택됨' : '· 일반 도전'}</summary><div className="rss-challenge-fields"><label>세대 제한<select value={challengeGeneration} disabled={locked} onChange={e=>{setChallengeGeneration(Number(e.target.value));setLocalError('');}}><option value={0}>제한 없음</option>{Array.from({length:9},(_,i)=><option key={i+1} value={i+1}>{i+1}세대만</option>)}</select></label><label>타입 제한<select value={challengeType} disabled={locked} onChange={e=>{setChallengeType(Number(e.target.value));setLocalError('');}}><option value={0}>제한 없음</option>{CHALLENGE_TYPES.map((name,i)=><option key={name} value={i+1}>{name} 타입만</option>)}</select></label>{EXTRA_CHALLENGES.map(challenge=><label key={challenge.id}>{challenge.name}<select aria-label={challenge.name} value={extraChallenges[challenge.id]||0} disabled={locked} onChange={e=>{const value=Number(e.target.value);setExtraChallenges(previous=>({...previous,[challenge.id]:value}));if(challenge.id===4){const projected=projectStarterChallenges(originalStarters,{...extraChallenges,[4]:value});const normalize=(member:StarterSelection)=>{const entry=projected.find(p=>p.id===member.id);if(!entry)return member;const fallback=defaultStarterSelection(entry);return {...member,ability:entry.abilities.some(a=>a.key===member.ability)?member.ability:fallback.ability,nature:entry.natures.some(n=>n.key===member.nature)?member.nature:fallback.nature,passive:value?false:member.passive,moves:member.moves.filter(m=>entry.moves.includes(m)).length?member.moves.filter(m=>entry.moves.includes(m)):fallback.moves};};setTeam(previous=>previous.map(normalize));setDrafts(previous=>Object.fromEntries(Object.entries(previous).map(([key,member])=>[key,normalize(member)])));}setLocalError('');}}><option value={0}>끄기</option>{challenge.options.map((name,i)=><option key={name} value={i+1}>{name}</option>)}</select>{!!extraChallenges[challenge.id]&&<small>{challenge.description}</small>}</label>)}</div><p>선택한 조건을 함께 적용합니다. 세대·타입 제한은 배틀 참가 조건입니다.</p></details>
    <div className="rss-run-note"><Flag size={20} aria-hidden="true"/><p><b>새 도전은 모두 Lv.5 · EV 0으로 출발합니다.</b> 이전 도전의 레벨과 도구는 초기화되고, 영구 IV와 포획·부화 등록 기록은 유지됩니다. 스타팅 포켓몬 27종 중 무작위 1종이 처음 등록됩니다.</p></div>
    <div className="rss-status" role="status" aria-live="polite" aria-atomic="true">{status}</div>
    {(error || localError) && <p className="rss-error" role="alert">{error || localError}</p>}
    <div className="rss-launchbar"><div><span className="rss-eyebrow">READY FOR FLOOR 1?</span><b>{team.length ? `${team.length}마리와 출발 준비` : '파트너를 기다리고 있습니다.'}</b><p>{challengeError || validation.error || `${points(validation.cost)} / ${points(budget)}포인트 · Lv.5로 출발합니다.`}</p></div><button className="rss-button rss-button-start" disabled={locked || !validation.valid || !!challengeError} onClick={() => void start()}>{submitting || busy ? '팀을 준비하는 중…' : '이 파티로 도전 시작'}<ArrowRight size={21} aria-hidden="true"/></button></div>
    <p className="rss-key-help">방향키: 목록 이동 · Enter: 상세 확인 · Esc: 목록으로 돌아가기</p>
  </section>;
}
