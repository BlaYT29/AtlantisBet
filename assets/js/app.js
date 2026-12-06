import {catalogVisible849,catalogTradable849} from './catalog-scope-v849.mjs?v=849';
import {allowedCompetition} from './league-scope-v848.mjs?v=848';
import { displayTeam, displayCompetition } from './catalog-names-v40.mjs?v=846';
import { matchSourceLabel, uniqueCatalog, referenceValues, serverValues } from './catalog-v39b.mjs?v=846';
// --- [BLOQUE 1: IMPORTS Y ESTADO GLOBAL DE LA APP] ---
import {viewStatus,viewScore} from './live-score.mjs?v=780';
import {catalogQuote} from './catalog-references.mjs?v=800';
import {visibleCatalog,quoteAvailable,catalogQuoteAvailable} from './catalog-view.mjs?v=830';
import {readPoints} from './recreation-points.mjs?v=620';
import {makeCloudPoints,resolvedCount} from './recreation-cloud.mjs?v=700';
import {inFourDays} from './catalog-sportscore.mjs?v=848';
import {fixtureFor,fixtureState,recordState,filterRecords,formatPoints,calculationSnapshot,predictionOutcome,recordOutcome,ticketCashoutQuote,ticketDisplayOutcome,ticketDisplaySelection} from './prediction-history.mjs?v=761';
import {forecastFor,validForecastKey,combinedExtra} from './forecast-markets.mjs?v=810';
import {client} from './supabase-client.js?v=180';
import {mountCaptcha, clearCaptcha, resetCaptcha} from './captcha.js';
import {leagues,matches,label,name,img,loadSports,feedError,detailContent,safeLogo,secondaryStatus,secondaryDateStatus,enrichSports} from './data.js?v=849';
import {groupCompetitions,competitionGroupId,preMatchOpen as basePreMatchOpen,visibleStatus} from './competition-menu.js?v=846';

console.info("AtlantisBet catálogo v849 activo");

const preMatchOpen=(m,now=Date.now())=>allowedCompetition(m)&&catalogTradable849(m)&&basePreMatchOpen(m,now);
const MIN_STAKE_CLP=500;
const MAX_STAKE_CLP=1000000;
const MAX_COMBO_SELECTIONS=15;
const BONUS_MIN_SIMPLE_ODD=1.50;
const BONUS_MIN_COMBO_LEG_ODD=1.30;

let feedLoaded=false;
let pendingDraft=[];
let slipMode='simple', amounts={}, comboAmount=1000, storageReady=false;
const $=x=>document.getElementById(x), fav=new Set(), selections=new Map();
let fullCatalog=false;
let competitionFilter='',hours=0,query='',base='inicio',demoUser=false,ticketFilter='all',ticketPage=0,keepSelection=false;
const fmt=d=>{const tz='America/Santiago', day=x=>new Intl.DateTimeFormat('en-CA',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit'}).format(x), now=new Date(), tomorrow=new Date(+now+86400000), date=day(d)===day(now)?'Hoy':day(d)===day(tomorrow)?'Mañana':new Intl.DateTimeFormat('es-CL',{timeZone:tz,day:'numeric',month:'short'}).format(d).replace('.','');return date+' · '+new Intl.DateTimeFormat('es-CL',{timeZone:tz,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(d)};
const resetSearch=()=>{query="";$("search").value="";$("searchWrap").hidden=true};
const path=()=>location.hash.slice(1)||'inicio';
const expandedGroups=new Set();
let menuSignature='';
const collapsedSections=new Set();
let collapseAllDefault=false;
function sectionKey(key,comp){return encodeURIComponent(JSON.stringify([key,comp]));}
const cleanTeamName=displayTeam;
const LEAGUE_NAME_MAP={
  'argentine reserve league':'Reserva de Argentina',
  'argentine reserva':'Reserva de Argentina',
  'argentine youth league':'Liga Juvenil de Argentina',
  'argentine juvenil liga':'Liga Juvenil de Argentina',
  'argentina youth league':'Liga Juvenil de Argentina',
  'argentina reserve league':'Reserva de Argentina',
  'bra rjw':'Carioca Femenino',
  'brazilian league':'Brasileirão Serie A',
  'brazil serie a':'Brasileirão Serie A',
  'colombia primera a':'Primera A · Colombia',
  'copa uruguay':'Copa Uruguay',
  'uruguay cup':'Copa Uruguay',
  'peruvian liga 1':'Liga 1',
  'copa fares lopes':'Copa Fares Lopes',
  'paulista - sub-20':'Paulista Sub-20',
  'kings copa':'Kings Copa'
};
function cleanLeagueName(rawName,fallbackId=''){
  const baseStr=displayCompetition(rawName||name(fallbackId)||'').trim();
  if(!baseStr)return '';
  const key=baseStr.toLowerCase().replace(/\s+/g,' ');
  if(key==='serie a'&&fallbackId==='br')return 'Brasileirão Serie A';
  if(LEAGUE_NAME_MAP[key])return LEAGUE_NAME_MAP[key];
  if(key.includes('premier league'))return baseStr.replace(/Premier League/gi,'Premier League');
  return baseStr
    .replace(/\bReserve League\b/gi,'Reserva')
    .replace(/\bReserves League\b/gi,'Reserva')
    .replace(/\bLeague\b/gi,'Liga')
    .replace(/\bWomen(?:'s)?\b/gi,'Femenino')
    .replace(/\bReserves?\b/gi,'Reserva')
    .replace(/\bYouth\b/gi,'Juvenil')
    .replace(/\bCup\b/gi,'Copa')
    .replace(/\bChampionship\b/gi,'Campeonato')
    .replace(/\bFriendly\b/gi,'Amistoso')
    .replace(/\s+-\s+/g,' · ')
    .trim();
}
// --- [FIN BLOQUE 1: IMPORTS Y ESTADO GLOBAL DE LA APP] ---

// --- [BLOQUE 2: CASCADA DE CUOTAS (API -> MANUAL), MERCADOS EXTRA Y REGLAS DE BONO] ---
const roundOdd=v=>{
  const n=Number(v);
  return typeof n==='number'&&Number.isFinite(n)&&n>1?Math.round(n*100)/100:0;
};
function extraMarketOptions(m){
  if(m?.informationalOnly)return [];
  if(!m||m.source==='sportscore')return [];
  const fromManual=Array.isArray(m?.manualExtraForecasts)?m.manualExtraForecasts:[];
  const fromFeed=Array.isArray(combinedExtra(m))?combinedExtra(m):[];
  const byKey=new Map();
  for(const item of fromFeed){
    if(item&&item.key&&roundOdd(item.factor)>1)byKey.set(String(item.key),item);
  }
  for(const item of fromManual){
    if(item&&item.key&&roundOdd(item.factor)>1)byKey.set(String(item.key),item);
  }
  return [...byKey.values()];
}
function lookupForecast(m,key){
  if(!m||m.informationalOnly||typeof key!=='string')return null;
  const custom=extraMarketOptions(m).find(x=>String(x.key)===key);
  if(custom)return custom;
  return forecastFor(m,key)||null;
}
function isValidChoiceKey(m,key){
  if(typeof key==='number')return key===0||key===1||key===2;
  if(typeof key!=='string')return false;
  if(lookupForecast(m,key))return true;
  return validForecastKey(key);
}
function matchQuotes(m,now=Date.now()){
  if(!m||!preMatchOpen(m,now))return null;
  return serverValues(m,now);
}
const oddFor=(id,i)=>{
  const m=matches.find(x=>x.id===id);
  if(!m||m.source==='sportscore'||!preMatchOpen(m))return 0;
  if(typeof i==='number'){
    const q=matchQuotes(m);
    const v=q?.[i];
    return roundOdd(v);
  }
  return roundOdd(lookupForecast(m,i)?.factor||0);
};
function renderLeagueMenu(rows,k){const groups=groupCompetitions(rows,leagues);const signature=JSON.stringify([groups,k,rows.length]);if(signature===menuSignature)return;menuSignature=signature;$('leagues').innerHTML='<button class="all-leagues" data-route="deportes"><span>Todas las competiciones</span><small>'+rows.length+'</small></button>'+groups.map(g=>`<button class="league-parent ${g.key===k?'active':''}" data-league-pick="${g.key}" data-league-id=""><img src="${img(g.key)}" alt=""><span>${escapeHTML(cleanLeagueName(g.title,g.key))}</span><small>${g.items.reduce((n,x)=>n+x.count,0)}</small></button>`).join('');}
function renderFilters(v){const ranges=v==='en-vivo'?[]:v==='resultados'?[[0,'Todos'],[24,'Últimas 24 h'],[168,'Últimos 7 días'],[336,'Últimos 14 días']]:[[0,'Todos'],[1,'1 h'],[3,'3 h'],[6,'6 h'],[24,'24 h'],[72,'3 días'],[96,'4 días']];$('filters').hidden=!ranges.length;$('filters').innerHTML=ranges.map(([h,n])=>`<button data-hours="${h}">${n}</button>`).join('');}
function choiceButtons(m,detailView=false){
  const ref=referenceValues(m);
  const referenceHTML=()=>`<div class="reference-factors"><small>Cuotas de referencia · The Odds API</small><div class="provider-choices">${ref.map((v,i)=>`<button type="button" disabled aria-label="${pickSide(i)}: ${v.toFixed(2)} (informativo)"><small>${pickSide(i)}</small><b>${v.toFixed(2)}</b></button>`).join('')}</div><small>Mercado no habilitado</small></div>`;
  if(m?.informationalOnly)return ref?referenceHTML():'<div class="reference-factors"><small>Calendario · cuotas no disponibles</small></div>';
  if(!preMatchOpen(m))return '';
  const values=matchQuotes(m);
  if(!values){
    if(ref)return referenceHTML();
    return extraMarketOptions(m).length?(detailView?'':`<div class="reference-factors"><button data-match="${m.id}">Ver mercados</button></div>`):'<div class="reference-factors"><small>Cuotas no disponibles</small></div>';
  }
  const choices=values.map((r,i)=>r>1?`<button data-choice="${m.id}:${i}" class="${selections.get(m.id)===i?'active':''}" aria-pressed="${selections.get(m.id)===i}"><small>${pickSide(i)}</small><b>${r.toFixed(2)}</b></button>`:'').filter(Boolean).join('');
  return choices?`<div class="provider-quotes"><div class="provider-choices">${choices}</div><small>${escapeHTML(m.serverQuoteV41?.source||'')}</small></div>`:'';
}
function comparisonOnly(){return [...selections].some(([id,i])=>{const m=matches.find(x=>x.id===id);return !m||!preMatchOpen(m)||!isValidChoiceKey(m,i)||!oddFor(id,i);});}

function bonusOddViolation(m,odd,isCombo){
  const usingBonusWallet=typeof betWalletSource!=='undefined'&&betWalletSource==='bonus';
  const active=usingBonusWallet&&(typeof hasActiveBonus==='function'?hasActiveBonus():false);
  if(!active||!m||!Number.isFinite(odd)||odd<=0)return '';
  const b=typeof getActiveBonus==='function'?getActiveBonus():null;
  const minSimple=Number(b?.min_simple_odd||BONUS_MIN_SIMPLE_ODD);
  const minCombo=Number(b?.min_combo_leg_odd||BONUS_MIN_COMBO_LEG_ODD);
  const labelMatch=`${cleanTeamName(m.home)} – ${cleanTeamName(m.away)}`;
  if(isCombo){
    if(odd<minCombo){
      return `${labelMatch} tiene cuota ${odd.toFixed(2)} (mínimo ${minCombo.toFixed(2)} por evento en combinada al jugar con saldo de bono).`;
    }
    return '';
  }
  if(odd<minSimple){
    return `${labelMatch} tiene cuota ${odd.toFixed(2)} (mínimo ${minSimple.toFixed(2)} en apuesta simple al jugar con saldo de bono).`;
  }
  return '';
}

function slipBonusWarnings(){
  if(typeof betWalletSource==='undefined'||betWalletSource!=='bonus')return [];
  const isCombo=slipMode==='combo'&&selections.size>1;
  const warnings=[];
  for(const [id,i] of selections){
    const m=matches.find(x=>x.id===id);
    const odd=oddFor(id,i);
    const msg=bonusOddViolation(m,odd,isCombo);
    if(msg)warnings.push(msg);
  }
  return warnings;
}
// --- [FIN BLOQUE 2: CASCADA DE CUOTAS (API -> MANUAL), MERCADOS EXTRA Y REGLAS DE BONO] ---

// --- [BLOQUE 3: TALÓN, BORRADORES, MÍNIMO 500 CLP, TOPE 15, BONO Y GUARDADO] ---
const nf=n=>new Intl.NumberFormat('es-CL',{maximumFractionDigits:0}).format(Math.round(Number(n)||0));
const storageKey=()=>`atl.sports.v23.${currentUser?.id||'guest'}`;
const oldStorageKey=()=>`atl.qa.v11.${currentUser?.id||'guest'}`;
function migrateLocalQA(){try{if(localStorage.getItem(storageKey())!==null)return;const old=JSON.parse(localStorage.getItem(oldStorageKey())||'{}');localStorage.setItem(storageKey(),JSON.stringify({fav:Array.isArray(old.fav)?old.fav:[]}));localStorage.removeItem(oldStorageKey()+'.qa');localStorage.removeItem(oldStorageKey());}catch(e){console.warn('No se pudo reiniciar el entorno local',e)}}
const pickName=(m,i)=>typeof i==='string'?(lookupForecast(m,i)?.title||'Selección no disponible'):i===0?cleanTeamName(m.home):i===2?cleanTeamName(m.away):'Empate';
const pickSide=i=>['Local','Empate','Visita'][i];
const pickMarket=(m,i)=>typeof i==='string'?(lookupForecast(m,i)?.groupName||'Pronóstico'):'Resultado del partido';
const pickDescription=(m,i)=>typeof i==='string'?pickMarket(m,i):pickSide(i)+' · Resultado del partido';

const WELCOME_BONUS_MIN_DEPOSIT=5000;
const WELCOME_BONUS_MAX_CLP=20000;
const WELCOME_BONUS_ROLLOVER_MULT=6;

let cachedActiveBonus=null;
let welcomeBonusArmed=false;
let betWalletSource='real'; // 'real' | 'bonus'
let walletMenuOpen=false;
let confirmCancelBonus=false;
let cancellingBonus=false;

async function refreshActiveBonus(){
  try{
    if(!currentUser?.id||!client){
      cachedActiveBonus=null;
      betWalletSource='real';
      return null;
    }
    const {data,error}=await client
      .from('atl_user_bonuses')
      .select('id,source_type,bonus_balance_clp,rollover_target_clp,rollover_completed_clp,min_simple_odd,min_combo_leg_odd,status,created_at')
      .eq('user_id',currentUser.id)
      .eq('status','active')
      .order('created_at',{ascending:false})
      .limit(1);
    if(error){
      console.warn('No se pudo consultar bono activo:',error.message);
      return cachedActiveBonus;
    }
    const row=Array.isArray(data)?(data[0]||null):(data||null);
    cachedActiveBonus=row;
    if(hasActiveBonus())welcomeBonusArmed=false;
    if(!hasActiveBonus())betWalletSource='real';
    if(typeof syncWalletSelectorDOM==='function')syncWalletSelectorDOM();
    if(typeof refreshSlips==='function')refreshSlips();
    return cachedActiveBonus;
  }catch(_e){
    return cachedActiveBonus;
  }
}

if(typeof client!=='undefined'&&client?.auth?.onAuthStateChange){
  client.auth.onAuthStateChange((_ev,session)=>{
    if(session?.user){
      setTimeout(()=>{void refreshActiveBonus();},50);
    }else{
      cachedActiveBonus=null;
      welcomeBonusArmed=false;
      betWalletSource='real';
    }
  });
}

function hasActiveBonus(){
  return Boolean(cachedActiveBonus&&cachedActiveBonus.status==='active'&&Number(cachedActiveBonus.bonus_balance_clp||0)>0);
}

function getActiveBonus(){
  return hasActiveBonus()?cachedActiveBonus:null;
}

function realBalanceNum(){
  const s=pointsState();
  return s?Math.max(0,Math.round(Number(s.balance)||0)):0;
}

function bonusBalanceNum(){
  const b=getActiveBonus();
  return b?Math.max(0,Math.round(Number(b.bonus_balance_clp)||0)):0;
}

function totalCombinedBalanceNum(){
  return realBalanceNum()+bonusBalanceNum();
}

function isWelcomeBonusEligible(){
  if(!currentUser||hasActiveBonus())return false;
  const createdMs=Date.parse(currentUser.created_at||'');
  if(!Number.isFinite(createdMs))return true;
  const oneYearMs=365*24*60*60*1000;
  return (Date.now()-createdMs)<=oneYearMs;
}

function calcWelcomeBonusForDeposit(amount){
  const clean=Math.max(0,Math.floor(Number(amount)||0));
  if(clean<WELCOME_BONUS_MIN_DEPOSIT)return 0;
  return Math.min(clean,WELCOME_BONUS_MAX_CLP);
}

function toggleWelcomeBonusSelection(){
  if(!currentUser){auth(false);return;}
  if(hasActiveBonus()){
    toast('Bono activo','Ya tienes un bono activo en curso.');
    return;
  }
  if(!isWelcomeBonusEligible()){
    toast('Bono no disponible','Este bono de bienvenida no está disponible para tu cuenta.');
    return;
  }
  welcomeBonusArmed=!welcomeBonusArmed;
  if(welcomeBonusArmed&&cleanWalletAmount(walletAmount)<WELCOME_BONUS_MIN_DEPOSIT){
    walletAmount=WELCOME_BONUS_MIN_DEPOSIT;
  }
  walletMessage='';
  restrictedWallet('deposit');
}

function armWelcomeBonusAndDeposit(){
  if(!currentUser){auth(false);return;}
  if(hasActiveBonus()){
    toast('Bono activo','Ya tienes un bono activo en curso.');
    return;
  }
  if(!isWelcomeBonusEligible()){
    restrictedWallet('deposit');
    return;
  }
  welcomeBonusArmed=true;
  if(cleanWalletAmount(walletAmount)<WELCOME_BONUS_MIN_DEPOSIT){
    walletAmount=WELCOME_BONUS_MIN_DEPOSIT;
  }
  walletMessage='';
  restrictedWallet('deposit');
}

async function redeemPromoCode(rawCode){
  const code=String(rawCode||'').trim().toUpperCase();
  if(!code){
    return {ok:false,message:'Ingresa un código promocional.'};
  }
  if(!currentUser){
    auth(false);
    return {ok:false,message:'Inicia sesión para canjear tu código.'};
  }
  if(hasActiveBonus()){
    return {ok:false,message:'Solo puedes tener un bono activo a la vez.'};
  }
  const {data,error}=await client.rpc('atl_redeem_promo_code',{p_code:code});
  if(error){
    return {ok:false,message:error.message||'No se pudo canjear el código.'};
  }
  welcomeBonusArmed=false;
  await refreshActiveBonus();
  if(hasActiveBonus())betWalletSource='bonus';
  if(typeof refreshPoints==='function')await refreshPoints();
  refreshSlips();
  return {
    ok:true,
    message:`Código canjeado: +${nf(data?.bonus_clp||0)} CLP en saldo de bono.`
  };
}

async function cancelActiveBonusConfirmed(){
  if(cancellingBonus)return;
  if(!currentUser){auth(false);return;}
  cancellingBonus=true;
  openBonusInfoModal();
  try{
    const {error}=await client.rpc('atl_cancel_active_bonus');
    if(error)throw error;
    cachedActiveBonus=null;
    betWalletSource='real';
    confirmCancelBonus=false;
    await refreshActiveBonus();
    if(typeof refreshPoints==='function')await refreshPoints();
    refreshSlips();
    toast('Bono cancelado','El bono activo fue cancelado y se eliminaron sus tickets de bono.');
    accountView('bonuses');
  }catch(err){
    confirmCancelBonus=false;
    toast('No se pudo cancelar',err?.message||'Inténtalo nuevamente.');
    openBonusInfoModal();
  }finally{
    cancellingBonus=false;
  }
}

function openBonusInfoModal(){
  const b=getActiveBonus();
  if(!b){
    confirmCancelBonus=false;
    accountView('bonuses');
    return;
  }
  const bonusBalance=Number(b.bonus_balance_clp||0);
  const target=Number(b.rollover_target_clp||0);
  const done=Number(b.rollover_completed_clp||0);
  const remaining=Math.max(target-done,0);
  const minSimple=Number(b.min_simple_odd||BONUS_MIN_SIMPLE_ODD).toFixed(2);
  const minCombo=Number(b.min_combo_leg_odd||BONUS_MIN_COMBO_LEG_ODD).toFixed(2);

  general(`
    <button class="backAccount" data-account="bonuses">‹ Mis bonos</button>
    <div class="bonus-info-modal">
      <h2>Detalle de bono</h2>
      <p class="muted">Al completar el rollover, el saldo de bono pasa a tu saldo disponible (tope máximo 50.000 CLP).</p>
      <div class="profileFields" style="margin:14px 0">
        <div><small>Saldo de bono</small><b>${nf(bonusBalance)} CLP</b></div>
        <div><small>Rollover completado</small><b>${nf(done)} / ${nf(target)} CLP</b></div>
        <div><small>Rollover restante</small><b>${nf(remaining)} CLP</b></div>
        <div><small>Cuota mínima simple</small><b>${minSimple}</b></div>
        <div><small>Cuota mínima combinada</small><b>${minCombo}</b></div>
      </div>
      ${confirmCancelBonus ? `
        <div style="border:1px solid #f87171;border-radius:10px;padding:12px;margin-bottom:12px;background:rgba(127,29,29,.25);display:grid;gap:10px">
          <div>
            <b>¿Seguro que quieres cancelar este bono?</b>
            <p class="muted" style="margin:4px 0 0">Se cancelará y eliminará el saldo de bono restante (${nf(bonusBalance)} CLP) y sus tickets asociados.</p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button type="button" class="primary" data-confirm-cancel-bonus ${cancellingBonus?'disabled':''}>${cancellingBonus?'Cancelando…':'Sí, cancelar bono'}</button>
            <button type="button" data-abort-cancel-bonus ${cancellingBonus?'disabled':''}>No, mantener</button>
          </div>
        </div>
      ` : ''}
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        ${!confirmCancelBonus ? `<button type="button" data-ask-cancel-bonus>Cancelar bono</button>` : ''}
        <button type="button" class="primary" data-account="bonuses">Volver a mis bonos</button>
      </div>
    </div>
  `);
}

function renderProfileBonusesSection(message='',kind=''){
  // Presentación solamente: un bono activo puede tener saldo cero.
  const active=cachedActiveBonus?.status==='active'?cachedActiveBonus:null;
  const balance=Math.max(0,Number(active?.bonus_balance_clp)||0);
  const done=Math.max(0,Number(active?.rollover_completed_clp)||0);
  const target=Math.max(0,Number(active?.rollover_target_clp)||0);
  const pct=target>0?Math.min(100,Math.floor(done/target*100)):0;
  const reached=target>0&&done>=target;
  const panel='border:1px solid #304a60;border-radius:16px;background:#172a3c;padding:clamp(14px,3vw,24px);min-width:0;display:grid;gap:16px';
  const cell='min-width:0;padding:12px;border:1px solid #304a60;border-radius:10px;background:#122335;display:grid;gap:6px';
  const icon=`<svg viewBox="0 0 24 24" width="25" height="25" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13m-9-9h18v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zm4.5-4a2.5 2.5 0 1 1 0-5c1.5 0 3 2 4.5 5-1.5-3-3-5-4.5-5a2.5 2.5 0 1 1 0 5"/></svg>`;
  return `<section class="profile-bonuses" data-bonus-panel style="width:100%;max-width:760px;display:grid;gap:14px;margin-top:18px">
    ${message?`<div role="status" style="padding:12px 15px;border-radius:10px;border:1px solid ${kind==='success'?'#34766a':'#43596e'};background:#122738;color:${kind==='success'?'#a4e9d4':'#e4edf5'}">${escapeHTML(message)}</div>`:''}
    <div style="${panel}">
      <div style="display:flex;gap:12px;align-items:center;justify-content:space-between;flex-wrap:wrap">
        <div style="display:flex;gap:12px;align-items:center"><span style="display:grid;place-items:center;width:44px;height:44px;border:1px solid #38576a;border-radius:12px;color:#77c6ce;background:#1b3548">${icon}</span><div><strong style="display:block;font-size:1.05rem">${active?'Resumen del bono':'Saldo promocional'}</strong><small style="color:#a9bdcc">${active?(active.source_type==='promo_code'?'Código promocional':'Bono de depósito'):'Estado de tu cuenta'}</small></div></div>
        <span style="font-size:.8rem;border-radius:999px;border:1px solid #466070;padding:5px 10px;color:#cbdde7">${active?'Activo':'Sin bono activo'}</span>
      </div>
      <div style="border-top:1px solid #304a60;padding-top:14px"><small style="display:block;color:#a9bdcc">Saldo de bono</small><strong style="display:block;font-size:clamp(1.65rem,5vw,2.3rem);line-height:1.2;margin-top:5px;color:#eaf2fc;font-variant-numeric:tabular-nums">${active?nf(balance):'—'} <span style="font-size:.85rem;color:#a9bdcc">CLP</span></strong></div>
      ${active?`<div style="display:grid;gap:9px"><div style="display:flex;align-items:center;justify-content:space-between;gap:8px"><strong>Progreso del rollover</strong><strong style="font-variant-numeric:tabular-nums">${pct}%</strong></div><div role="progressbar" aria-label="Progreso del rollover" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" style="height:10px;border-radius:999px;background:#0d1b2b;overflow:hidden"><div style="width:${pct}%;height:100%;background:#67c5c8;border-radius:999px"></div></div><small style="color:#a9bdcc">${nf(done)} / ${nf(target)} CLP</small></div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,145px),1fr));gap:9px"><div style="${cell}"><small>Rollover restante</small><b>${nf(Math.max(0,target-done))} CLP</b></div><div style="${cell}"><small>Cuota mín. simple</small><b>${Number(active.min_simple_odd??1.5).toFixed(2)}</b></div><div style="${cell}"><small>Cuota mín. combinada</small><b>${Number(active.min_combo_leg_odd??1.3).toFixed(2)}</b></div></div>
      ${reached?'<p style="margin:0;padding:12px;border:1px solid #665d46;border-radius:9px;background:#272b30;color:#f0d7a4">Objetivo de rollover alcanzado. Consulta el estado de la liquidación del bono antes de considerar el saldo disponible.</p>':''}
      <button type="button" data-open-bonus-info style="justify-self:start">Ver detalle del bono ›</button>`:'<p class="muted" style="margin:0">No se muestra ningún bono activo. Si acabas de canjear un código, vuelve a consultar el estado de tu cuenta.</p>'}
    </div>
    ${!active?`<div style="${panel}"><div><strong>Canjear código promocional</strong><p class="muted" style="margin:6px 0 0">Ingresa un código que ya tengas para consultar su canje.</p></div><div style="display:flex;gap:10px;flex-wrap:wrap;align-items:end"><label style="display:grid;gap:6px;flex:1 1 220px;min-width:0"><small>Código promocional</small><input id="atlPromoCodeInput" type="text" maxlength="32" autocomplete="off" spellcheck="false" placeholder="Ingresa tu código" style="width:100%;min-width:0;text-transform:uppercase;min-height:44px;box-sizing:border-box"></label><button type="button" class="primary" data-redeem-promo style="min-height:44px;white-space:nowrap">Canjear</button></div><p id="atlPromoMessage" role="status" aria-live="polite" style="margin:0;color:#c6d6e3;overflow-wrap:anywhere"></p></div>`:''}
  </section>`;
}

function redrawBonusPanel(message='',kind=''){
  const panel=$('generalBody')?.querySelector('[data-bonus-panel]');
  if(panel&&$('generalModal')?.open)panel.outerHTML=renderProfileBonusesSection(message,kind);
}

function renderWalletSourceSelectorHTML(){
  if(!currentUser)return '';
  const realVal=realBalanceNum();
  const bonusVal=bonusBalanceNum();
  const canUseBonus=hasActiveBonus();

  const currentLabel=betWalletSource==='bonus'&&canUseBonus
    ?`${nf(bonusVal)} CLP (bono)`
    :`${nf(realVal)} CLP`;

  const isReal=betWalletSource!=='bonus'||!canUseBonus;
  const isBonus=betWalletSource==='bonus'&&canUseBonus;

  const rowStyle=(selected,disabled=false)=>`width:100%;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 12px;border-radius:9px;border:1px solid ${selected?'#42d7cd':'var(--line,#2a4255)'};background:${selected?'rgba(66,215,205,.12)':'rgba(12,24,36,.85)'};color:inherit;cursor:${disabled?'not-allowed':'pointer'};opacity:${disabled?'0.55':'1'};text-align:left`;
  const radioHtml=(selected)=>`<span aria-hidden="true" style="width:18px;height:18px;border-radius:999px;border:2px solid ${selected?'#42d7cd':'#7b93a8'};display:inline-flex;align-items:center;justify-content:center;flex:0 0 auto">${selected?'<span style="width:9px;height:9px;border-radius:999px;background:#42d7cd"></span>':''}</span>`;

  return `
    <div class="nw-wallet-choice" style="margin:10px 0;display:grid;gap:6px">
      <button type="button" data-toggle-wallet-menu aria-expanded="${walletMenuOpen}" style="width:100%;display:flex;justify-content:space-between;align-items:center;gap:10px;padding:11px 13px;border-radius:10px;border:1px solid #38556c;background:#0d1929;color:#eaf2fc;cursor:pointer;text-align:left">
        <span><small style="display:block;opacity:.7;font-size:11px">Seleccionar billetera / saldo</small><b>${escapeHTML(currentLabel)}</b></span>
        <span aria-hidden="true" style="opacity:.8">${walletMenuOpen?'▴':'▾'}</span>
      </button>
      <div ${walletMenuOpen?'':'hidden'} role="radiogroup" aria-label="Elegir saldo" style="display:grid;gap:6px;padding:8px;border-radius:10px;border:1px solid #2c465a;background:#0c1824">
        <button type="button" data-bet-wallet="real" role="radio" aria-checked="${isReal}" style="${rowStyle(isReal,false)}">
          <span><b>${nf(realVal)} CLP</b></span>
          ${radioHtml(isReal)}
        </button>
        <button type="button" data-bet-wallet="bonus" role="radio" aria-checked="${isBonus}" ${canUseBonus?'':'disabled'} style="${rowStyle(isBonus,!canUseBonus)}">
          <span><b>${nf(bonusVal)} CLP</b> <small style="opacity:.8">(bono)</small></span>
          ${radioHtml(isBonus)}
        </button>
      </div>
    </div>
  `;
}

function extraChoices(m){
  const options=extraMarketOptions(m);
  if(!options.length)return '';

  const bttsRows=options.filter(x=>x.group==='btts');
  const goalRows=options
    .filter(x=>x.group!=='btts'&&/^goals_/.test(String(x.group||'')))
    .sort((a,b)=>{
      const lineA=Number(String(a.group||'').replace(/^goals_/,''));
      const lineB=Number(String(b.group||'').replace(/^goals_/,''));
      if(lineA!==lineB)return lineA-lineB;
      const isOverA=String(a.key||'').startsWith('over_')?0:1;
      const isOverB=String(b.key||'').startsWith('over_')?0:1;
      return isOverA-isOverB;
    });
  const otherRows=options.filter(x=>x.group!=='btts'&&!/^goals_/.test(String(x.group||'')));

  const renderBtn=x=>`<button data-choice="${m.id}:${x.key}" class="${selections.get(m.id)===x.key?'active':''}" aria-pressed="${selections.get(m.id)===x.key}" style="width:100%;min-width:0;display:flex;justify-content:space-between;align-items:center;gap:12px;white-space:nowrap"><span>${escapeHTML(x.title)}</span><b>${roundOdd(x.factor).toFixed(2)}</b></button>`;
  const twoColStyle='display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px';

  const sections=[];
  if(bttsRows.length){
    sections.push({
      key:'btts',
      title:'Ambos anotan',
      html:`<div class="forecast-options" style="${twoColStyle}">${bttsRows.map(renderBtn).join('')}</div>`,
      open:true
    });
  }
  if(goalRows.length){
    sections.push({
      key:'total_goals',
      title:'Total de goles',
      html:`<div class="forecast-options" style="${twoColStyle}">${goalRows.map(renderBtn).join('')}</div>`,
      open:true
    });
  }
  for(const g of [...new Set(otherRows.map(x=>x.group))]){
    const rows=otherRows.filter(x=>x.group===g);
    sections.push({
      key:g,
      title:rows[0].groupName||'Pronósticos',
      html:`<div class="forecast-options" style="${twoColStyle}">${rows.map(renderBtn).join('')}</div>`,
      open:false
    });
  }

  return `<section class="extra-markets forecast-extra"><h3>Otros pronósticos</h3>${sections.map(sec=>`<details class="market-section" ${sec.open?'open':''}><summary>${escapeHTML(sec.title)}</summary>${sec.html}</details>`).join('')}<small>Un pronóstico por encuentro · Mínimo ${nf(MIN_STAKE_CLP)} CLP · Máx. ${MAX_COMBO_SELECTIONS} en combinada.</small></section>`;
}
let miniCollapsed=false;
function updateMatchDock(){const dock=$('matchDock');if(!dock)return;const total=totals();const n=selections.size;dock.hidden=!n&&!currentUser;const rows=[...selections].slice(0,2).map(([id,i])=>{const m=matches.find(x=>x.id===id);return m?`<div class="match-dock-row"><span>${escapeHTML(pickName(m,i))}</span><b>${oddFor(id,i).toFixed(2)}</b></div>`:''}).join('');dock.innerHTML=`${n?`<div class="match-dock-summary"><div><strong>${n}</strong> <small>${n===1?'selección':'selecciones'}</small></div>${(slipMode==='combo'||n===1)?`<div><small>Factor</small> <strong>${total.factor.toFixed(2)}</strong></div>`:''}</div><div class="match-dock-rows">${rows}${n>2?`<small>+ ${n-2} más</small>`:''}</div>`:''}<div class="match-dock-actions">${n?'<button class="primary" data-open-slip>Abrir mi talón</button>':''}${currentUser?'<button data-account="tickets">Mis tickets</button>':''}</div>`;}
function updateMini(){const t=totals(), combo=slipMode==='combo'&&selections.size>1; $('miniSlip').hidden=!selections.size;$('floatCount').textContent=selections.size;$('miniFactor').textContent=combo?t.factor.toFixed(2):selections.size===1?t.factor.toFixed(2):'—';$('miniFactorLabel').textContent=combo?'Factor total':'Factor';$('mobileFactor').textContent=combo||selections.size===1?t.factor.toFixed(2):'Simples';$('mobileFactor').hidden=!selections.size;$('mobileSlip').classList.toggle('selected-slip',selections.size>0);$('miniRows').innerHTML=[...selections].slice(0,3).map(([id,i])=>{const m=matches.find(x=>x.id===id);if(!m)return '';return `<div class="mini-row"><button class="mini-match" data-match="${id}"><b>${escapeHTML(pickName(m,i))}</b><small>${escapeHTML(cleanTeamName(m.home))} – ${escapeHTML(cleanTeamName(m.away))} · ${escapeHTML(typeof i==='string'?pickMarket(m,i):pickSide(i))}</small></button><strong>${oddFor(id,i).toFixed(2)}</strong><button class="mini-remove" data-remove="${id}" aria-label="Quitar ${escapeHTML(pickName(m,i))}">×</button></div>`}).join('')+(selections.size>3?`<small class="mini-more">+ ${selections.size-3} más</small>`:'');$('miniSlip').classList.toggle('collapsed',miniCollapsed);$('miniToggle').textContent=miniCollapsed?'+':'−';$('miniToggle').setAttribute('aria-expanded',String(!miniCollapsed));$('miniToggle').setAttribute('aria-label',miniCollapsed?'Expandir resumen':'Contraer resumen');if(!selections.size)miniCollapsed=false;}

function saveDraft(){if(!storageReady)return;try{localStorage.setItem(storageKey(),JSON.stringify({selections:feedLoaded?[...selections]:pendingDraft,fav:[...fav],slipMode,amounts,comboAmount,keepSelection}));}catch{}}
function loadDraft(){migrateLocalQA();pendingDraft=[];selections.clear();fav.clear();amounts={};comboAmount=1000;slipMode='simple';keepSelection=false;try{const x=JSON.parse(localStorage.getItem(storageKey())||'{}');pendingDraft=Array.isArray(x.selections)?x.selections.filter(a=>Array.isArray(a)&&/^(AF-\d+|SS-[a-z0-9]+|MAN-[0-9a-f-]+)$/i.test(a[0])&&validForecastKey(a[1])).slice(0,MAX_COMBO_SELECTIONS):[];for(const id of x.fav||[])if(typeof id==='string'&&/^(AF-|MAN-|SS-)/.test(id))fav.add(id);amounts=x.amounts||{};keepSelection=x.keepSelection===true;comboAmount=cleanAmount(x.comboAmount??1000);slipMode=pendingDraft.length>1&&x.slipMode==='combo'?'combo':'simple';if(feedLoaded)restoreDraft();}catch{}storageReady=true;}
const cleanAmount=v=>Math.min(MAX_STAKE_CLP,Math.max(0,Math.floor(Number(v)||0)));
function restoreDraft(){for(const [id,i] of pendingDraft){if(selections.size>=MAX_COMBO_SELECTIONS)break;if(oddFor(id,i)>1)selections.set(id,i);}pendingDraft=[];if(selections.size<2)slipMode='simple';}
function pruneSelections(){for(const [id,i] of selections){const m=matches.find(x=>x.id===id);if(!m||!preMatchOpen(m)||!isValidChoiceKey(m,i)||!oddFor(id,i)){selections.delete(id);delete amounts[id];}}if(selections.size<2)slipMode='simple';}
function totals(){
  const entries=[...selections];
  const rawFactor=entries.reduce((a,[id,i])=>a*oddFor(id,i),1);
  const factor=entries.length?roundOdd(rawFactor):0;
  if(!entries.length)return {factor:0,used:0,result:0};
  if(slipMode==='combo'){
    const used=cleanAmount(comboAmount);
    return {factor,used,result:Math.round(used*factor)};
  }
  let used=0,result=0;
  for(const [id,i] of entries){
    const stake=cleanAmount(amounts[id]??1000);
    const odd=oddFor(id,i);
    used+=stake;
    result+=Math.round(stake*odd);
  }
  return {factor,used,result};
}
const cloudPoints=makeCloudPoints(client);
let pointsError='';
let pendingPointRecord=null;
function pointsState(){return cloudPoints.state(currentUser?.id);}
function pointsText(){const s=pointsState();return s?formatPoints(Math.round(s.balance))+' CLP':'— CLP'}
function headerWalletText(){
  if(!currentUser)return '— CLP';
  const s=pointsState();
  if(!s)return '— CLP';
  return formatPoints(totalCombinedBalanceNum())+' CLP';
}
function manualCapNotice(m){if(!m||m.source!=='manual'||!m.maxStakePerUserClp)return '';return `<small class="muted">Límite por cuenta en este encuentro: ${formatPoints(m.maxStakePerUserClp)} CLP</small>`;}
function belowMinStake(){
  if(!selections.size)return false;
  if(slipMode==='combo')return cleanAmount(comboAmount)<MIN_STAKE_CLP;
  return [...selections.keys()].some(id=>cleanAmount(amounts[id]??1000)<MIN_STAKE_CLP);
}
function slip(){
  const t=totals(), preview=comparisonOnly(), lowStake=belowMinStake();
  const bonusWarnings=betWalletSource==='bonus'&&typeof slipBonusWarnings==='function'?slipBonusWarnings():[];
  const hasBonusBlock=bonusWarnings.length>0;

  return `<p class="muted">Saldo total en cuenta · Mínimo ${nf(MIN_STAKE_CLP)} CLP</p>${currentUser?`<p class="muted">Total: <b data-points-balance>${headerWalletText()}</b></p>`:''}${renderWalletSourceSelectorHTML()}<div class="slipmodes"><button data-mode="simple" class="${slipMode==='simple'?'active':''}">Simple</button><button data-mode="combo" ${selections.size<2?'disabled':''} class="${slipMode==='combo'?'active':''}">Combinada (máx. ${MAX_COMBO_SELECTIONS})</button></div>${[...selections].map(([id,i])=>{const m=matches.find(x=>x.id===id);const stake=cleanAmount(amounts[id]??1000);const odd=oddFor(id,i);return `<div class="slipitem"><button class="sliplink" data-match="${id}"><b>${escapeHTML(pickName(m,i))}</b><span class="slip-teams">${predictionTeam(cleanTeamName(m.home),m.homeLogo)}${predictionTeam(cleanTeamName(m.away),m.awayLogo)}</span></button><small>${escapeHTML(pickDescription(m,i))} <strong class="slip-odd">${odd.toFixed(2)}</strong></small>${manualCapNotice(m)}<button data-remove="${id}" aria-label="Quitar selección">×</button>${slipMode==='simple'?`<label class="stakefield">Monto utilizado (mín. ${nf(MIN_STAKE_CLP)} CLP)<input type="number" min="${MIN_STAKE_CLP}" max="${MAX_STAKE_CLP}" step="100" data-amount="${id}" value="${stake}"></label><small data-individual="${id}">Retorno posible: ${formatPoints(Math.round(stake*odd))} CLP</small>${selections.size>1?`<button class="applyall" data-apply="${id}">Aplicar a todos</button>`:''}`:''}</div>`}).join('')||'<p>No hay selecciones.</p>'}${selections.size?`<div class="slipbottom">${slipMode==='combo'?`<label class="stakefield">Monto utilizado (mín. ${nf(MIN_STAKE_CLP)} CLP)<input type="number" min="${MIN_STAKE_CLP}" max="${MAX_STAKE_CLP}" step="100" data-amount="combo" value="${cleanAmount(comboAmount)}"></label><div>Factor combinado <b data-total="factor">${t.factor.toFixed(2)}</b></div>`:''}<div>Monto utilizado <b data-total="used">${formatPoints(t.used)} CLP</b></div><div>Retorno posible <b data-total="result">${formatPoints(t.result)} CLP</b></div>${preview?'<p class="muted">Una selección dejó de estar disponible. Actualiza el talón.</p><button class="primary" disabled>Guardar ticket no disponible</button>':hasBonusBlock?`<div class="nw-notice" style="display:block;margin:8px 0;text-align:left"><div style="margin-bottom:4px"><b>Cuota mínima requerida por bono:</b></div>${bonusWarnings.map(w=>`<div style="margin-top:3px">• ${escapeHTML(w)}</div>`).join('')}</div><button class="primary" disabled>Cuota mínima no cumplida</button>`:lowStake?`<p class="muted">El monto mínimo por apuesta es de ${nf(MIN_STAKE_CLP)} CLP.</p><button class="primary" disabled>Mínimo ${nf(MIN_STAKE_CLP)} CLP</button>`:'<button class="primary" data-save-comparison>Guardar ticket</button>'}<button data-clear-slip>Eliminar todo</button><label class="keep-choice"><input type="checkbox" data-keep ${keepSelection?'checked':''}> Mantener selecciones</label></div>`:''}`;
}
function updateNumbers(source){const t=totals();document.querySelectorAll('[data-total]').forEach(e=>{const k=e.dataset.total;e.textContent=k==='factor'?t.factor.toFixed(2):formatPoints(t[k])+' CLP'});document.querySelectorAll('[data-individual]').forEach(e=>{const id=e.dataset.individual;const stake=cleanAmount(amounts[id]??1000);e.textContent='Retorno posible: '+formatPoints(Math.round(stake*oddFor(id,selections.get(id))))+' CLP'});document.querySelectorAll('[data-amount]').forEach(e=>{if(e!==source)e.value=e.dataset.amount==='combo'?cleanAmount(comboAmount):cleanAmount(amounts[e.dataset.amount]??1000)});updateMini();saveDraft()}
function updateSlip(){ if(feedLoaded)pruneSelections(); updateMini(); $('sideSlip').innerHTML=slip();$('slipCount').textContent=selections.size;$('mobileSlip').hidden=!selections.size;document.body.classList.toggle('has-slip',selections.size>0); $('walletBtn').hidden=!currentUser; $('ticketShortcut').hidden=!currentUser; document.querySelectorAll('[data-quick-deposit]').forEach(x=>x.hidden=!currentUser); document.body.classList.toggle('signed-in',!!currentUser); if(currentUser)$('walletBtn').querySelector('b').textContent=headerWalletText();updateMatchDock();saveDraft();}
function updateOpenMatchSelections(){if(!$('matchModal').open)return;const body=$('matchBody');for(const b of body.querySelectorAll('[data-choice]')){const [id,raw]=b.dataset.choice.split(':');const key=/^[012]$/.test(raw)?Number(raw):raw;const active=selections.get(id)===key;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));}const right=body.querySelector('.detailright');if(right)right.innerHTML='<h3>Mi talón</h3>'+slip();updateMatchDock();}
function refreshSlips(){updateSlip();if($('generalModal').open&&$('generalBody').querySelector('.slipmodes'))general('<h2>Mi talón</h2>'+slip());updateOpenMatchSelections()}

function deduplicateMatches(list){
  return uniqueCatalog(list,m=>m.informationalOnly?0:(catalogQuoteAvailable(m)||matchQuotes(m)?.some(v=>v>1))?3:2);
}

const PROMO_SLIDES = [
  {
    id: 'welcome',
    badge: 'BONO DE BIENVENIDA',
    title: '100% extra hasta 20.000 CLP',
    desc: 'Depósito mínimo 5.000 CLP · Rollover 6x.',
    image: 'assets/images/banners/promo-welcome.jpg',
    ctaLabel: () => hasActiveBonus() ? 'Ver mi bono activo' : 'Activar bono',
    action: () => {
      if (!currentUser) { auth(false); return; }
      if (hasActiveBonus()) { accountView('bonuses'); return; }
      if (typeof armWelcomeBonusAndDeposit === 'function') armWelcomeBonusAndDeposit();
      else restrictedWallet('deposit');
    }
  },
  {
    id: 'promo-code',
    badge: 'CÓDIGOS PROMOCIONALES',
    title: 'Canjea tu código y revisa tu rollover',
    desc: 'Ingresa tu código promocional en Mis bonos y sigue tu progreso en tiempo real.',
    image: 'assets/images/banners/promo-codes.jpg',
    ctaLabel: () => 'Ir a Mis bonos',
    action: () => {
      if (!currentUser) { auth(false); return; }
      accountView('bonuses');
    }
  }
];
let promoIndex = 0;

function renderPromoCarousel() {
  const slideBox = $('promoSlide');
  const dotsBox = $('promoDots');
  if (!slideBox || !dotsBox) return;

  const item = PROMO_SLIDES[promoIndex % PROMO_SLIDES.length];

  const imgSrc = item.id === 'welcome' ? 'assets/images/banners/promo-welcome.jpg' : (item.image ? encodeURI(String(item.image).trim()) : '');

  slideBox.innerHTML = `
    <div data-promo-card="true" style="display:grid;gap:10px;">
      <div style="position:relative;overflow:hidden;border:1px solid rgba(119,246,231,0.25);border-radius:12px;padding:18px 24px;min-height:216px;display:flex;align-items:center;background:#050d15;">
        ${imgSrc ? `<img src="${escapeHTML(imgSrc)}" alt="" aria-hidden="true" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:right center;opacity:0.92;pointer-events:none;z-index:0;" onerror="this.style.display='none'">` : ''}
        <div style="position:absolute;inset:0;pointer-events:none;z-index:1;background:linear-gradient(90deg, #050d15 0%, rgba(5,13,21,0.98) 32%, rgba(5,13,21,0.85) 45%, rgba(5,13,21,0.15) 75%, transparent 100%);"></div>
        <div style="position:relative;z-index:2;display:grid;gap:8px;max-width:540px;">
          <span style="justify-self:start;padding:3px 10px;border-radius:999px;background:rgba(66,215,205,0.18);border:1px solid rgba(119,246,231,0.35);color:#77f6e7;font-weight:700;font-size:11px;letter-spacing:0.06em;">${escapeHTML(item.badge)}</span>
          <h3 style="margin:2px 0 0;font-size:clamp(1.2rem,2.2vw,1.55rem);line-height:1.2;color:#eaf2fc;font-weight:800;text-shadow:0 2px 4px rgba(0,0,0,0.5);">${escapeHTML(item.title)}</h3>
          <p style="margin:0;font-size:0.92rem;line-height:1.45;color:#d6e7ef;text-shadow:0 1px 3px rgba(0,0,0,0.4);">${escapeHTML(item.desc)}</p>
        </div>
      </div>
      <div style="display:flex;justify-content:flex-end;z-index:2;position:relative;margin-top:-10px;padding-right:4px;">
        <button type="button" class="primary" data-promo-cta style="white-space:nowrap;box-shadow:0 4px 12px rgba(66,215,205,0.15);">${escapeHTML(item.ctaLabel())}</button>
      </div>
    </div>
  `;

  dotsBox.innerHTML = PROMO_SLIDES.map((s, idx) => `
    <button
      type="button"
      data-promo-dot="${idx}"
      aria-label="Ir a promoción ${idx + 1}"
      aria-current="${idx === promoIndex ? 'true' : 'false'}"
      style="width:${idx === promoIndex ? '18px' : '8px'};height:8px;padding:0;border:0;border-radius:999px;cursor:pointer;transition:all 0.2s ease;background:${idx === promoIndex ? '#42d7cd' : 'rgba(158,175,195,0.35)'};"
    ></button>
  `).join('');
}
function applyPunto1ViewState() {
  if ($('searchBtn')) $('searchBtn').hidden = !currentUser;
  if ($('favBtn')) $('favBtn').hidden = !currentUser;
  if ($('sideFav')) $('sideFav').hidden = !currentUser;
  if ($('catalogControls')) $('catalogControls').hidden = true;
  if ($('referenceDisclosure')) $('referenceDisclosure').hidden = true;
  renderPromoCarousel();
}

function render(){
  updateSlip();
  let [v,,k]=base.split('/');
  renderFilters(v);
  const inView=m=>(v==='resultados'?['finished','cancelled','abandoned','postponed','suspended'].includes(viewStatus(m)):v==='en-vivo'?viewStatus(m)==='live':v==='deportes'?['scheduled','unknown'].includes(viewStatus(m)):['scheduled','live','unknown'].includes(viewStatus(m)));
  const now=Date.now();
  const timeOk=m=>v==='resultados'?(now-m.date>=0&&now-m.date<=Math.min(hours||336,336)*3600000):!hours||v==='en-vivo'||(m.date-now>0&&m.date-now<=hours*3600000);
  const allAvailable=matches.filter(m=>allowedCompetition(m)&&catalogVisible849(m,{historical:v==='resultados'})&&inView(m)&&timeOk(m)&&(v==='resultados'||m.status==='live'||inFourDays(m.date)));
  const calendarMode=v==='deportes'?true:fullCatalog;
  const available=deduplicateMatches(visibleCatalog(allAvailable,v,calendarMode));
  if($('catalogControls'))$('catalogControls').hidden=v!=='deportes';
  $('catalogAll')?.setAttribute('aria-pressed',String(calendarMode));
  $('catalogQuotes')?.setAttribute('aria-pressed',String(!calendarMode));
  renderLeagueMenu(available,k);
  let rows=available.filter(m=>(!competitionFilter||competitionGroupId(m)===competitionFilter)&&(!k||m.league===k)&&(`${cleanTeamName(m.home)} ${cleanTeamName(m.away)} ${m.home} ${m.away} ${cleanLeagueName(m.competition,m.league)} ${m.competition||name(m.league)}`.toLowerCase().includes(query)));
  const activeCompLabel=cleanLeagueName(available.find(m=>m.league===k&&competitionGroupId(m)===competitionFilter)?.competition,k);
  if($('heading'))$('heading').textContent=k?(competitionFilter?activeCompLabel:cleanLeagueName(name(k),k)):({inicio:'Partidos destacados',deportes:'Calendario de próximos partidos','en-vivo':'En vivo',resultados:'Resultados'}[v]||'Partidos');
  if($('referenceDisclosure'))$('referenceDisclosure').hidden=!rows.some(m=>catalogQuoteAvailable(m));
  if($('matches'))$('matches').innerHTML=rows.length?`<div class="section-tools"><button data-all-sections="${collapseAllDefault?'expand':'collapse'}">${collapseAllDefault?'Expandir todas':'Contraer todas'}</button></div>`+[['favorites','Tus favoritos',null],...groupCompetitions(rows.filter(m=>!fav.has(m.id)),leagues).flatMap(g=>g.items.map(x=>[g.key,cleanLeagueName(g.title===x.title?g.title:g.title+' · '+x.title,g.key),x.id]))].map(([key,n,comp])=>{let group=rows.filter(m=>key==='favorites'?fav.has(m.id):m.league===key&&competitionGroupId(m)===comp&&!fav.has(m.id));const sec=sectionKey(key,comp),closed=key!=='favorites'&&(collapseAllDefault?!collapsedSections.has(sec):collapsedSections.has(sec));return group.length?`<section class="group"><h3><button class="section-toggle" data-section="${sec}" aria-expanded="${!closed}" ${key==='favorites'?'disabled':''}>${key==='favorites'?'★':`<img src="${img(key)}" alt="">`}<span>${escapeHTML(n)}</span><small>${group.length}</small>${key==='favorites'?'':`<span aria-hidden="true">${closed?'+':'−'}</span>`}</button></h3><div class="section-body" ${closed?'hidden':''}>${group.map(m=>`<article class="match"><button class="matchlink" data-match="${m.id}"><span class="date">${fmt(m.date)}</span><span class="teams">${key==='favorites'?`<small class="favleague">${escapeHTML(cleanLeagueName(m.competition,m.league))}</small>`:''}<b>${m.homeLogo?`<img class="team-logo" src="${escapeHTML(m.homeLogo)}" alt="">`:""}<span class="team-text">${escapeHTML(cleanTeamName(m.home))}</span></b><b>${m.awayLogo?`<img class="team-logo" src="${escapeHTML(m.awayLogo)}" alt="">`:""}<span class="team-text">${escapeHTML(cleanTeamName(m.away))}</span></b></span><span class="state ${viewStatus(m)}">${m.secondaryFinal?"Final informado":m.status==="scheduled"?"":label[viewStatus(m)]}<strong>${m.status==="scheduled"&&!m.secondaryFinal?"":viewScore(m)}</strong></span><span class="arrow">›</span></button>${m.status!=="finished"?choiceButtons(m):""}<button class="star" data-fav="${m.id}" aria-label="Favorito" aria-pressed="${fav.has(m.id)}">${fav.has(m.id)?'★':'☆'}</button></article>`).join('')}</div></section>`:''}).join(''):`<div class="empty"><h3>No hay encuentros ${hours?(v==='resultados'?'en el período seleccionado':'en el período próximo seleccionado'):'en esta sección'}</h3><p>Prueba otro filtro o competición.</p><button data-hours="0">Mostrar todos</button></div>`;
  document.querySelectorAll('[data-hours]').forEach(b=>b.classList.toggle('active',+b.dataset.hours===hours));
  document.querySelectorAll('[data-route]').forEach(b=>b.classList.toggle('active',b.dataset.route===base));
  applyPunto1ViewState();
}

function sync(){let [route,id]=path().split('?matchId=');if(base!==route){resetSearch();if(base.split('/')[0]!==route.split('/')[0])hours=route.split('/')[0]==='resultados'?24:0;competitionFilter=''}base=route;if(route.split('/')[2])expandedGroups.add(route.split('/')[2]);try{competitionFilter=route.split('/')[3]?decodeURIComponent(route.split('/')[3]):''}catch{competitionFilter=''};render();if(id){let m=matches.find(x=>x.id===id);if(m)detail(m)}else if($('matchModal').open)$('matchModal').close()}
function relatedMatches(m){const c=x=>String(x.competitionId||x.competition);const history=['finished','cancelled','abandoned','postponed','suspended'];return uniqueCatalog(matches.filter(x=>x.id===m.id||(allowedCompetition(x)&&catalogVisible849(x,{historical:history.includes(m.status)})&&x.league===m.league&&(history.includes(m.status)?history.includes(x.status):!history.includes(x.status)&&(+x.date>=Date.now()||x.status==='live')))),x=>x.id===m.id?10:x.informationalOnly?0:(catalogQuoteAvailable(x)||matchQuotes(x)?.some(v=>v>1))?3:2).sort((a,b)=>(c(a)===c(m)?0:1)-(c(b)===c(m)?0:1)||+a.date-+b.date);}
function relatedHTML(m){const groups=new Map();for(const x of relatedMatches(m)){const k=cleanLeagueName(x.competition,x.league);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(x);}return [...groups].map(([k,items])=>`<div class="related-group"><h4>${escapeHTML(k)}</h4><div class="related-group-items">${items.map(x=>`<button data-match="${x.id}" class="${x.id===m.id?'active':''}">${escapeHTML(cleanTeamName(x.home))}<br>${escapeHTML(cleanTeamName(x.away))}<small>${fmt(x.date)}</small></button>`).join('')}</div></div>`).join('');}
function detail(m){$('matchBody').innerHTML=`<div class="matchcols"><section class="related"><h3>${escapeHTML(cleanLeagueName(name(m.league),m.league))}</h3>${relatedHTML(m)}</section><section class="detail"><div class="detailhero"><button class="detail-favorite" data-fav="${m.id}" aria-label="${fav.has(m.id)?'Quitar favorito':'Guardar favorito'}" aria-pressed="${fav.has(m.id)}">${fav.has(m.id)?'★':'☆'}</button><span><img src="${img(m.league)}" alt=""> ${escapeHTML(cleanLeagueName(m.competition,m.league))} · ${fmt(m.date)}</span><div class="match-clock">${escapeHTML(m.secondaryFinal?'Final informado':viewStatus(m)==='unknown'?'Por confirmar':m.statusCode==='HT'?'Entretiempo':label[viewStatus(m)])}${m.elapsed!=null&&viewStatus(m)==='live'?' · '+escapeHTML(m.elapsed)+'′':''}</div><div class="score"><b>${m.homeLogo?`<img class="hero-team-logo" src="${escapeHTML(m.homeLogo)}" alt="">`:''}${escapeHTML(cleanTeamName(m.home))}</b><strong>${viewScore(m)}</strong><b>${m.awayLogo?`<img class="hero-team-logo" src="${escapeHTML(m.awayLogo)}" alt="">`:''}${escapeHTML(cleanTeamName(m.away))}</b></div><div class="score-footer"><div class="score-freshness"><span class="score-source-dot" aria-hidden="true"></span><span>${m.status==='live'&&(!m.updated||Date.now()-Date.parse(m.updated)>15*60000)?'En espera de actualización':matchSourceLabel(m)}<small>${m.updated&&Number.isFinite(Date.parse(m.updated))?(m.source==='sportscore'||m.secondaryLive?'Consultado ':'Actualizado ')+escapeHTML(new Date(m.updated).toLocaleString('es-CL',{timeZone:'America/Santiago',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}))+' · Chile':'Hora no disponible'}</small></span></div><button class="share-match" data-share-match="${m.id}" aria-label="Compartir encuentro"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M12 16V3m-5 5 5-5 5 5M5 13v7h14v-7"/></svg><span>Compartir</span></button></div></div><div class="relatedcards">${relatedHTML(m)}</div>${preMatchOpen(m)?choiceButtons(m,true)+'<p class="reference-disclosure">Saldo expresado en CLP.</p>':'<div class="market-closed-note">Mercados prepartido cerrados</div>'}<section class="sport-card" aria-label="Información deportiva"><div id="tabContent" class="empty sport-compact" aria-live="polite">${detailContent(m)}</div><div class="sport-nav"><button data-sport-step="-1" aria-label="Vista anterior"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 6-6 6 6 6"/></svg></button><div class="detailtabs">${['Resumen','Estadísticas','Alineaciones','Eventos'].map((t,i)=>`<button data-tab="${t}" aria-pressed="${i===0}" class="${i===0?'active':''}">${t==='Resumen'?'Cancha':t}</button>`).join('')}</div><button data-sport-step="1" aria-label="Vista siguiente"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg></button></div></section>${preMatchOpen(m)?extraChoices(m):''}</section><section class="related detailright"><h3>Mi talón</h3>${slip()}</section></div>`;if(!$('matchModal').open)$('matchModal').showModal();updateMatchDock();void updateSecondaryDetail(m)}
async function updateSecondaryDetail(m){if(!m.ssSlug)return;try{if(!await enrichSports(m))return;if(!$('matchModal').open||path().split('?matchId=')[1]!==m.id)return;const tab=$('matchBody').querySelector('[data-tab].active')?.dataset.tab||'Resumen';const node=$('tabContent');if(node)node.innerHTML=detailContent(m,tab);const hero=$('matchBody').querySelector('.detailhero');if(hero&&m.secondaryFinal){hero.querySelector('.score>strong').textContent=m.secondaryFinal.score;hero.querySelector('.match-clock').textContent='Final informado · SportScore';}else if(hero&&m.secondaryLive){hero.querySelector('.score>strong').textContent=m.score;hero.querySelector('.match-clock').textContent=label[m.status]+(m.elapsed!=null?' · '+m.elapsed+'′':'');const fresh=hero.querySelector('.score-freshness>span:last-child');if(fresh){fresh.replaceChildren(document.createTextNode('Datos de SportScore'));const small=document.createElement('small');small.textContent='Consultado '+new Date(m.updated).toLocaleString('es-CL',{timeZone:'America/Santiago',hour:'2-digit',minute:'2-digit'})+' · Chile';fresh.append(small);}}}catch{}}
function general(body){clearCaptcha();$('generalModal').classList.remove('accountdrawer','accountwide');$('generalBody').classList.remove('prediction-confirm-body');$('generalBody').innerHTML=body;if(!$('generalModal').open)$('generalModal').showModal()}
// --- [FIN BLOQUE 3: TALÓN, BORRADORES, MÍNIMO 500 CLP, TOPE 15, BONO Y GUARDADO] ---


// --- [BLOQUE 4: AUTENTICACIÓN, PERFIL Y SESIÓN] ---
let currentUser=null, profile=null, verification=null;
let accountInitialized=false;
const escapeHTML=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const countryNames={PE:'Perú',CL:'Chile',AR:'Argentina',BR:'Brasil',CO:'Colombia',UY:'Uruguay',OTHER:'Otro'};
const countryOptions=(value='')=>'<option value="" disabled '+(!value?'selected':'')+'>Selecciona tu país</option>'+Object.entries(countryNames).map(([k,v])=>`<option value="${k}" ${k===value?'selected':''}>${v}</option>`).join('');
const personalFields=(data={},editing=false)=>`${editing&&data.residence_country?`<details class="country-edit"><summary><span><small>País de residencia</small><b>${escapeHTML(countryNames[data.residence_country]||'Otro')}</b></span><span class="country-change">Cambiar</span></summary><label>País de residencia<select name="country" required>${countryOptions(data.residence_country)}</select></label></details>`:`<label>País de residencia<select name="country" required>${countryOptions(data.residence_country||'')}</select></label>`}<div class="consent-fields"><label><input type="checkbox" name="adult" required ${data.adult_declared===true?'checked':''}><span>Declaro que tengo al menos 18 años y que utilizo mi propia cuenta.</span></label><label><input type="checkbox" name="terms" required ${data.beta_notice_version==='2026-11-26'?'checked':''}><span>He leído las <a href="condiciones.html" target="_blank" rel="noopener">condiciones del servicio y aviso de privacidad</a>.</span></label><label><input type="checkbox" name="communications" ${data.communications_opt_in===true?'checked':''}><span>Deseo recibir novedades del servicio (opcional).</span></label></div>`;
const declaredPreferences=fields=>({residence_country:fields.get('country'),adult_declared:fields.has('adult'),beta_notice_version:fields.has('terms')?'2026-11-26':null,communications_opt_in:fields.has('communications')});
function editProfile(){if(!currentUser)return;general(`<button data-account="profile" class="backAccount">‹ Mi perfil</button><h2>Editar perfil</h2><p>Actualiza tu nombre y preferencias personales. Estas declaraciones no constituyen una verificación de identidad.</p><form id="profileEdit" class="profile-edit"><label>Nombre visible<input name="display_name" maxlength="60" required value="${escapeHTML(visibleName())}"></label>${personalFields(currentUser.user_metadata||{},true)}<button class="primary" type="submit">Guardar cambios</button><p id="profileMessage" role="status"></p></form>`);const f=$('profileEdit');f.onsubmit=async e=>{e.preventDefault();const fields=new FormData(f),n=String(fields.get('display_name')||'').trim();if(!n){$('profileMessage').dataset.kind='error';$('profileMessage').textContent='Ingresa tu nombre visible.';return}const b=f.querySelector('[type=submit]');b.disabled=true;try{const {data,error}=await client.auth.updateUser({data:{...declaredPreferences(fields),display_name:n,full_name:n}});if(error)throw error;if(data.user)currentUser=data.user;accountView('profile');toast('Perfil actualizado','Tus cambios se guardaron correctamente.')}catch(err){$('profileMessage').dataset.kind='error';$('profileMessage').textContent=err.message||'No se pudo guardar.'}finally{b.disabled=false}}}
function auth(reg){
 general(`<div class="authgrid"><div class="authart"><img src="assets/images/branding/logo.svg" alt=""><h2>Nuestra tierra.<br>Nuestro fútbol.</h2></div><div class="authpanel"><div class="authtabs"><button data-auth="login" class="${!reg?'active':''}">Iniciar sesión</button><button data-auth="registro" class="${reg?'active':''}">Registro</button></div><h2>${reg?'Crea tu cuenta':'Bienvenido'}</h2><p>${reg?'Elige cómo crear tu cuenta.':'Accede a tu cuenta personal.'}</p><button data-google class="google-auth"><span class="google-mark" aria-hidden="true">G</span>${reg?'Registrarse con Google':'Iniciar sesión con Google'}</button><form id="authForm">${reg?'<label>Nombre visible<input name="display_name" autocomplete="nickname" maxlength="60" required></label>':''}<label>Correo<input name="email" type="email" required autocomplete="email"></label><label>Contraseña${passwordField(reg)}</label>${reg?'<label>Repite la contraseña<span class="passwordwrap"><input name="confirm" type="password" minlength="10" autocomplete="new-password" required><button type="button" data-eye aria-label="Mostrar contraseña"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/><path class="eye-slash" d="M3 3l18 18"/></svg></button></span></label><small>Al menos 10 caracteres. Puedes usar una frase larga.</small>':''}${reg?personalFields():''}${captchaMarkup()}<button class="primary auth-submit" type="submit" disabled>${reg?'Crear cuenta':'Ingresar'}</button></form>${!reg?'<button class="auth-link" data-recover>¿Olvidaste tu contraseña?</button>':''}<p id="authMessage" role="status" aria-live="polite"></p></div></div>`);
 setupCaptchaForm(async(form,token)=>{const fields=new FormData(form),credentials={email:fields.get('email'),password:fields.get('password')};if(reg&&credentials.password!==fields.get('confirm'))throw new Error('Las contraseñas no coinciden.');if(reg&&!String(fields.get('display_name')||'').trim())throw new Error('Ingresa un nombre visible.');const {data,error}=reg?await client.auth.signUp({...credentials,options:{data:{...declaredPreferences(fields),display_name:String(fields.get('display_name')).trim(),full_name:String(fields.get('display_name')).trim()},emailRedirectTo:redirectURL(),captchaToken:token}}):await client.auth.signInWithPassword({...credentials,options:{captchaToken:token}});if(error)throw error;form.reset();if(data.session){$('generalModal').close()}else if($('authMessage')){$('authMessage').dataset.kind='success';$('authMessage').textContent='¡Revisa tu correo! Te enviamos un enlace para confirmar tu dirección. Si no lo encuentras, revisa Spam.';}});
}
function passwordField(reg){return `<span class="passwordwrap"><input name="password" required ${reg?'minlength="10"':''} type="password" autocomplete="${reg?'new-password':'current-password'}"><button type="button" data-eye aria-label="Mostrar contraseña"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/><path class="eye-slash" d="M3 3l18 18"/></svg></button></span>`}
function captchaMarkup(){return '<div class="captcha-area"><div data-captcha-host></div><small data-captcha-status role="status">Preparando verificación de seguridad…</small></div>'}
function setupCaptchaForm(run){
  const form=$('authForm'),btn=form.querySelector('[type=submit]');
  let token=null,busy=false;
  const status=form.querySelector('[data-captcha-status]');
  mountCaptcha(form.querySelector('[data-captcha-host]'),(value,message)=>{
    token=value;
    if(status)status.textContent=message;
    btn.disabled=busy||!token;
  });
  form.onsubmit=async e=>{
    e.preventDefault();
    if(busy||!token)return;
    busy=true;
    btn.disabled=true;
    try{await run(form,token)}
    catch(err){
      if(form.isConnected&&$('authMessage')){$('authMessage').dataset.kind='error';$('authMessage').textContent=err.message==='Invalid login credentials'?'Correo o contraseña incorrectos. Si ingresaste con Google, utiliza ese botón.':err.message;}
    }finally{
      busy=false;
      if(form.isConnected){token=null;btn.disabled=true;resetCaptcha();}
    }
  };
}
function recoverPassword(prefill=''){general(`<div class="authpanel"><button ${currentUser?'data-account="settings"':'data-auth="login"'} class="auth-link">${currentUser?'‹ Volver a configuración':'‹ Volver a ingresar'}</button><h2>Recuperar contraseña</h2><p>Ingresa el correo asociado a tu cuenta.</p><form id="authForm"><label>Correo<input type="email" name="email" autocomplete="email" value="${escapeHTML(prefill)}" required></label>${captchaMarkup()}<button type="submit" class="primary auth-submit" disabled>Enviar enlace de recuperación</button></form><p id="authMessage" role="status" aria-live="polite"></p></div>`);setupCaptchaForm(async(form,token)=>{const {error}=await client.auth.resetPasswordForEmail(form.elements.email.value,{redirectTo:new URL("recuperar.html",location.href).href,captchaToken:token});if(error)throw error;$('authMessage').dataset.kind='success';$('authMessage').textContent='Si existe una cuenta con ese correo, recibirás un enlace de recuperación. Revisa también tu carpeta de spam.';});}
function newPassword(){general(`<div class="authpanel"><h2>Crea una nueva contraseña</h2><p>Usa al menos 10 caracteres.</p><form id="authForm"><label>Nueva contraseña${passwordField(true)}</label><label>Repite la contraseña<input name="confirm" type="password" minlength="10" autocomplete="new-password" required></label><button class="primary auth-submit" type="submit">Guardar contraseña</button></form><p id="authMessage" role="status" aria-live="polite"></p></div>`);const form=$('authForm');form.onsubmit=async e=>{e.preventDefault();const pass=form.elements.password.value;if(pass!==form.elements.confirm.value){$('authMessage').dataset.kind='error';$('authMessage').textContent='Las contraseñas no coinciden.';return}const btn=form.querySelector('[type=submit]');btn.disabled=true;try{const {error}=await client.auth.updateUser({password:pass});if(error)throw error;form.reset();const {error:signOutError}=await client.auth.signOut();if(signOutError){$('authMessage').textContent='Contraseña actualizada. Cierra sesión manualmente.';return}general('<h2>Contraseña actualizada</h2><p>Ya puedes ingresar con tu nueva contraseña.</p><button class="primary" data-auth="login">Ingresar</button>');}catch(err){$('authMessage').textContent=err.message;}finally{btn.disabled=false}};}
const redirectURL=()=>location.origin+location.pathname;
const getTickets=()=>currentUser?savedPredictions():[];
const realName=()=>[currentUser?.user_metadata?.display_name,currentUser?.user_metadata?.full_name,profile?.display_name].map(v=>String(v||'').trim()).find(v=>v&&v.toLowerCase()!=='usuario');
const visibleName=()=>realName()||(currentUser?'Hincha-'+currentUser.id.slice(-6).toUpperCase():'Invitado');
const shirt='<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M8 3 3 6l-2 5 5 2 1-3v11h10V10l1 3 5-2-2-5-5-3a4 4 0 0 1-8 0Z"/></svg>';
function toast(title,body,action=false){document.querySelector('.atl-toast')?.remove();const box=document.createElement('div');box.className='atl-toast';box.setAttribute('role','status');box.innerHTML=`<button class="toast-close" aria-label="Cerrar aviso">×</button><strong>${escapeHTML(title)}</strong><p>${escapeHTML(body)}</p>${action?'<button class="toast-action" data-edit-profile>Completar perfil</button>':''}`;if(title==='Perfil actualizado')box.classList.add('toast-success');(document.querySelector('#generalModal[open]')||document.body).append(box);box.querySelector('.toast-close').onclick=()=>box.remove();if(action)box.querySelector('.toast-action').addEventListener('click',()=>box.remove());setTimeout(()=>box.remove(),10000)};

let authGeneration=0;
let balanceChannel=null;
function subscribeBalanceUpdates(userId){
  if(balanceChannel){client.removeChannel(balanceChannel);balanceChannel=null;}
  if(!userId)return;
  balanceChannel=client.channel(`mp-balance-${userId}`)
    .on('postgres_changes',{event:'*',schema:'public',table:'mp_deposits',filter:`user_id=eq.${userId}`},async()=>{
      if(typeof refreshPoints==='function')await refreshPoints();
      if(typeof refreshActiveBonus==='function')await refreshActiveBonus();
    })
    .subscribe();
}

async function updateAccount(session){
  const generation=++authGeneration;
  const id=session?.user?.id??null;
  const changed=!accountInitialized||id!==(currentUser?.id??null);
  if(changed){saveDraft();profile=null;verification=null;ticketFilter='all';ticketPage=0;userWithdrawals=[];cachedActiveBonus=null;}
  currentUser=session?.user??null;
  cloudPoints.switchOwner(id);
  if(changed){pointsError='';pendingPointRecord=null;}
  demoUser=!!currentUser;
  accountInitialized=true;
  if(changed){
    loadDraft();
    const remote=currentUser?.user_metadata?.atl_demo_favorites;
    if(Array.isArray(remote)){fav.clear();for(const fid of remote)if(typeof fid==='string'&&/^(AF-|MAN-|SS-)/.test(fid))fav.add(fid);}
  }
  document.querySelectorAll('header [data-auth]').forEach(b=>b.hidden=demoUser);
  $('profileBtn').hidden=!demoUser;
  $('profileBtn').querySelector('.avatar').innerHTML=shirt;
  render();
  if(!currentUser){subscribeBalanceUpdates(null);return;}
  subscribeBalanceUpdates(id);
  await Promise.all([
    typeof refreshPoints==='function'?refreshPoints():Promise.resolve(),
    typeof refreshActiveBonus==='function'?refreshActiveBonus():Promise.resolve()
  ]);
  if(typeof checkMercadoPagoReturn==='function')void checkMercadoPagoReturn();
  const [p,v]=await Promise.all([
    client.from('profiles').select('display_name,country').eq('id',id).maybeSingle(),
    client.from('verification_status').select('identity_status,age_verified').eq('user_id',id).maybeSingle()
  ]);
  if(generation!==authGeneration)return;
  profile=p.data;
  verification=v.data;
  if(p.error||v.error)console.warn('No se pudo cargar el perfil',p.error||v.error);
  $('profileBtn').querySelector('.avatar').innerHTML=shirt;
  if(!realName()||!currentUser.user_metadata?.adult_declared||!currentUser.user_metadata?.beta_notice_version){
    const key='atl.profile.hint.'+id;
    try{if(!sessionStorage.getItem(key)){sessionStorage.setItem(key,'1');toast('Completa tu perfil','Personaliza tu cuenta y revisa tus preferencias.',true)}}catch{}
  }
}

let favoriteQueue=Promise.resolve();
function syncFavorites(){if(!currentUser)return;const uid=currentUser.id,ids=[...fav];favoriteQueue=favoriteQueue.catch(()=>{}).then(async()=>{if(currentUser?.id!==uid)return;const {error}=await client.auth.updateUser({data:{atl_demo_favorites:ids}});if(error&&currentUser?.id===uid)toast('Favoritos guardados en este navegador','No se pudo sincronizar con tu cuenta. Inténtalo nuevamente.');}).catch(()=>{if(currentUser?.id===uid)toast('Sin conexión','Tus favoritos siguen guardados en este navegador.')});}
async function googleLogin(){try{const {error}=await client.auth.signInWithOAuth({provider:'google',options:{redirectTo:redirectURL()}});if(error)throw error;}catch(e){if($('authMessage')){$('authMessage').dataset.kind='error';$('authMessage').textContent=e.message;}}}
function ticketCard(t,expanded=false){const items=Array.isArray(t.items)?t.items:[],type=t.mode==='combo'?'Combinada':t.mode==='simple'?(items.length>1?'Simples':'Simple'):items.length>1?'Múltiple':'Simple';return `<article class="ticket8 compact-ticket"><div class="ticketHead"><div><b>ATLANTIS <em>BET</em></b><small>Ticket #${t.id}</small></div><div class="ticket-meta"><b>${type}</b><span class="ticketStatus ${t.status==='Pendiente'?'pending':''}">${escapeHTML(t.status)}</span></div></div><div class="ticketBody"><small>${escapeHTML(t.date)}</small>${items.length?`<details ${expanded?'open':''}><summary>${items.length===1?escapeHTML(cleanTeamName(items[0].home))+' — '+escapeHTML(cleanTeamName(items[0].away)):items.length+' selecciones'}<span>${items.length>1?'Ver detalle':'Detalle'}</span></summary>${items.map(m=>`<div class="ticketselection"><div><small>${escapeHTML(cleanLeagueName(m.league))}</small><h3>${escapeHTML(cleanTeamName(m.home))}<br>${escapeHTML(cleanTeamName(m.away))}</h3><span>${escapeHTML(m.selected?m.selected+' · '+m.pick:m.pick)} · ${t.status==='Pendiente'?'Resultado pendiente':'Resultado no disponible'}</span></div><b>${Number(m.odds).toFixed(2)}</b></div>`).join('')}</details>`:`<h3>${escapeHTML(cleanTeamName(t.home))} — ${escapeHTML(cleanTeamName(t.away))}</h3><p>${escapeHTML(t.pick)}</p>`}</div><div class="ticketFoot"><div><small>Monto utilizado</small><b>${nf(t.used||0)} CLP</b></div><div><small>Ganancia posible</small><b>${nf(t.result||0)} CLP</b></div></div></article>`}
function ticketList(){const list=getTickets().filter(t=>ticketFilter==='all'||t.status===ticketFilter),pages=Math.max(1,Math.ceil(list.length/4));ticketPage=Math.min(ticketPage,pages-1);return `<h2>Mis tickets</h2><p class="muted">Historial de pronósticos · CLP</p><div class="accountFilters">${[['all','Todos'],['Pendiente','Pendientes'],['Resuelto','Resueltos']].map(([k,n])=>`<button data-ticket-filter="${k}" class="${ticketFilter===k?'active':''}">${n}</button>`).join('')}</div><div class="ticketGrid">${list.slice(ticketPage*4,ticketPage*4+4).map(t=>ticketCard(t)).join('')||'<p>No hay tickets en esta sección.</p>'}</div><div class="ticket-pages"><button data-ticket-page="prev" ${ticketPage===0?'disabled':''}>Anterior</button><small>${ticketPage+1} / ${pages}</small><button data-ticket-page="next" ${ticketPage+1>=pages?'disabled':''}>Ver más</button></div>`}
function verificationView(){const confirmed=!!currentUser?.email_confirmed_at,identity=verification?.identity_status==='approved',age=verification?.age_verified===true;return `<h2>Verificación de cuenta</h2><p>Consulta el estado de tu cuenta y los pasos pendientes.</p><div class="verify-steps">${[[1,'Cuenta creada',true,'Tu cuenta está registrada.'],[2,'Confirmación de correo',confirmed,confirmed?'Tu correo ha sido confirmado.':'Revisa tu bandeja de entrada y confirma tu correo.'],[3,'Identidad y mayoría de edad',identity&&age,'La revisión documental no está disponible actualmente. No envíes documentos de identidad.']].map(([n,title,ok,desc])=>`<section><span class="step-num">${n}</span><div><h3>${title}</h3><p>${desc}</p></div><small class="${ok?'positive':''}">${ok?'Completo':'Pendiente'}</small></section>`).join('')}</div><p class="muted">No envíes documentos personales por el centro de ayuda.</p><a class="primary identity-link" href="verificar.html">Consultar disponibilidad de verificación</a>`}

function isBonusTicket(r){
  if(!r)return false;
  return Boolean(
    r.walletSource==='bonus'||
    r.wallet_source==='bonus'||
    r.fundingSource==='bonus'||
    r.funding_source==='bonus'||
    r.bonusId||
    r.bonus_id||
    r.calculation?.walletSource==='bonus'||
    r.calculation?.wallet_source==='bonus'
  );
}

function cashoutInfo(r){
  if(!r||typeof r!=='object')return {isCashedOut:false,amountClp:0};
  const srcs=[r,r.record,r.calculation,r.meta,r.cashout]
    .filter(x=>x&&typeof x==='object');
  const norm=v=>String(v??'').trim().toLowerCase();
  const cashStates=new Set(['cashed_out','cashout','cash_out','cashedout','cash out']);
  const isCashState=v=>cashStates.has(norm(v));
  const finalStates=new Set(['won','lost','void']);
  const authoritative=[r.status,r.outcome,r.record?.status,r.record?.outcome]
    .map(norm).find(v=>finalStates.has(v)||isCashState(v));

  // Cierre normal no equivale a cash out.
  if(finalStates.has(authoritative))return {isCashedOut:false,amountClp:0};

  const hasFlag=srcs.some(s=>
    [s.status,s.outcome,s.state,s.settled_by,s.settledBy].some(isCashState)||
    [s.cashedOut,s.cashed_out,s.isCashedOut,s.is_cashed_out].some(v=>v===true)
  );

  // Buscar exclusivamente un movimiento de cash out del mismo ticket.
  const tid=norm(r.id||r.ticketId||r.ticket_id);
  const movements=typeof pointsState==='function'?pointsState()?.movements:null;
  let movementAmount=null;
  for(const mv of Array.isArray(movements)?movements:[]){
    if(!mv||typeof mv!=='object')continue;
    const label=[mv.movement_type,mv.label,mv.type,mv.kind,mv.description]
      .map(norm).join(' ');
    if(!/cash[ _-]?out/.test(label))continue;
    if(['pending','rejected','cancelled','canceled'].includes(norm(mv.status)))continue;
    const ref=norm(mv.ticket||mv.ticketId||mv.ticket_id||mv.recordId||mv.record_id||mv.reference);
    if(!tid||ref!==tid)continue;
    const raw=mv.amount_clp??mv.amount??mv.value;
    if(raw===null||raw===undefined||raw==='')continue;
    const n=Number(raw);
    if(Number.isFinite(n)&&n>=0){movementAmount=Math.round(n);break;}
  }

  if(!hasFlag&&movementAmount===null)return {isCashedOut:false,amountClp:0};
  if(movementAmount!==null)return {isCashedOut:true,amountClp:movementAmount};

  // Solo usar los importes una vez confirmado el tipo de cierre.
  const cashKeys=['cashout_clp','cashoutClp','cashout_amount','cashoutAmount',
    'cashout_value','cashoutValue','returned_clp','returnedClp'];
  const readAmount=(sources,keys)=>{
    for(const s of sources){
      for(const k of keys){
        const raw=s?.[k];
        if(raw===null||raw===undefined||raw==='')continue;
        const n=Number(raw);
        if(Number.isFinite(n)&&n>=0)return Math.round(n);
      }
    }
    return null;
  };
  const amountClp=readAmount(srcs,cashKeys)
    ??readAmount([r.cashout].filter(Boolean),['amount_clp','amountClp','amount'])
    ??readAmount([r,r.record].filter(Boolean),['payout_clp','payoutClp','settled_amount','settledAmount'])
    ??0;
  return {isCashedOut:true,amountClp};
}

function savedPredictions(){if(!currentUser)return [];const cloud=pointsState()?.records||[];return cloud.map(r=>({...r,isBonus:isBonusTicket(r)}));}

function validateManualCaps(items){
  const existingRecords=savedPredictions();
  for(const item of items){
    const m=matches.find(x=>x.id===item.fixtureId);
    if(!m||m.source!=='manual'||!m.maxStakePerUserClp)continue;
    let alreadyStaked=0;
    for(const rec of existingRecords){
      const status=String(rec.status||'').toLowerCase();
      if(status==='lost'||status==='cancelled'||status==='rejected')continue;
      const recItems=Array.isArray(rec.items)?rec.items:[];
      for(const rItem of recItems){
        if(rItem.fixtureId===m.id){
          const st=Number(rItem.points??rec.calculation?.used??0);
          if(Number.isFinite(st)&&st>0)alreadyStaked+=st;
        }
      }
    }
    const currentStake=Number(item.points||0);
    if(alreadyStaked+currentStake>m.maxStakePerUserClp){
      throw Error(`Superaste el límite por cuenta (${formatPoints(m.maxStakePerUserClp)} CLP) en ${cleanTeamName(m.home)} — ${cleanTeamName(m.away)}. Ya llevas ${formatPoints(alreadyStaked)} CLP.`);
    }
  }
}

async function savePredictions(){
  pruneSelections();
  if(comparisonOnly())throw Error('Una selección no tiene una cuota vigente en el servidor.');
  const choices=[...selections.values()];
  const has1x2=choices.some(v=>typeof v==='number');
  if(has1x2&&choices.some(v=>typeof v!=='number'))throw Error('Confirma las selecciones 1X2 por separado de otros mercados.');
  if(has1x2&&slipMode==='simple'&&choices.length!==1)throw Error('Confirma un encuentro por ticket simple o utiliza combinada.');
  const bonusWarnings=typeof slipBonusWarnings==='function'?slipBonusWarnings():[];
  if(bonusWarnings.length)throw Error(bonusWarnings[0]);
  const user=currentUser?.id;
  if(!user)return;
  if(slipMode==='combo'&&selections.size>MAX_COMBO_SELECTIONS){
    throw Error(`La combinada permite hasta ${MAX_COMBO_SELECTIONS} selecciones.`);
  }
  const items=[...selections].map(([id,i])=>{
    const m=matches.find(x=>x.id===id);
    const pts=slipMode==='combo'?cleanAmount(comboAmount):cleanAmount(amounts[id]??1000);
    const odd=oddFor(id,i);
    return m&&{
      fixtureId:m.id,
      home:m.home,
      away:m.away,
      homeLogo:safeLogo(m.homeLogo),
      awayLogo:safeLogo(m.awayLogo),
      competition:m.competition,
      pick:pickName(m,i),
      market:pickMarket(m,i),
      forecastKey:i,
      date:m.date.toISOString(),
      factor:odd,
      points:pts
    };
  }).filter(Boolean);
  if(!items.length)return;
  if(items.some(x=>x.points<MIN_STAKE_CLP)){
    throw Error(`El monto mínimo por apuesta es de ${nf(MIN_STAKE_CLP)} CLP.`);
  }
  validateManualCaps(items);
  const rawTotals=totals();
  const roundedTotals={
    factor:roundOdd(rawTotals.factor),
    used:Math.round(rawTotals.used),
    result:Math.round(rawTotals.result)
  };
  const useBonusSource=typeof betWalletSource!=='undefined'&&betWalletSource==='bonus'&&typeof hasActiveBonus==='function'&&hasActiveBonus();
  const activeBonusObj=useBonusSource&&typeof getActiveBonus==='function'?getActiveBonus():null;
  if(useBonusSource&&roundedTotals.used>bonusBalanceNum()){
    throw Error(`El monto (${formatPoints(roundedTotals.used)} CLP) supera tu saldo de bono disponible (${formatPoints(bonusBalanceNum())} CLP).`);
  }
  const calculation=calculationSnapshot(roundedTotals,slipMode);
  if(!calculation)throw Error('Cálculo inválido');
  calculation.used=Math.round(calculation.used);
  calculation.result=Math.round(calculation.result);
  calculation.walletSource=useBonusSource?'bonus':'real';
  if(!pointsState())throw Error(pointsError||'Cargando saldo de Supabase.');
  const signature=JSON.stringify({user,items,calculation});
  if(pendingPointRecord&&pendingPointRecord.signature!==signature)throw Error('Hay un envío sin confirmar. Revisa Mis tickets o vuelve a cargar antes de cambiar las selecciones.');
  const record=pendingPointRecord?.record||{
    id:crypto.randomUUID(),
    created:new Date().toISOString(),
    items,
    calculation,
    walletSource:useBonusSource?'bonus':'real',
    bonusId:activeBonusObj?.id||null
  };
  pendingPointRecord={signature,record};
  let result;
  try{result=await cloudPoints.register(user,record);}
  catch(e){if(currentUser?.id===user){await refreshPoints();const existing=pointsState()?.records.find(r=>r.id===record.id);if(existing)result=existing;else if(!pointsError)pendingPointRecord=null;}if(!result)throw e;}
  if(currentUser?.id!==user)throw Error('Sesión cambiada.');
  pendingPointRecord=null;
  if(refreshingPoints?.id===user)await refreshingPoints.promise;
  await refreshPoints();
  await refreshActiveBonus();
  const finalRec=result&&typeof result==='object'?{...result,isBonus:useBonusSource||isBonusTicket(result)}:{...record,isBonus:useBonusSource};
  return finalRec;
}

let refreshingPoints=null;
async function refreshPoints(){const id=currentUser?.id;if(!id)return;if(refreshingPoints?.id===id)return refreshingPoints.promise;const task=(async()=>{const before=JSON.stringify(pointsState());try{await cloudPoints.refresh(id);if(currentUser?.id!==id)return;pointsError='';refreshPointDisplays();if(before!==JSON.stringify(pointsState())&&$('generalModal').open&&$('generalBody').querySelector('.ticketGrid')){const top=$('generalModal').scrollTop;const open=[...$('generalBody').querySelectorAll('.prediction-ticket details')].map(x=>x.open);accountView('tickets');$('generalBody').querySelectorAll('.prediction-ticket details').forEach((x,i)=>x.open=!!open[i]);$('generalModal').scrollTop=top;}}catch(e){if(currentUser?.id===id){pointsError=e.message;refreshPointDisplays();console.warn('Saldo Supabase:',e.message);}}})();const entry={id,promise:task};refreshingPoints=entry;try{await task}finally{if(refreshingPoints===entry)refreshingPoints=null;}}
function refreshPointDisplays(){if(!currentUser)return;const display=typeof headerWalletText==='function'?headerWalletText():pointsText();$('walletBtn').querySelector('b').textContent=display;document.querySelectorAll('[data-points-balance]').forEach(e=>e.textContent=display);}
window.addEventListener('focus',()=>{void refreshPoints();void refreshActiveBonus();});

function predictionTeam(team,logo){const url=safeLogo(logo),clean=cleanTeamName(team);return `<span class="prediction-team">${url?`<img src="${escapeHTML(url)}" alt="" loading="lazy" width="27" height="27">`:'<span class="prediction-team-placeholder" aria-hidden="true">•</span>'}<strong>${escapeHTML(clean)}</strong></span>`;}
function predictionCard(r,expanded=false){
  const outcomeSummary=ticketDisplayOutcome(r,matches);
  const {isCashedOut,amountClp:cashedOutAmount}=cashoutInfo(r);
  const isWon=!isCashedOut&&outcomeSummary.tone==='correct';
  const isLost=!isCashedOut&&outcomeSummary.tone==='incorrect';
  const state=isCashedOut?'Cash out':isWon?'Ganado':isLost?'Perdido':outcomeSummary.label;
  const tone=isCashedOut?'neutral':outcomeSummary.tone;
  const items=Array.isArray(r.items)?r.items:[];
  const isBonus=Boolean(r.isBonus||isBonusTicket(r));
  const date=new Date(r.created);
  const c=r.calculation;
  // Historical values only: never fetch or recalculate odds here.
  const historicalOdd=value=>{
    if(value==null||value==='')return '—';
    const n=Number(value);
    return Number.isFinite(n)&&n>=1?n.toFixed(2):'—';
  };
  const hasTotalOdd=c?.mode==='combo'||items.length===1;
  const totalOdd=hasTotalOdd?historicalOdd(c?.factor):null;
  const hasCalc=c&&Number.isFinite(c.used)&&Number.isFinite(c.result)&&c.used>=0&&c.result>=0;
  const readPaid=v=>v==null||v===''||!Number.isFinite(Number(v))||Number(v)<0?null:Number(v);
  const settlements=Array.isArray(r.settlements)?r.settlements:[];
  const confirmedAmounts=settlements.map(s=>readPaid(s.amount));
  const settledAmount=confirmedAmounts.length&&confirmedAmounts.every(v=>v!==null)?confirmedAmounts.reduce((sum,v)=>sum+v,0):null;
  const recordedPayment=readPaid(r.payout_clp??r.record?.payout_clp)??settledAmount;
  const amountLabel=isCashedOut?'Cobrado por cash out':isWon?'Pago registrado':isLost?'Pago final':outcomeSummary.resolved?'Pago registrado':'Ganancia posible';
  const amountValue=isCashedOut?cashedOutAmount:isLost?0:outcomeSummary.resolved?recordedPayment:c?.result;
  const typeLabel=(c?.mode==='combo'?'Combinada':items.length===1?'Individual':'Selecciones múltiples')+` · ${items.length} ${items.length===1?'sel.':'seles.'}`;
  const first=items[0];
  const firstMatch=first?fixtureFor(first,matches):null;
  const cashout=!outcomeSummary.resolved&&!isCashedOut&&!isWon&&!isLost&&typeof ticketCashoutQuote==='function'?ticketCashoutQuote(r,matches):{available:false,amountClp:0};

  return `<article class="ticket8 compact-ticket prediction-ticket"><div class="ticketHead"><div style="flex:0 0 auto;white-space:nowrap"><b>ATLANTIS <em>BET</em></b><small>Ticket #${escapeHTML(String(r.id||'').slice(0,8).toUpperCase())}</small></div><div class="ticket-meta" style="min-width:0;text-align:right"><b>${escapeHTML(typeLabel)}</b><div class="ticket-status-row" style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;justify-content:flex-end">${isBonus?'<span class="ticketStatus">Saldo de bono</span>':''}<span class="ticketStatus ${tone} prediction-ticket-status">${escapeHTML(state)}</span></div></div></div><div class="ticketBody"><small>${escapeHTML(Number.isFinite(+date)?date.toLocaleString('es-CL',{timeZone:'America/Santiago'}):'Fecha no disponible')}</small>${hasTotalOdd?`<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:9px 10px;margin:0 0 10px;border:1px solid #38546a;border-radius:8px;background:rgba(8,16,26,.18)"><small style="margin:0">${items.length===1?'Cuota original':'Cuota total'}</small><b style="color:inherit;font-variant-numeric:tabular-nums;white-space:nowrap">${totalOdd}</b></div>`:''}<details ${expanded?'open':''}><summary><div class="prediction-preview-wrap">${first?`<div class="prediction-preview">${predictionTeam(first.home,firstMatch?.homeLogo||first.homeLogo)}${predictionTeam(first.away,firstMatch?.awayLogo||first.awayLogo)}</div>`:'Sin encuentros'}${items.length>1?`<small>+ ${items.length-1} encuentro(s)</small>`:''}</div><span class="prediction-open-label">Ver detalle del ticket</span><span class="prediction-close-label">Ocultar detalle</span></summary>${items.map(x=>{const m=fixtureFor(x,matches),outcome=ticketDisplaySelection(x,m,r);return `<div class="ticketselection"><div><div class="prediction-selection-head"><small>${escapeHTML(cleanLeagueName(x.competition))}</small><span class="prediction-state ${outcome.tone}"><span aria-hidden="true">${outcome.icon}</span> ${escapeHTML(outcome.label)}</span></div>${m?`<button type="button" class="ticket-match-link" data-match="${escapeHTML(m.id)}" aria-label="Ver encuentro ${escapeHTML(cleanTeamName(x.home))} contra ${escapeHTML(cleanTeamName(x.away))}">${predictionTeam(x.home,m.homeLogo||x.homeLogo)}${predictionTeam(x.away,m.awayLogo||x.awayLogo)}<small>Ver encuentro ›</small></button>`:predictionTeam(x.home,x.homeLogo)+predictionTeam(x.away,x.awayLogo)}<span>Pronóstico: ${escapeHTML(x.pick)}${x.market&&x.market!=='Resultado del partido'?' · '+escapeHTML(x.market):''}</span><div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;margin-top:7px"><small style="margin:0">Cuota original</small><b style="color:inherit;white-space:nowrap;font-variant-numeric:tabular-nums">${historicalOdd(x.factor??x.odds)}</b></div></div>${m&&['finished','live'].includes(m.status)?`<b style="white-space:nowrap;flex-shrink:0">${escapeHTML(m.score||'—')}</b>`:''}</div>`}).join('')}</details></div><div class="ticketFoot prediction-summary">${hasCalc?`<div><small>Monto utilizado</small><b>${formatPoints(c.used)} CLP</b></div><div><small>${escapeHTML(amountLabel)}</small><b class="prediction-result">${amountValue==null?'—':formatPoints(amountValue)+' CLP'}</b></div>`:'<small class="prediction-legacy">Cálculo no guardado en la versión anterior.</small>'}</div><div class="prediction-actions" style="display:flex;gap:8px;flex-wrap:wrap">${cashout.available?`<button type="button" class="primary" data-cashout-ticket="${escapeHTML(r.id)}">Cashout (${formatPoints(cashout.amountClp)} CLP)</button>`:''}<button type="button" data-share-prediction="${escapeHTML(r.id)}">Compartir ticket</button></div></article>`;
}
function predictionConfirmation(r){general(`<section class="prediction-confirm" role="status"><div class="prediction-check" aria-hidden="true">✓</div><h2>Ticket guardado</h2><p>Tu pronóstico se guardó correctamente.</p></section>${predictionCard(r,false)}<p class="muted prediction-confirm-note">Monto utilizado: ${formatPoints(r.calculation.used)} CLP · saldo: ${pointsText()}.</p><button class="primary prediction-done" data-account="tickets">Ver mis tickets</button>`);$('generalBody').classList.add('prediction-confirm-body');}

function filterTicketRecords(all,flt){
  if(flt==='bonus_balance')return all.filter(r=>Boolean(r.isBonus||isBonusTicket(r)));
  return all.filter(r=>{
    if(flt==='all')return true;
    const o=ticketDisplayOutcome(r,matches);
    const cash=cashoutInfo(r).isCashedOut;
    const resolved=o.resolved||cash;
    if(flt==='Resuelto')return resolved;
    if(flt==='Ganados')return resolved&&!cash&&o.tone==='correct';
    if(flt==='Perdidos')return resolved&&!cash&&o.tone==='incorrect';
    if(flt==='Otros resueltos')return resolved&&(cash||!['correct','incorrect'].includes(o.tone));
    return !resolved&&o.label===flt;
  });
}

function predictionHistory(){
  const all=savedPredictions();
  const list=filterTicketRecords(all,ticketFilter);
  const pages=Math.max(1,Math.ceil(list.length/4));
  ticketPage=Math.min(ticketPage,pages-1);
  const tabs=[
    ['all','Todos'],
    ['Pendiente','Pendientes'],
    ['bonus_balance','Saldo de bono'],
    ['En vivo','En vivo'],
    ['Resuelto','Resueltos']
  ];
  return `<h2>Mis tickets</h2><p class="muted">Tus tickets</p><div class="accountFilters">${tabs.map(([k,n])=>`<button data-ticket-filter="${k}" class="${ticketFilter===k||(k==='Resuelto'&&['Ganados','Perdidos','Otros resueltos'].includes(ticketFilter))?'active':''}">${n} <small>${filterTicketRecords(all,k).length}</small></button>`).join('')}</div>${['Resuelto','Ganados','Perdidos','Otros resueltos'].includes(ticketFilter)?`<div class="accountFilters" aria-label="Filtrar tickets resueltos">${[['Resuelto','Todos los resueltos'],['Ganados','Ganados'],['Perdidos','Perdidos'],['Otros resueltos','Otros']].map(([k,n])=>`<button data-ticket-filter="${k}" class="${ticketFilter===k?'active':''}">${n} <small>${filterTicketRecords(all,k).length}</small></button>`).join('')}</div>`:''}<div class="ticketGrid">${list.slice(ticketPage*4,ticketPage*4+4).map(r=>predictionCard(r,false)).join('')||'<p>No hay tickets en esta sección.</p>'}</div><div class="ticket-pages"><button data-ticket-page="prev" ${ticketPage===0?'disabled':''}>Anterior</button><small>${ticketPage+1} / ${pages}</small><button data-ticket-page="next" ${ticketPage+1>=pages?'disabled':''}>Ver más</button></div>`}
// --- [FIN BLOQUE 4: AUTENTICACIÓN, PERFIL Y SESIÓN] ---


// --- [BLOQUE 5: BILLETERA, BONOS, DEPÓSITOS Y RETIROS] ---
let walletTab='deposit', walletAmount=5000, walletMethod='mp', walletBusy=false, walletMessage='';
const MIN_DEPOSIT=1000, MIN_WITHDRAW=20000, MAX_DEPOSIT=1000000;
const cleanWalletAmount=v=>Math.min(MAX_DEPOSIT,Math.max(0,Math.floor(Number(v)||0)));

const CHILE_BANKS_AND_PREPAID=[
  {group:'Bancos en Chile',items:['BancoEstado','Banco de Chile','Banco Santander','BCI','Scotiabank Chile','Banco Itaú','Banco Falabella','Banco Ripley','Banco Consorcio','Banco Security','Banco BICE','Coopeuch','Banco Internacional','Banco Edwards Citi','HSBC Chile']},
  {group:'Cuentas prepago y billeteras',items:['MACH (Bci)','Tenpo','Mercado Pago','Global66','Prex Chile','Copec Pay','Dale (Coopeuch)','Los Héroes Prepago']}
];

const ACCOUNT_TYPES=[
  'Cuenta Vista / Cuenta RUT',
  'Cuenta Corriente',
  'Cuenta de Ahorro',
  'Cuenta Prepago / Billetera Digital'
];

let withdrawForm={
  holderName:'',
  rut:'',
  bank:'',
  accountType:'',
  accountNumber:''
};
let openDarkMenu=null;
let userWithdrawals=[];
let loadingWithdrawals=false;
let cancellingWithdrawalId=null;

let useSavedAccount=true;
let addingNewAccount=false;

function sanitizeHolderName(val){
  return String(val||'')
    .replace(/[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ\s]/g,'')
    .replace(/\s{2,}/g,' ');
}

function sanitizeDigitsOnly(val){
  return String(val||'').replace(/\D+/g,'');
}

function maskAccountNumber(num){
  const clean=sanitizeDigitsOnly(num);
  if(!clean)return '••••';
  return `•••• ${clean.slice(-4)}`;
}

function getLastWithdrawalAccount(){
  if(!Array.isArray(userWithdrawals)||!userWithdrawals.length)return null;
  const w=userWithdrawals[0];
  if(!w||!w.bank||!w.account_type||!w.account_number)return null;
  return {
    holderName:sanitizeHolderName(w.holder_name||'').trim(),
    rut:sanitizeDigitsOnly(w.rut||''),
    bank:String(w.bank||'').trim(),
    accountType:String(w.account_type||'').trim(),
    accountNumber:sanitizeDigitsOnly(w.account_number||'')
  };
}

function resolveWithdrawalAccount(){
  const lastAcc=getLastWithdrawalAccount();
  if(lastAcc&&useSavedAccount&&!addingNewAccount){
    return {
      holderName:lastAcc.holderName||sanitizeHolderName(withdrawForm.holderName).trim(),
      rut:lastAcc.rut||sanitizeDigitsOnly(withdrawForm.rut),
      bank:lastAcc.bank,
      accountType:lastAcc.accountType,
      accountNumber:lastAcc.accountNumber
    };
  }
  return {
    holderName:sanitizeHolderName(($('nwHolderName')?.value??withdrawForm.holderName)).trim(),
    rut:sanitizeDigitsOnly(($('nwRut')?.value??withdrawForm.rut)),
    bank:withdrawForm.bank.trim(),
    accountType:withdrawForm.accountType.trim(),
    accountNumber:sanitizeDigitsOnly(($('nwAccountNumber')?.value??withdrawForm.accountNumber))
  };
}

function darkDropdownHTML({id,labelText,placeholder,value,items,grouped=false}){
  const display=value||placeholder;
  const isSet=Boolean(value);
  let optionsHtml='';
  if(grouped){
    optionsHtml=items.map(g=>`
      <div style="padding:6px 10px;font-size:11px;letter-spacing:.04em;text-transform:uppercase;opacity:.65;border-top:1px solid rgba(255,255,255,.06)">${escapeHTML(g.group)}</div>
      ${g.items.map(opt=>{
        const active=value===opt;
        return `<button type="button" data-dd-pick="${escapeHTML(id)}" data-dd-val="${escapeHTML(opt)}" style="width:100%;text-align:left;padding:9px 12px;border:0;border-radius:8px;background:${active?'rgba(45,125,154,.32)':'transparent'};color:inherit;cursor:pointer;display:flex;justify-content:space-between;align-items:center"><span>${escapeHTML(opt)}</span>${active?'<span>✓</span>':''}</button>`;
      }).join('')}
    `).join('');
  }else{
    optionsHtml=items.map(opt=>{
      const active=value===opt;
      return `<button type="button" data-dd-pick="${escapeHTML(id)}" data-dd-val="${escapeHTML(opt)}" style="width:100%;text-align:left;padding:9px 12px;border:0;border-radius:8px;background:${active?'rgba(45,125,154,.32)':'transparent'};color:inherit;cursor:pointer;display:flex;justify-content:space-between;align-items:center"><span>${escapeHTML(opt)}</span>${active?'<span>✓</span>':''}</button>`;
    }).join('');
  }
  return `
    <div class="nw-dark-dd" style="position:relative">
      <button type="button" id="${escapeHTML(id)}Btn" data-dd-toggle="${escapeHTML(id)}" aria-expanded="${openDarkMenu===id}" style="width:100%;display:flex;justify-content:space-between;align-items:center;gap:10px;padding:11px 13px;border-radius:10px;border:1px solid var(--line,#2c465a);background:rgba(12,24,36,.92);color:${isSet?'inherit':'rgba(200,220,235,.65)'};cursor:pointer;text-align:left">
        <span>${escapeHTML(display)}</span>
        <span aria-hidden="true" style="opacity:.75">${openDarkMenu===id?'▴':'▾'}</span>
      </button>
      <div id="${escapeHTML(id)}Menu" ${openDarkMenu===id?'':'hidden'} style="position:relative;margin-top:6px;max-height:220px;overflow-y:auto;padding:6px;border-radius:10px;border:1px solid var(--line,#2c465a);background:#0c1824;box-shadow:0 12px 28px rgba(0,0,0,.45);z-index:20">
        ${optionsHtml}
      </div>
    </div>
  `;
}

function toggleDarkDropdown(id){
  openDarkMenu=openDarkMenu===id?null:id;
  ['nwBank','nwAccountType'].forEach(k=>{
    const menu=$(k+'Menu');
    const btn=$(k+'Btn');
    const isOpen=openDarkMenu===k;
    if(menu)menu.hidden=!isOpen;
    if(btn){
      btn.setAttribute('aria-expanded',String(isOpen));
      const arrow=btn.querySelector('span[aria-hidden="true"]');
      if(arrow)arrow.textContent=isOpen?'▴':'▾';
    }
  });
}

function pickDarkDropdown(id,val){
  if(id==='nwBank')withdrawForm.bank=val;
  if(id==='nwAccountType')withdrawForm.accountType=val;
  openDarkMenu=null;
  walletMessage='';
  const btn=$(id+'Btn');
  if(btn){
    const labelSpan=btn.querySelector('span:first-child');
    if(labelSpan)labelSpan.textContent=val;
    btn.style.color='inherit';
    btn.setAttribute('aria-expanded','false');
    const arrow=btn.querySelector('span[aria-hidden="true"]');
    if(arrow)arrow.textContent='▾';
  }
  const menu=$(id+'Menu');
  if(menu){
    menu.hidden=true;
    menu.querySelectorAll('[data-dd-pick]').forEach(optBtn=>{
      const selected=optBtn.dataset.ddVal===val;
      optBtn.style.background=selected?'rgba(45,125,154,.32)':'transparent';
      const check=optBtn.querySelector('span:last-child');
      if(selected&&!check){
        const sp=document.createElement('span');
        sp.textContent='✓';
        optBtn.append(sp);
      }else if(!selected&&check){
        check.remove();
      }
    });
  }
}

async function loadUserWithdrawals(){
  if(!currentUser||loadingWithdrawals)return;
  loadingWithdrawals=true;
  try{
    const {data,error}=await client
      .from('withdrawal_requests')
      .select('id,amount_clp,holder_name,rut,bank,account_type,account_number,status,reject_reason,created_at')
      .eq('user_id',currentUser.id)
      .order('created_at',{ascending:false})
      .limit(20);
    if(!error&&Array.isArray(data)){
      userWithdrawals=data;
      if($('nwWithdrawList')&&walletTab==='withdraw'){
        renderWithdrawHistory();
      }
    }
  }finally{
    loadingWithdrawals=false;
  }
}

function renderWithdrawHistory(){
  const box=$('nwWithdrawList');
  if(!box)return;
  const statusMap={
    pending:'Pendiente',
    approved:'Aprobado',
    completed:'Completado',
    rejected:'Rechazado',
    cancelled:'Cancelado'
  };
  if(!userWithdrawals.length){
    box.innerHTML='<p class="nw-notice">Aún no tienes solicitudes de retiro.</p>';
    return;
  }
  box.innerHTML=userWithdrawals.map(w=>{
    const isPending=w.status==='pending';
    const busyCancel=cancellingWithdrawalId===w.id;
    return `
      <div class="nw-wd-item" style="border:1px solid var(--line,#2a4255);border-radius:10px;padding:12px;margin-top:10px;background:rgba(16,29,43,.55)">
        <div style="display:flex;justify-content:space-between;gap:8px;align-items:center">
          <strong>${escapeHTML(nf(Number(w.amount_clp||0)))} CLP</strong>
          <span>${escapeHTML(statusMap[w.status]||w.status)}</span>
        </div>
        <small style="display:block;opacity:.8;margin-top:4px">
          ${escapeHTML(w.bank)} · ${escapeHTML(w.account_type)} · ${escapeHTML(w.account_number)}
        </small>
        <small style="display:block;opacity:.75">
          Titular: ${escapeHTML(w.holder_name)} · RUT: ${escapeHTML(w.rut)}
        </small>
        ${w.reject_reason?`<p class="nw-notice" style="margin-top:6px">Motivo: ${escapeHTML(w.reject_reason)}</p>`:''}
        ${isPending?`
          <button type="button" data-cancel-withdrawal="${escapeHTML(w.id)}" ${busyCancel?'disabled':''} style="margin-top:8px">
            ${busyCancel?'Cancelando…':'Cancelar retiro'}
          </button>
        `:''}
      </div>
    `;
  }).join('');
}

async function cancelUserWithdrawal(requestId){
  if(!requestId||cancellingWithdrawalId||walletBusy)return;
  if(!currentUser){auth(false);return}
  cancellingWithdrawalId=requestId;
  walletMessage='';
  if(walletTab==='withdraw')renderWithdrawHistory();
  try{
    const {data,error}=await client.rpc('atl_cancel_withdrawal',{
      p_request_id:requestId
    });
    if(error)throw error;
    if(typeof refreshPoints==='function'){
      await refreshPoints();
    }
    await loadUserWithdrawals();
    walletMessage=data?.balance_clp!=null
      ?`Retiro cancelado. Saldo devuelto: ${nf(Number(data.balance_clp))} CLP.`
      :'Retiro cancelado y saldo devuelto a tu cuenta.';
  }catch(err){
    walletMessage=err?.message||'No se pudo cancelar el retiro.';
  }finally{
    cancellingWithdrawalId=null;
    if(walletTab==='withdraw'){
      restrictedWallet('withdraw');
    }
  }
}

function walletMethods(){
  const methods=[
    ['mp','Mercado Pago','Redirección inmediata al checkout',false],
    ['wp','Webpay','Integración pendiente',true]
  ];
  return methods.map(([key,title,info,disabled])=>`<button type="button" class="nw-method nw-select ${walletMethod===key?'selected':''}" data-wallet-method="${key}" role="radio" aria-checked="${walletMethod===key}" ${disabled?'disabled':''}><span class="nw-brand nw-brand-${key}" aria-hidden="true">${key==='mp'?'mercado pago':'webpay · transbank'}</span><span class="nw-method-copy"><b>${title}</b><small>${info}</small></span><span class="nw-radio" aria-hidden="true"></span></button>`).join('');
}

function renderDepositBonusPickerHTML(amount){
  if(!currentUser||hasActiveBonus()||!isWelcomeBonusEligible())return '';
  const clean=cleanWalletAmount(amount);
  const estBonus=typeof calcWelcomeBonusForDeposit==='function'?calcWelcomeBonusForDeposit(clean):0;
  const minOk=clean>=WELCOME_BONUS_MIN_DEPOSIT;

  let statusText='Selecciona si deseas aplicar este bono a tu depósito.';
  if(welcomeBonusArmed){
    if(minOk){
      statusText=`Bono seleccionado: recibirás +${nf(estBonus)} CLP en saldo de bono (rollover ${WELCOME_BONUS_ROLLOVER_MULT}x: ${nf(estBonus*WELCOME_BONUS_ROLLOVER_MULT)} CLP) sujeto a confirmación del pago.`;
    }else{
      statusText=`Bono seleccionado: ingresa al menos ${nf(WELCOME_BONUS_MIN_DEPOSIT)} CLP para activar el 100% hasta ${nf(WELCOME_BONUS_MAX_CLP)} CLP.`;
    }
  }

  return `
    <div class="nw-deposit-bonus-picker" style="margin:10px 0 12px;display:grid;gap:6px">
      <button type="button" data-toggle-welcome-bonus aria-pressed="${welcomeBonusArmed}" style="width:100%;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:11px 13px;border-radius:10px;border:1px solid ${welcomeBonusArmed?'#42d7cd':'var(--line,#2c465a)'};background:${welcomeBonusArmed?'rgba(66,215,205,.12)':'rgba(12,24,36,.85)'};color:inherit;cursor:pointer;text-align:left">
        <span>
          <b>Bono 100% hasta ${nf(WELCOME_BONUS_MAX_CLP)} CLP</b>
          <small style="display:block;opacity:.8">Mín. ${nf(WELCOME_BONUS_MIN_DEPOSIT)} CLP · Rollover ${WELCOME_BONUS_ROLLOVER_MULT}x · ${welcomeBonusArmed?'Seleccionado (clic para quitar)':'No seleccionado (clic para ocupar)'}</small>
        </span>
        <span aria-hidden="true" style="width:18px;height:18px;border-radius:5px;border:2px solid ${welcomeBonusArmed?'#42d7cd':'#7b93a8'};display:inline-flex;align-items:center;justify-content:center;flex:0 0 auto;background:${welcomeBonusArmed?'#42d7cd':'transparent'};color:#07121c;font-size:12px;font-weight:700">${welcomeBonusArmed?'✓':''}</span>
      </button>
      <p id="atlDepositBonusHint" class="nw-notice" style="margin:0">${escapeHTML(statusText)}</p>
    </div>
  `;
}

function syncDepositBonusPickerDOM(){
  const host=document.querySelector('.nw-deposit-bonus-picker');
  if(!host||walletTab!=='deposit')return;
  const amt=cleanWalletAmount($('nwAmount')?.value??walletAmount);
  const tmp=document.createElement('div');
  tmp.innerHTML=renderDepositBonusPickerHTML(amt).trim();
  if(tmp.firstElementChild){
    host.replaceWith(tmp.firstElementChild);
  }else{
    host.remove();
  }
}

async function createMercadoPagoDeposit(amount){
  if(!currentUser)throw new Error('Debes iniciar sesión para depositar.');
  const clean=cleanWalletAmount(amount);
  if(clean<MIN_DEPOSIT)throw new Error(`El depósito mínimo es de ${nf(MIN_DEPOSIT)} CLP.`);
  const applyBonus=Boolean(welcomeBonusArmed&&!hasActiveBonus()&&isWelcomeBonusEligible()&&clean>=WELCOME_BONUS_MIN_DEPOSIT);
  const estBonus=applyBonus?calcWelcomeBonusForDeposit(clean):0;
  const {data:sessionData}=await client.auth.getSession();
  const token=sessionData?.session?.access_token;

  const {data,error}=await client.functions.invoke('mp-create-preference',{
    body:{
      amount:clean,
      currency:'CLP',
      userId:currentUser.id,
      email:currentUser.email,
      welcomeBonus:applyBonus,
      applyBonus,
      expectedBonusClp:estBonus,
      backUrls:{
        success:new URL('?mp_status=approved',redirectURL()).href,
        pending:new URL('?mp_status=pending',redirectURL()).href,
        failure:new URL('?mp_status=failure',redirectURL()).href
      }
    },
    headers:token?{Authorization:`Bearer ${token}`}:{}
  });

  if(error)throw new Error(error.message||'No se pudo iniciar el pago con Mercado Pago.');
  const checkoutUrl=data?.init_point||data?.sandbox_init_point||data?.url||data?.checkoutUrl;
  if(!checkoutUrl)throw new Error('No se recibió la URL de pago de Mercado Pago.');
  location.assign(checkoutUrl);
}

async function submitWalletAction(){
  if(walletBusy)return;
  if(!currentUser){auth(false);return}
  const amount=cleanWalletAmount($('nwAmount')?.value??walletAmount);
  walletAmount=amount;

  if(walletTab!=='deposit'){
    if(typeof hasActiveBonus==='function'&&hasActiveBonus()){
      const b=typeof getActiveBonus==='function'?getActiveBonus():null;
      const rem=Math.max(Number(b?.rollover_target_clp||0)-Number(b?.rollover_completed_clp||0),0);
      walletMessage=`Tienes un bono activo con rollover pendiente (${nf(rem)} CLP restantes). Completa el rollover para retirar.`;
      restrictedWallet('withdraw');
      return;
    }

    const chosen=resolveWithdrawalAccount();
    withdrawForm={...chosen};

    if(amount<MIN_WITHDRAW||amount>MAX_DEPOSIT){
      walletMessage=`El retiro mínimo es de ${nf(MIN_WITHDRAW)} CLP y el máximo de ${nf(MAX_DEPOSIT)} CLP.`;
      restrictedWallet('withdraw');
      return;
    }

    if(
      chosen.holderName.length<3||
      chosen.rut.length<7||
      !chosen.bank||
      !chosen.accountType||
      chosen.accountNumber.length<4
    ){
      walletMessage='Revisa nombre (solo letras), RUT (solo números), banco/billetera, tipo de cuenta y número de cuenta (solo números).';
      restrictedWallet('withdraw');
      return;
    }

    walletBusy=true;
    walletMessage='Enviando solicitud de retiro…';
    restrictedWallet('withdraw');

    try{
      const {data,error}=await client.rpc('atl_request_withdrawal',{
        p_amount_clp:amount,
        p_holder_name:chosen.holderName,
        p_rut:chosen.rut,
        p_bank:chosen.bank,
        p_account_type:chosen.accountType,
        p_account_number:chosen.accountNumber
      });
      if(error)throw error;
      walletAmount=0;
      useSavedAccount=true;
      addingNewAccount=false;
      if(typeof refreshPoints==='function'){
        await refreshPoints();
      }
      await loadUserWithdrawals();
      walletMessage=data?.balance_clp!=null
        ?`Solicitud enviada. Saldo restante: ${nf(Number(data.balance_clp))} CLP.`
        :'Solicitud de retiro enviada correctamente.';
    }catch(err){
      walletMessage=err?.message||'No se pudo procesar el retiro.';
    }finally{
      walletBusy=false;
      restrictedWallet('withdraw');
    }
    return;
  }

  if(walletMethod!=='mp'){
    walletMethod='mp';
    walletMessage='Selecciona Mercado Pago para continuar.';
    restrictedWallet('deposit');
    return;
  }
  if(amount<MIN_DEPOSIT){
    walletMessage=`Ingresa un monto desde ${nf(MIN_DEPOSIT)} CLP.`;
    restrictedWallet('deposit');
    return;
  }
  walletBusy=true;
  walletMessage='Redirigiendo a Mercado Pago…';
  restrictedWallet('deposit');
  try{
    await createMercadoPagoDeposit(amount);
  }catch(err){
    walletBusy=false;
    walletMessage=err?.message||'Error al conectar con Mercado Pago.';
    restrictedWallet('deposit');
  }
}

async function checkMercadoPagoReturn(){
  const url=new URL(location.href);
  const mpStatus=url.searchParams.get('mp_status')||url.searchParams.get('status')||url.searchParams.get('collection_status');
  const paymentId=url.searchParams.get('payment_id')||url.searchParams.get('collection_id');
  const preferenceId=url.searchParams.get('preference_id');
  if(!mpStatus&&!paymentId&&!preferenceId)return;

  for(const k of ['mp_status','status','collection_status','payment_id','collection_id','preference_id','merchant_order_id','payment_type']){
    url.searchParams.delete(k);
  }
  history.replaceState({},'',url.toString());

  if(!currentUser)return;

  if(mpStatus==='failure'||mpStatus==='rejected'){
    toast('Pago no completado','El pago en Mercado Pago fue cancelado o rechazado.');
    return;
  }

  try{
    if(paymentId||preferenceId){
      await client.functions.invoke('mp-verify-payment',{
        body:{paymentId,preferenceId,status:mpStatus,userId:currentUser.id}
      });
    }
  }catch(err){
    console.warn('Verificación de pago Mercado Pago:',err);
  }

  await refreshPoints();
  if(typeof refreshActiveBonus==='function')await refreshActiveBonus();
  if(typeof welcomeBonusArmed==='boolean')welcomeBonusArmed=false;
  if(mpStatus==='approved'||mpStatus==='accredited'){
    toast('Depósito acreditado','Tu pago en Mercado Pago fue procesado y tu saldo se actualizó.');
  }else if(mpStatus==='pending'||mpStatus==='in_process'){
    toast('Pago pendiente','Mercado Pago está confirmando tu depósito; actualizaremos tu saldo automáticamente.');
  }
}

function restrictedWallet(tab=walletTab){
  walletTab=tab==='withdraw'?'withdraw':'deposit';
  if(walletMethod!=='mp')walletMethod='mp';
  const state=pointsState(),deposit=walletTab==='deposit';
  const amountPlaceholder=deposit?MIN_DEPOSIT:MIN_WITHDRAW;
  const canSubmit=deposit?(!walletBusy&&cleanWalletAmount(walletAmount)>=MIN_DEPOSIT):!walletBusy;

  const lastAcc=getLastWithdrawalAccount();
  if(!lastAcc){
    useSavedAccount=false;
    addingNewAccount=true;
  }else if(useSavedAccount!==true&&useSavedAccount!==false){
    useSavedAccount=true;
    addingNewAccount=false;
  }

  const savedSelected=Boolean(lastAcc&&useSavedAccount&&!addingNewAccount);
  const showNewAccountBox=!lastAcc||addingNewAccount;

  const savedAccountSelectorHtml=lastAcc?`
    <div class="nw-saved-accounts" style="border:1px solid var(--line,#2a4255);border-radius:12px;padding:12px;margin:12px 0;display:grid;gap:10px">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
        <b>Cuenta de retiro</b>
        <small style="opacity:.8">Mínimo ${nf(MIN_WITHDRAW)} CLP</small>
      </div>
      <button type="button" data-select-saved-account style="width:100%;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px;border-radius:10px;border:1px solid ${savedSelected?'#38bdf8':'var(--line,#2a4255)'};background:${savedSelected?'rgba(56,189,248,.12)':'rgba(12,24,36,.75)'};color:inherit;cursor:pointer;text-align:left">
        <span style="display:flex;align-items:center;gap:10px">
          <span aria-hidden="true" style="width:18px;height:18px;border-radius:999px;border:2px solid ${savedSelected?'#38bdf8':'#7b93a8'};display:inline-flex;align-items:center;justify-content:center;flex:0 0 auto">
            ${savedSelected?'<span style="width:9px;height:9px;border-radius:999px;background:#38bdf8"></span>':''}
          </span>
          <span>
            <small style="display:block;opacity:.75">Última cuenta usada</small>
            <b>${escapeHTML(lastAcc.bank)} · ${escapeHTML(lastAcc.accountType)}</b>
            <small style="display:block;opacity:.85">Cuenta terminada en ${escapeHTML(maskAccountNumber(lastAcc.accountNumber))}</small>
          </span>
        </span>
      </button>
      <button type="button" data-add-new-account aria-expanded="${addingNewAccount}" style="width:100%;padding:10px 12px;border-radius:10px;border:1px dashed var(--line,#3b5a73);background:${addingNewAccount?'rgba(56,189,248,.08)':'transparent'};color:inherit;cursor:pointer;font-weight:600;display:flex;justify-content:space-between;align-items:center">
        <span>+ Agregar nueva cuenta</span>
        <span aria-hidden="true" style="opacity:.8">${addingNewAccount?'▴':'▾'}</span>
      </button>
    </div>
  `:'';

  const manualFieldsHtml=`
    <div class="nw-bank-box" style="border:1px solid var(--line,#2a4255);border-radius:12px;padding:14px;margin:12px 0;display:grid;gap:10px">
      <div style="display:flex;justify-content:space-between;gap:8px;align-items:center">
        <b>${lastAcc?'Nueva cuenta bancaria':'Datos bancarios'}</b>
        <small style="opacity:.8">${lastAcc?'Ingresa otra cuenta':`Retiro mín. ${nf(MIN_WITHDRAW)} CLP`}</small>
      </div>
      <label class="nw-label" for="nwHolderName">Nombre completo del titular (solo letras)</label>
      <input id="nwHolderName" type="text" maxlength="120" value="${escapeHTML(sanitizeHolderName(withdrawForm.holderName))}" placeholder="Nombre y apellidos">

      <label class="nw-label" for="nwRut">RUT del titular (solo números)</label>
      <input id="nwRut" type="text" maxlength="20" inputmode="numeric" value="${escapeHTML(sanitizeDigitsOnly(withdrawForm.rut))}" placeholder="123456789">

      <span class="nw-label">Banco o billetera / prepago</span>
      ${darkDropdownHTML({id:'nwBank',labelText:'Banco',placeholder:'Seleccionar banco o prepago',value:withdrawForm.bank,items:CHILE_BANKS_AND_PREPAID,grouped:true})}

      <span class="nw-label">Tipo de cuenta</span>
      ${darkDropdownHTML({id:'nwAccountType',labelText:'Tipo de cuenta',placeholder:'Seleccionar tipo de cuenta',value:withdrawForm.accountType,items:ACCOUNT_TYPES,grouped:false})}

      <label class="nw-label" for="nwAccountNumber">Número de cuenta (solo números)</label>
      <input id="nwAccountNumber" type="text" maxlength="40" inputmode="numeric" value="${escapeHTML(sanitizeDigitsOnly(withdrawForm.accountNumber))}" placeholder="Solo números">
    </div>
  `;

  const withdrawFieldsHtml=`${savedAccountSelectorHtml}${showNewAccountBox?manualFieldsHtml:''}`;

  const withdrawHistoryHtml=!deposit?`
    <details class="nw-history" open>
      <summary>Mis solicitudes de retiro</summary>
      <div id="nwWithdrawList"><p class="nw-notice">Cargando solicitudes…</p></div>
    </details>
  `:'';

  const totalDisplay=typeof headerWalletText==='function'?headerWalletText():pointsText();
  const walletBreakdownHtml=typeof renderWalletSourceSelectorHTML==='function'?renderWalletSourceSelectorHTML():'';
  const depositBonusPickerHtml=deposit&&typeof renderDepositBonusPickerHTML==='function'?renderDepositBonusPickerHTML(walletAmount):'';

  const movementsList=Array.isArray(state?.movements)?state.movements.slice(0,20):[];
  const movementsHtml=movementsList.length
    ?movementsList.map(m=>{
      const dt=new Date(m.date);
      const dateStr=Number.isFinite(+dt)?dt.toLocaleString('es-CL',{timeZone:'America/Santiago'}):'Fecha no disponible';
      const ticketRef=m.ticket?` · #${escapeHTML(String(m.ticket).slice(0,8))}`:'';
      const amt=Number(m.amount||0);
      const signClass=amt<0?'negative':'positive';
      const signPrefix=amt>0?'+':'';
      return `<div><span><b>${escapeHTML(m.label)}</b><small>${escapeHTML(dateStr)}${ticketRef}</small></span><strong class="${signClass}">${signPrefix}${formatPoints(amt)} CLP</strong></div>`;
    }).join('')
    :`<p>${escapeHTML(pointsError||'Consultando movimientos en Supabase…')}</p>`;

  const walletNoticeHtml=walletMessage
    ?`<p class="nw-notice" role="status" aria-live="polite">${escapeHTML(walletMessage)}</p>`
    :(deposit
      ?`<p class="nw-notice">Serás redirigido a Mercado Pago. Monto mínimo: ${nf(MIN_DEPOSIT)} CLP.</p>`
      :`<p class="nw-notice">Retiro mínimo: ${nf(MIN_WITHDRAW)} CLP · Horarios: 09:00 a 13:00 y 18:00 a 23:00 (hora Chile).</p>`);

  const presetButtonsHtml=[1000,5000,10000,20000]
    .map(n=>`<button type="button" data-wallet-amount="${n}">${nf(n)}</button>`)
    .join('');

  const modeSectionHtml=deposit
    ?`<span class="nw-label">Método de pago</span><div role="radiogroup" aria-label="Método de pago">${walletMethods()}</div>`
    :withdrawFieldsHtml;

  const submitLabel=walletBusy
    ?(deposit?'Conectando con Mercado Pago…':'Enviando solicitud…')
    :(deposit?'Depositar con Mercado Pago':'Solicitar retiro');

  general(`
    <section class="normal-wallet">
      <h2>Mi billetera</h2>
      <div class="nw-balance"><small>Saldo total</small><strong data-points-balance>${totalDisplay}</strong></div>
      ${walletBreakdownHtml}
      <p class="nw-notice">Saldo sincronizado con tu cuenta.</p>
      ${pointsError?`<p class="nw-notice">${escapeHTML(pointsError)}</p>`:''}
      <div class="wallet-actions">
        <button data-wallet-tab="deposit" class="${deposit?'active':''}">Depósito</button>
        <button data-wallet-tab="withdraw" class="${!deposit?'active':''}">Retiro</button>
      </div>
      ${depositBonusPickerHtml}
      ${modeSectionHtml}
      <label class="nw-label" for="nwAmount">Monto (CLP)</label>
      <input id="nwAmount" type="number" min="${amountPlaceholder}" max="${MAX_DEPOSIT}" step="100" inputmode="numeric" value="${walletAmount||''}" placeholder="${amountPlaceholder}">
      <div class="nw-presets">${presetButtonsHtml}</div>
      <button type="button" class="primary nw-submit" data-wallet-submit ${canSubmit?'':'disabled'}>${submitLabel}</button>
      ${walletNoticeHtml}
      ${withdrawHistoryHtml}
      <details class="nw-history">
        <summary>Movimientos recientes</summary>
        <div class="wallet-ledger">${movementsHtml}</div>
        <button data-account="tickets">Ver mis tickets</button>
      </details>
    </section>
  `);

  const inp=$('nwAmount');
  if(inp){
    inp.oninput=e=>{
      walletAmount=cleanWalletAmount(e.target.value);
      walletMessage='';
      const submitBtn=$('generalBody')?.querySelector('[data-wallet-submit]');
      if(submitBtn)submitBtn.disabled=deposit?(walletBusy||walletAmount<MIN_DEPOSIT):walletBusy;
      if(deposit&&typeof syncDepositBonusPickerDOM==='function')syncDepositBonusPickerDOM();
    };
  }

  if(!deposit){
    const bindSanitizedField=(id,key,sanitizer)=>{
      const el=$(id);
      if(!el)return;
      const handler=()=>{
        const cleaned=sanitizer(el.value);
        if(el.value!==cleaned)el.value=cleaned;
        withdrawForm[key]=cleaned;
        walletMessage='';
      };
      el.oninput=handler;
      el.onchange=handler;
    };
    bindSanitizedField('nwHolderName','holderName',sanitizeHolderName);
    bindSanitizedField('nwRut','rut',sanitizeDigitsOnly);
    bindSanitizedField('nwAccountNumber','accountNumber',sanitizeDigitsOnly);
    void loadUserWithdrawals();
  }
}
// --- [FIN BLOQUE 5: BILLETERA, BONOS, DEPÓSITOS Y RETIROS] ---

// --- [BLOQUE 6: CUENTA, AYUDA, FAVORITOS Y EVENTOS GLOBALES] ---
async function accountView(view='menu'){if(!demoUser){auth(false);return}if(view==='checkout'||view==='deposit'){restrictedWallet('deposit');return}if(view==='withdraw'){restrictedWallet('withdraw');return}if(view==='wallet'){if(typeof refreshActiveBonus==='function'){await refreshActiveBonus();}walletMenuOpen=true;refreshSlips();general(`<h2>Mi billetera</h2><p class="muted">Saldo sincronizado con tu cuenta.</p>${typeof renderWalletSourceSelectorHTML==='function'?renderWalletSourceSelectorHTML():''}<div style="display:flex;gap:10px;margin-top:14px"><button type="button" class="primary" data-wallet-tab="deposit">Depósito</button><button type="button" class="secondary" data-wallet-tab="withdraw">Retiro</button></div>`);return}if(['tickets','history'].includes(view)){general('<button class="backAccount" data-account="menu">‹ Mi cuenta</button>'+predictionHistory());$('generalModal').classList.add('accountwide');return}if(view==='bonuses'){general('<button class="backAccount" data-account="menu">‹ Mi cuenta</button><h2>Mis bonos</h2><p class="muted">Consulta tu saldo promocional y las condiciones del bono.</p>'+renderProfileBonusesSection());$('generalModal').classList.add('accountwide');const panel=$('generalBody').querySelector('[data-bonus-panel]');const owner=currentUser?.id;await refreshActiveBonus();if(owner===currentUser?.id&&panel?.isConnected&&$('generalModal').open&&!$('atlPromoCodeInput')?.value)redrawBonusPanel();return}const menu=[['profile','Mi perfil','user'],['wallet','Mi billetera','wallet'],['bonuses','Mis bonos','gift'],['tickets','Mis tickets','ticket'],['verify','Verificación','shield'],['settings','Configuración','settings'],['responsible','Juego responsable','shield'],['help','Centro de ayuda','help']];const icons={wallet:'<rect x="3" y="5" width="18" height="15" rx="3"/><path d="M3 9h18m-5 5h3"/>',gift:'<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13m-9-9h18v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7zm4.5-4a2.5 2.5 0 1 1 0-5c1.5 0 3 2 4.5 5 1.5-3 3-5 4.5-5a2.5 2.5 0 1 1 0 5"/>',history:'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6m-6 4h6m-6 4h4"/>',user:'<circle cx="12" cy="8" r="3"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/>',ticket:'<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M12 6v12"/>',list:'<path d="M5 6h14M5 12h14M5 18h14"/>',shield:'<path d="M12 2l8 4v6c0 5-8 10-8 10S4 17 4 12V6z"/>',settings:'<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/>',help:'<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 4 3v2m-1 3h.01"/>'};let body='';if(view==='menu'){body=`<div class="drawerBrand">ATLANTIS <em>BET</em></div><div class="demoProfile"><span class="avatar">${shirt}</span><div><b>${escapeHTML(visibleName())}</b><small>Cuenta personal</small></div></div><nav class="drawerNav">${menu.map(([k,n,i])=>`<button data-account="${k}"><svg viewBox="0 0 24 24">${icons[i]}</svg>${n}<span>›</span></button>`).join('')}</nav><div class="drawerBottom"><small>Español · Chile</small><button data-real-logout>Cerrar sesión</button></div>`}else if(view==='tickets'){body=ticketList()}else if(view==='history'){body=`<h2>Mis movimientos</h2><p class="muted">Historial local de simulación.</p><div class="historyTable">${getTickets().map(t=>`<button data-ticket-id="${t.id}" class="movement"><span><b>Ticket #${t.id}</b><small>${escapeHTML(t.date)}</small></span><span>${escapeHTML(cleanTeamName(t.home))} — ${escapeHTML(cleanTeamName(t.away))}</span><span class="ticketStatus">${t.status}</span><span>›</span></button>`).join('')}</div>`}else if(view==='profile'){body=`<h2>Mi perfil</h2><p>Cuenta personal</p><div class="profileFields"><div><small>Nombre visible</small><b>${escapeHTML(visibleName())}</b></div><div><small>País</small><b>${escapeHTML(countryNames[currentUser?.user_metadata?.residence_country||profile?.country||'']||'Sin especificar')}</b></div><div><small>Zona horaria</small><b>America/Santiago</b></div><div><small>Estado</small><b>Sesión autenticada</b></div><div><small>Correo electrónico</small><b>${escapeHTML(currentUser.email)}</b></div></div><div class="profile-actions"><button class="primary" data-edit-profile>Editar perfil y preferencias</button></div>`}else if(view==='verify'){body=verificationView()}else if(view==='settings'){body='<h2>Configuración</h2><div class="profileFields"><div><small>Idioma</small><b>Español</b></div><div><small>Zona horaria</small><b>Chile continental</b></div><div><small>Correo</small><b>'+escapeHTML(currentUser.email)+'</b></div></div><p>El portal intenta cerrar la sesión tras 30 minutos sin actividad, incluso al volver a abrir el navegador. Esta protección es local.</p><div class="settings-security"><h3>Seguridad de la cuenta</h3><p>Recibe un enlace en tu correo para establecer una nueva contraseña.</p><button class="primary" data-account-recover>Cambiar contraseña</button><button data-edit-profile>Preferencias de cuenta</button></div>'}else if(view==='help'){body=helpContent()}else{body=`<h2>${menu.find(x=>x[0]===view)?.[1]||'Mi cuenta'}</h2><p>Vista de demostración. No se solicitan datos personales.</p>${view==='responsible'?'<p>Establece límites de tiempo, descansa y evita utilizar dinero destinado a gastos esenciales.</p>':''}`};general((view==='menu'?'':'<button class="backAccount" data-account="menu">‹ Mi cuenta</button>')+body);$('generalModal').classList.add(view==='menu'?'accountdrawer':'accountwide')}
function helpContent(){return `<section class="help20"><div class="help-hero"><small>ATLANTIS / SOPORTE</small><h2>¿En qué podemos ayudarte?</h2><p>Encuentra respuestas sobre tu cuenta, seguridad, datos deportivos y actividad.</p></div><label class="help-search">Buscar una pregunta<input type="search" id="helpQuery" placeholder="Ej. recuperar contraseña" autocomplete="off"></label><div class="help-categories">${[['Cuenta y acceso',[['¿Cómo creo una cuenta?','Selecciona Registrarse, completa los datos, confirma tu correo e inicia sesión. También puedes utilizar Google.'],['¿Olvidé mi contraseña, qué hago?','En Iniciar sesión, pulsa ¿Olvidaste tu contraseña? y sigue el enlace que recibas. No compartas el enlace ni el código.'],['¿Cómo cambio mi nombre o país?','En Mi cuenta > Mi perfil > Editar perfil y preferencias. El país declarado no acredita residencia ni identidad.'],['¿Por qué se cerró mi sesión?','El portal aplica un cierre local por inactividad. Si ocurre, vuelve a iniciar sesión.']]],['Seguridad y verificación',[['¿Qué significa correo confirmado?','Que se ha comprobado el acceso al correo. No equivale a una verificación de identidad o de mayoría de edad.'],['¿Qué hago si no reconozco un cambio de contraseña?','Protege tu correo, restablece la contraseña desde el portal y cierra las sesiones que no reconozcas. Nunca facilites contraseñas o códigos a terceros.'],['¿Puedo enviar mi cédula o RUT?','No envíes documentos personales por correo, chat o formularios no habilitados. Utiliza exclusivamente la sección Verificación cuando esté habilitada.']]],['Encuentros y resultados',[['¿Cómo busco un encuentro?','Usa la lupa, escribe el equipo o competición y revisa el filtro temporal. En vivo muestra encuentros en curso; Resultados muestra encuentros finalizados.'],['¿Cómo guardo un favorito?','Pulsa la estrella del encuentro. Si tienes sesión, el portal intenta sincronizar tus favoritos.'],['¿Qué pasa si un marcador es incorrecto?','Identifica los equipos, competición y fecha. Los datos proceden de una fuente deportiva externa; una corrección requiere información verificable.'],['¿Qué ocurre con un partido suspendido?','Se mantiene el estado informado por el proveedor; no se presenta como finalizado.']]],['Privacidad y bienestar',[['¿Qué información guarda el navegador?','Consulta la política de cookies y almacenamiento para ver los datos locales y cómo eliminarlos.'],['¿Cómo puedo descansar del servicio?','Cierra sesión y deja de utilizar el portal. Consulta Juego responsable para obtener orientación.'],['¿Cómo informo un problema?','Anota la fecha, pantalla, navegador y descripción. No incluyas claves, códigos, documentos o datos bancarios. El canal humano aún no está habilitado.']]]].map(([group,items])=>`<section class="help-group"><h3>${group}</h3>${items.map(([q,a])=>`<details class="help-item"><summary>${q}<span aria-hidden="true">+</span></summary><p>${a}</p></details>`).join('')}</section>`).join('')}</div><p id="helpEmpty" hidden>No encontramos preguntas con esa búsqueda.</p></section>`}
document.addEventListener('input',e=>{if(e.target.id!=='helpQuery')return;const norm=v=>v.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');const q=norm(e.target.value.trim());let n=0;document.querySelectorAll('.help-group').forEach(g=>{let count=0;g.querySelectorAll('.help-item').forEach(d=>{d.hidden=!norm(d.textContent).includes(q);if(!d.hidden){count++;n++}});g.hidden=!count});$('helpEmpty').hidden=n>0});
function favorites(){const list=[...fav].map(id=>matches.find(m=>m.id===id)).filter(m=>allowedCompetition(m)&&catalogVisible849(m));general(`<div class="favorite-title"><h2>Tus partidos favoritos</h2><small>${list.length} guardados</small></div><p class="muted">${currentUser?'Consulta tus encuentros guardados.':'Inicia sesión para sincronizar tus favoritos con tu cuenta.'}</p><div class="favorite-list">${list.map(m=>`<article class="favorite-card"><div class="favorite-meta"><img src="${img(m.league)}" alt="">${escapeHTML(cleanLeagueName(name(m.league),m.league))}<span>${fmt(m.date)}</span></div><button data-match="${m.id}" class="favorite-match"><span><b>${m.homeLogo?`<img class="team-logo" src="${escapeHTML(m.homeLogo)}" alt="">`:""}${escapeHTML(cleanTeamName(m.home))}</b><b>${m.awayLogo?`<img class="team-logo" src="${escapeHTML(m.awayLogo)}" alt="">`:""}${escapeHTML(cleanTeamName(m.away))}</b></span><span>${escapeHTML(label[m.status])}<strong>${escapeHTML(m.score)}</strong></span></button><button class="favorite-delete" data-fav="${m.id}" aria-label="Quitar favorito" aria-pressed="true">★</button></article>`).join('')||'<div class="empty"><h3>Aún no tienes favoritos</h3><p>Guarda encuentros con la estrella.</p></div>'}</div>`)}

function syncWalletSelectorDOM(){
  document.querySelectorAll('.nw-wallet-choice').forEach(wrap=>{
    if(typeof renderWalletSourceSelectorHTML==='function'){
      const tmp=document.createElement('div');
      tmp.innerHTML=renderWalletSourceSelectorHTML().trim();
      const next=tmp.firstElementChild;
      if(next)wrap.replaceWith(next);
    }
  });
  if(currentUser){
    const txt=typeof headerWalletText==='function'?headerWalletText():pointsText();
    if($('walletBtn')?.querySelector('b'))$('walletBtn').querySelector('b').textContent=txt;
    document.querySelectorAll('[data-points-balance]').forEach(el=>el.textContent=txt);
  }
}

document.addEventListener('click',e=>{
  const b=e.target.closest('button');
  if(!b)return;
  if('toggleWalletMenu' in b.dataset){
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    walletMenuOpen=!walletMenuOpen;
    syncWalletSelectorDOM();
    return;
  }
  if(b.dataset.betWallet){
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    betWalletSource=b.dataset.betWallet==='bonus'&&typeof hasActiveBonus==='function'&&hasActiveBonus()?'bonus':'real';
    walletMenuOpen=false;
    syncWalletSelectorDOM();
    return;
  }
},true);

document.addEventListener('click',async e=>{
  const walletTrigger=e.target.closest('#walletBtn,[data-account="wallet"]');
  if(!walletTrigger||walletTrigger.closest('#generalModal'))return;
  e.preventDefault();
  e.stopPropagation();
  e.stopImmediatePropagation();
  if(!currentUser){auth(false);return;}
  if(typeof refreshActiveBonus==='function'){await refreshActiveBonus();}
  walletMenuOpen=true;
  await accountView('wallet');
},true);

let savingPoints=false;
let cashingOutTicketId=null;
document.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
  if(d.cashoutTicket){
    if(!currentUser){auth(false);return;}
    if(cashingOutTicketId)return;
    const tid=String(d.cashoutTicket);
    cashingOutTicketId=tid;
    b.disabled=true;
    try{
      const {data,error}=await client.rpc('atl_cashout_ticket',{p_ticket_id:tid});
      if(error)throw error;
      if(data&&data.ok===false){
        const reasons={
          match_already_started:'El partido ya comenzó y el cashout prepartido está cerrado.',
          not_eligible_for_cashout:'Este ticket ya no está disponible para cashout.',
          ticket_not_open:'El ticket ya no está abierto.'
        };
        toast('Cashout no disponible',reasons[data.reason]||'No se pudo realizar el cashout.');
      }else{
        await refreshPoints();
        if(typeof refreshActiveBonus==='function')await refreshActiveBonus();
        if($('generalModal').open&&$('generalBody').querySelector('.ticketGrid'))accountView('tickets');
        toast('Cashout realizado',`Se acreditaron ${formatPoints(Number(data?.cashout_clp||0))} CLP (no suma al rollover del bono).`);
      }
    }catch(err){
      toast('Error en cashout',err?.message||'No se pudo ejecutar el cashout.');
    }finally{
      cashingOutTicketId=null;
      b.disabled=false;
    }
    return;
  }
  if('toggleWelcomeBonus' in d){if(typeof toggleWelcomeBonusSelection==='function')toggleWelcomeBonusSelection();return}
  if('activateWelcomeBonus' in d){if(typeof armWelcomeBonusAndDeposit==='function')armWelcomeBonusAndDeposit();return}
  if('quickDeposit' in d){restrictedWallet('deposit');return}
  if('openBonusInfo' in d){confirmCancelBonus=false;if(typeof openBonusInfoModal==='function')openBonusInfoModal();return}
  if('askCancelBonus' in d){confirmCancelBonus=true;if(typeof openBonusInfoModal==='function')openBonusInfoModal();return}
  if('abortCancelBonus' in d){confirmCancelBonus=false;if(typeof openBonusInfoModal==='function')openBonusInfoModal();return}
  if('confirmCancelBonus' in d){if(typeof cancelActiveBonusConfirmed==='function')await cancelActiveBonusConfirmed();return}
  if('redeemPromo' in d){
    const input=$('atlPromoCodeInput');
    const msgEl=$('atlPromoMessage');
    const panel=b.closest('[data-bonus-panel]');
    const owner=currentUser?.id;
    b.disabled=true;
    try{
      const res=typeof redeemPromoCode==='function'?await redeemPromoCode(input?.value||''):{ok:false,message:'Función no disponible.'};
      if(owner!==currentUser?.id||!panel?.isConnected||!$('generalModal')?.open)return;
      if(res.ok){redrawBonusPanel(res.message,'success');}
      else if(msgEl){msgEl.textContent=res.message;msgEl.style.color='#ffb2b2';}
    }catch(err){if(owner===currentUser?.id&&panel?.isConnected&&msgEl){msgEl.textContent='No se pudo confirmar el canje. Revisa el estado de tu bono antes de reintentar.';msgEl.style.color='#ffb2b2';}}
    finally{b.disabled=false;}
    return;
  }
  if('selectSavedAccount' in d){useSavedAccount=true;addingNewAccount=false;walletMessage='';restrictedWallet('withdraw');return}
  if('addNewAccount' in d){addingNewAccount=!addingNewAccount;useSavedAccount=!addingNewAccount;if(addingNewAccount){withdrawForm={holderName:'',rut:'',bank:'',accountType:'',accountNumber:''}}walletMessage='';restrictedWallet('withdraw');return}
  if(d.ddToggle){toggleDarkDropdown(d.ddToggle);return}if(d.ddPick){pickDarkDropdown(d.ddPick,d.ddVal);return}if(d.catalogMode){fullCatalog=d.catalogMode==='all';render();return}if(d.allSections){collapseAllDefault=d.allSections==='collapse';collapsedSections.clear();render();return}if(d.section){collapsedSections.has(d.section)?collapsedSections.delete(d.section):collapsedSections.add(d.section);render();const target=[...document.querySelectorAll('[data-section]')].find(x=>x.dataset.section===d.section);target?.focus({preventScroll:true});return}if('eye'in d){const p=b.closest('.passwordwrap')?.querySelector('input');if(!p)return;p.type=p.type==='password'?'text':'password';b.setAttribute('aria-label',p.type==='password'?'Mostrar contraseña':'Ocultar contraseña');b.setAttribute('aria-pressed',String(p.type==='text'));return}if(d.mode){slipMode=d.mode==='combo'&&selections.size>1?'combo':'simple';refreshSlips();return}if(d.apply){for(const id of selections.keys())amounts[id]=cleanAmount(amounts[d.apply]??1000);updateNumbers();return}if('clearSlip'in d){selections.clear();amounts={};slipMode='simple';render();refreshSlips();return}if('saveComparison'in d){pruneSelections();if(!selections.size){refreshSlips();toast('Sin selecciones','Los encuentros iniciados o sin datos válidos se retiraron.');return}if(!currentUser){auth(false);return}if(savingPoints)return;savingPoints=true;b.disabled=true;const owner=currentUser.id;try{const r=await savePredictions();if(r&&currentUser?.id===owner){if(!keepSelection){selections.clear();amounts={};slipMode='simple';}render();saveDraft();predictionConfirmation(r);}}catch(e){toast('No se pudo guardar',e.message||'Revisa la conexión a Supabase.')}finally{savingPoints=false;b.disabled=false}return}if('close'in d){b.closest('dialog').close();return}if('recover'in d){recoverPassword();return}if('editProfile'in d){editProfile();return}if('accountRecover'in d){recoverPassword(currentUser?.email||'');return}if('google'in d){googleLogin();return}if('realLogout'in d){selections.clear();pendingDraft=[];amounts={};slipMode='simple';keepSelection=false;saveDraft();client.auth.signOut().then(({error})=>{if(error){alert(error.message);return}$('generalModal').close()});return}if(d.ticketPage){ticketPage=Math.max(0,ticketPage+(d.ticketPage==='next'?1:-1));accountView('tickets');return}if(d.ticketFilter){ticketFilter=d.ticketFilter;ticketPage=0;accountView('tickets');return}if(d.ticketId){const t=getTickets().find(x=>x.id===+d.ticketId);if(t)general('<button data-account="history">‹ Movimientos</button>'+ticketCard(t,true));return}if(d.walletMethod){if(d.walletMethod==='mp'){walletMethod='mp';walletMessage='';restrictedWallet();document.querySelector('[data-wallet-method="'+walletMethod+'"]')?.focus({preventScroll:true});}return}if(d.walletTab){walletMessage='';restrictedWallet(d.walletTab);return}if(d.walletAmount){walletAmount=cleanWalletAmount(d.walletAmount);walletMessage='';if($('nwAmount'))$('nwAmount').value=walletAmount;const submitBtn=$('generalBody')?.querySelector('[data-wallet-submit]');if(submitBtn){submitBtn.disabled=walletTab==='deposit'?(walletBusy||walletAmount<MIN_DEPOSIT):walletBusy;}if(walletTab==='deposit'&&typeof syncDepositBonusPickerDOM==='function')syncDepositBonusPickerDOM();return}if('walletSubmit'in d){await submitWalletAction();return}if(d.cancelWithdrawal){await cancelUserWithdrawal(d.cancelWithdrawal);return}if(d.account){await accountView(d.account);return}if('openSlip'in d){general('<h2>Mi talón</h2>'+slip());return}if('toLeagues'in d){document.querySelector('.sidebar').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});return}if(d.leagueExpand){expandedGroups.has(d.leagueExpand)?expandedGroups.delete(d.leagueExpand):expandedGroups.add(d.leagueExpand);menuSignature='';render();return}if(d.leaguePick){const view=base.split('/')[0];const route=(['inicio','deportes','en-vivo','resultados'].includes(view)?view:'deportes')+'/futbol/'+d.leaguePick+(d.leagueId?'/'+encodeURIComponent(d.leagueId):'');location.hash=route;return}if(d.route){hours=d.route.split('/')[0]==='resultados'?24:0;resetSearch();location.hash=d.route;render();return}if('hours'in d){hours=+d.hours;if(!hours)resetSearch();render();return}if(d.choice){const [id,raw]=d.choice.split(':');const m=matches.find(x=>x.id===id);if(!m)return;const i=/^[012]$/.test(raw)?Number(raw):raw;if(!isValidChoiceKey(m,i)||!oddFor(id,i))return;if(!selections.has(id)&&selections.size>=MAX_COMBO_SELECTIONS){toast('Límite alcanzado',`Puedes agregar hasta ${MAX_COMBO_SELECTIONS} selecciones en tu talón.`);return}const count=selections.size;if(selections.get(id)===i){selections.delete(id);delete amounts[id]}else selections.set(id,i);if(selections.size<2)slipMode='simple';else if(count<2)slipMode='combo';render();updateOpenMatchSelections();return}if(d.remove){selections.delete(d.remove);delete amounts[d.remove];if(selections.size<2)slipMode='simple';render();if($('generalModal').open)general('<h2>Mi talón</h2>'+slip());updateOpenMatchSelections();return}if(d.sharePrediction){const record=savedPredictions().find(r=>r.id===d.sharePrediction);if(!record)return;const text=['AtlantisBet · Pronóstico deportivo',...(record.items||[]).map(x=>cleanTeamName(x.home)+' — '+cleanTeamName(x.away)+' | '+x.pick),'Saldo expresado en CLP.'].join('\n');if(navigator.share){navigator.share({title:'Pronóstico deportivo',text}).catch(e=>{if(e.name!=='AbortError')window.prompt('Copia el pronóstico',text)});}else if(navigator.clipboard){navigator.clipboard.writeText(text).then(()=>toast('Pronóstico copiado','Puedes compartirlo.')).catch(()=>window.prompt('Copia el pronóstico',text));}else window.prompt('Copia el pronóstico',text);return}if(d.shareMatch){const u=new URL(location.href);u.hash=base+'?matchId='+d.shareMatch;const link=u.href;if(navigator.share){navigator.share({title:'AtlantisBet · Encuentro',url:link}).catch(()=>{});}else if(navigator.clipboard){navigator.clipboard.writeText(link).then(()=>toast('Enlace copiado','Comparte el encuentro.')).catch(()=>window.prompt('Copia el enlace',link));}else window.prompt('Copia el enlace',link);return}if(d.match){if($('generalModal').open)$('generalModal').close();const target=base+'?matchId='+d.match;if(path()===target){const m=matches.find(x=>x.id===d.match);if(m)detail(m)}else location.hash=target;return}if(d.fav){fav.has(d.fav)?fav.delete(d.fav):fav.add(d.fav);render();syncFavorites();if($('generalModal').open&&$('generalBody').querySelector('.favorite-list'))favorites();if($('matchModal').open){const m=matches.find(x=>x.id===path().split('?matchId=')[1]);if(m)detail(m)}return}if(d.auth){auth(d.auth==='registro');return}if(d.sportStep){const tabs=[...$('matchBody').querySelectorAll('[data-tab]')];const i=tabs.findIndex(x=>x.classList.contains('active'));tabs[(i+Number(d.sportStep)+tabs.length)%tabs.length]?.click();return}if(d.tab){$('matchBody').querySelectorAll('[data-tab]').forEach(x=>{x.classList.toggle('active',x===b);x.setAttribute('aria-pressed',String(x===b))});b.scrollIntoView({block:'nearest',inline:'nearest'});$('tabContent').innerHTML=detailContent(matches.find(m=>m.id===path().split('?matchId=')[1]),d.tab);return}if(d.info){if(['Términos y condiciones','Privacidad','Cookies','Juego responsable','Quiénes somos'].includes(d.info)){location.href=({'Términos y condiciones':'condiciones.html','Privacidad':'privacidad.html','Cookies':'cookies.html','Juego responsable':'juego-responsable.html','Quiénes somos':'quienes-somos.html'})[d.info];return}if(['Centro de ayuda','Preguntas frecuentes'].includes(d.info)){general(helpContent());return}general(`<h2>${d.info}</h2><p>Entorno de prueba. El acceso utiliza Supabase Auth.</p><p>${d.info==='Centro de ayuda'?'El soporte humano aún no está disponible.':'Documento definitivo pendiente de revisión.'}</p>`)}});

$('matchModal').addEventListener('close',()=>{if(path().includes('?matchId='))location.hash=base});
if($('searchBtn'))$('searchBtn').onclick=()=>{if($('searchWrap').hidden){$('searchWrap').hidden=false;$('searchWrap').scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});$('search').focus({preventScroll:true})}else{resetSearch();render()}};
if($('clearSearch'))$('clearSearch').onclick=()=>{resetSearch();render()};
if($('mobileSlip'))$('mobileSlip').onclick=()=>general('<h2>Mi talón</h2>'+slip());
if($('search'))$('search').oninput=e=>{query=e.target.value.toLowerCase();render()};
['favBtn','sideFav','mobileFav'].forEach(id=>{const el=$(id);if(el)el.onclick=favorites;});
if($('floatSlip')&&$('mobileSlip'))$('floatSlip').onclick=$('mobileSlip').onclick;
if($('miniToggle'))$('miniToggle').onclick=()=>{miniCollapsed=!miniCollapsed;updateMini()};
document.addEventListener('change',e=>{if(e.target.matches('[data-keep]')){keepSelection=e.target.checked;document.querySelectorAll('[data-keep]').forEach(x=>x.checked=keepSelection);saveDraft()}});
document.addEventListener('input',e=>{const id=e.target.dataset.amount;if(!id)return;if(id==='combo')comboAmount=cleanAmount(e.target.value);else amounts[id]=cleanAmount(e.target.value);updateNumbers(e.target)});
for(const id of ['generalModal','matchModal'])$(id).addEventListener('click',e=>{if(e.target!==$(id))return;const r=e.target.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)e.target.close()});
window.addEventListener('hashchange',sync);
sync();
$('generalModal').addEventListener('close',()=>{if(!$('generalModal').open)clearCaptcha()});
client.auth.onAuthStateChange((event,session)=>{setTimeout(()=>{handleSession(event,session).catch(console.error);},0)});
// --- [FIN BLOQUE 6: CUENTA, AYUDA, FAVORITOS Y EVENTOS GLOBALES] ---

// --- [BLOQUE 7: INACTIVIDAD Y ACTUALIZACIÓN PERIÓDICA DE FEED / SALDO] ---
const IDLE_MS=30*60*1000;
let lastActivity=Date.now(),lastWrite=0,endingSession=false;
const activityKey=id=>'atl.session.activity.'+id;
function readActivity(id){try{const t=Number(localStorage.getItem(activityKey(id)));return Number.isFinite(t)&&t>0?t:0}catch{return 0}}
function writeActivity(id,t){try{localStorage.setItem(activityKey(id),String(t))}catch{}}
async function expireSession(){if(endingSession)return;endingSession=true;try{selections.clear();pendingDraft=[];amounts={};slipMode='simple';keepSelection=false;saveDraft();const {error}=await client.auth.signOut({scope:'local'});if(error)throw error;await updateAccount(null);$('generalModal').close();toast('Sesión cerrada','Por seguridad, vuelve a iniciar sesión.')}catch(e){console.error(e);toast('No se pudo cerrar la sesión','Comprueba tu conexión y cierra sesión manualmente.')}finally{endingSession=false}}
function checkIdle(){if(!currentUser||endingSession)return false;const t=Math.max(lastActivity,readActivity(currentUser.id));if(Date.now()-t>=IDLE_MS){expireSession();return true}return false}
function markActivity(){if(!currentUser||document.hidden||checkIdle())return;lastActivity=Date.now();if(lastActivity-lastWrite>5000){writeActivity(currentUser.id,lastActivity);lastWrite=lastActivity}}
for(const event of ['pointerdown','keydown','scroll','touchstart'])window.addEventListener(event,markActivity,{passive:true});
window.addEventListener('focus',checkIdle);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkIdle()});
setInterval(checkIdle,15000);
async function handleSession(event,session){if(endingSession&&session)return;if(session?.user){const id=session.user.id,t=readActivity(id);const fresh=event==='PASSWORD_RECOVERY'||(event==='SIGNED_IN'&&(!t||Date.now()-Number(new Date(session.user.last_sign_in_at||0))<60000));if(!fresh&&t&&Date.now()-t>=IDLE_MS){await expireSession();return}if(currentUser?.id!==id||fresh){lastActivity=fresh?Date.now():(t||Date.now());writeActivity(id,lastActivity);lastWrite=lastActivity}}await updateAccount(session);if(event==='PASSWORD_RECOVERY')newPassword()}

const jump=document.getElementById("leagueJumpFloating");
if(jump&&"IntersectionObserver" in window){const refreshJump=()=>{const r=document.querySelector(".sidebar").getBoundingClientRect();jump.hidden=window.innerWidth>900||r.bottom>document.querySelector("header").getBoundingClientRect().bottom;};window.addEventListener("scroll",refreshJump,{passive:true});window.addEventListener("resize",refreshJump);refreshJump();}

let feedBusy=false;
async function refreshFeed(){if(feedBusy)return;feedBusy=true;try{const signature=m=>JSON.stringify(m||null);const id=path().split('?matchId=')[1];const previous=signature(matches.find(x=>x.id===id));const ok=await loadSports();if(ok&&!feedLoaded){feedLoaded=true;restoreDraft();}if(ok){pruneSelections();await refreshPoints();await refreshActiveBonus();}const tag=document.getElementById('feedStatus');if(tag)tag.textContent=ok?(feedError||(matches.length?(secondaryStatus==='unavailable'?'Actualización parcial':''):'Sin encuentros importados')):(feedError||'Fuente no disponible');render();if(ok&&$('generalModal').open&&$('generalBody').querySelector('.slipmodes')&&!$('generalBody').contains(document.activeElement))general('<h2>Mi talón</h2>'+slip());if(ok&&id&&$('matchModal').open){const m=matches.find(x=>x.id===id);if(m&&previous!==signature(m)&&!$('matchBody').contains(document.activeElement)){const tab=$('matchBody').querySelector('[data-tab].active')?.dataset.tab;const top=$('matchModal').scrollTop;const bodyTop=$('matchBody').scrollTop;const openMarkets=[...$('matchBody').querySelectorAll('.forecast-extra details')].map(x=>x.open);detail(m);$('matchBody').querySelectorAll('.forecast-extra details').forEach((x,i)=>{if(i<openMarkets.length)x.open=openMarkets[i]});if(tab&&tab!=='Resumen'){$('matchBody').querySelectorAll('[data-tab]').forEach(b=>{const active=b.dataset.tab===tab;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));});$('tabContent').innerHTML=detailContent(m,tab);}$('matchModal').scrollTop=top;$('matchBody').scrollTop=bodyTop;}}}finally{feedBusy=false}}
refreshFeed().then(()=>{if(currentUser){const ids=currentUser.user_metadata?.atl_demo_favorites;if(Array.isArray(ids)){for(const id of ids)if(typeof id==='string'&&/^(AF-|MAN-|SS-)/.test(id))fav.add(id);render();}}});
setInterval(()=>{if(!document.hidden){void refreshFeed();void refreshPoints();void refreshActiveBonus();}},60000);

setInterval(()=>{if(document.hidden)return;let changed=false;const before=selections.size;pruneSelections();if(before!==selections.size)changed=true;for(const m of matches){const next=visibleStatus(m);if(next!==m.status){m.status=next;changed=true}}if(changed){render();if($('generalModal').open&&$('generalBody').querySelector('.slipmodes'))general('<h2>Mi talón</h2>'+slip());if($('matchModal').open){const m=matches.find(x=>x.id===path().split('?matchId=')[1]);if(m){const tab=$('matchBody').querySelector('[data-tab].active')?.dataset.tab;detail(m);if(tab&&tab!=='Resumen'){$('matchBody').querySelectorAll('[data-tab]').forEach(b=>b.classList.toggle('active',b.dataset.tab===tab));$('tabContent').innerHTML=detailContent(m,tab)}}}}},1000);
// --- [FIN BLOQUE 7: INACTIVIDAD Y ACTUALIZACIÓN PERIÓDICA DE FEED / SALDO] ---

// --- [BLOQUE 8: NAVEGACION, PROXIMOS, OCULTAR LUPA/FAV SIN SESION Y CARRUSEL PROMOS] ---
document.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.id === 'promoPrev') {
    promoIndex = (promoIndex - 1 + PROMO_SLIDES.length) % PROMO_SLIDES.length;
    renderPromoCarousel();
  } else if (b.id === 'promoNext') {
    promoIndex = (promoIndex + 1) % PROMO_SLIDES.length;
    renderPromoCarousel();
  } else if (b.dataset.promoDot != null) {
    promoIndex = Number(b.dataset.promoDot) || 0;
    renderPromoCarousel();
  } else if ('promoCta' in b.dataset) {
    const item = PROMO_SLIDES[promoIndex % PROMO_SLIDES.length];
    if (item?.action) item.action();
  }
});

applyPunto1ViewState();
// --- [FIN BLOQUE 8: NAVEGACION, PROXIMOS, OCULTAR LUPA/FAV SIN SESION Y CARRUSEL PROMOS] ---