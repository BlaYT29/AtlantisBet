import {liveSnapshot,canUseLive,secondaryFinalSnapshot,canShowSecondaryFinal} from './live-score.mjs?v=770';
import {marketReferences} from './sportscore-references.mjs?v=690';
// Sports information only. No monetary operations or price feeds.
import {sourceUrl,responseMatches,matchPhase,compareCoverage,mergeRows,matchSlug,teamMatches,teamKey,competitionKey,competitionTitle,leagueCountry} from './secondary-source.js?v=740';
const countries={chile:'cl',argentina:'ar',brazil:'br',brasil:'br',colombia:'co',peru:'pe',uruguay:'uy',paraguay:'py',ecuador:'ec',bolivia:'bo',venezuela:'ve',england:'en',spain:'es',espana:'es',italy:'it',germany:'de',france:'fr'};
const norm=x=>String(x??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
const name=x=>typeof x==='string'?x:typeof x?.name==='string'?x.name:'';
export const sportsConfig=Object.freeze({sportScoreEnabled:true, datedFixturesExperimental:true});
const southAmerica=new Set(['cl','ar','br','co','pe','uy','py','ec','bo','ve']);
const domestic={
 en:/^(?:(?:english|england) )?(?:premier league|fa cup|(?:efl |carabao |football )?league cup|(?:fa )?community shield)$/,
 es:/^(?:(?:spanish|spain) )?(?:la ?liga(?: ea sports)?|primera division|copa del rey|(?:spanish )?super cup|supercopa(?: de espana)?)$/,
 de:/^(?:(?:german|germany) )?(?:bundesliga|dfb pokal|dfb cup|german cup|super cup|supercup|dfl supercup)$/,
 it:/^(?:(?:italian|italy) )?(?:serie a(?: enilive)?|coppa italia|italian cup|supercoppa(?: italiana)?|super cup)$/,
 fr:/^(?:(?:french|france) )?(?:ligue 1(?: mcdonald's)?|coupe de france|french cup|trophee des champions|super cup)$/
};
function scopeLeague(m){
 const c=norm(name(m?.country)||name(m?.country_name)||m?.country_slug),key=countries[c];
 const titles=[name(m?.competition),m?.competition_slug].filter(Boolean).map(x=>norm(x).replace(/[-_]+/g,' ').replace(/\s+/g,' '));
 const any=re=>titles.some(t=>re.test(t));
 if(any(/^(?:(?:copa|conmebol) )?libertadores(?: |$)/))return 'lib';
 if(any(/^(?:(?:copa|conmebol) )?sudamericana(?: |$)/))return 'sud';
 if(any(/^(?:conmebol )?recopa(?: sudamericana)?$/))return 'rec';
 if(any(/^uefa champions league(?: |$)/))return 'ucl';
 if(any(/^uefa europa league(?: |$)/))return 'uel';
 if(any(/^uefa (?:europa )?conference league(?: |$)/))return 'uecl';
 if(any(/^uefa super cup$|^uefa nations league(?: |$)|^uefa euro(?:pean championship)?$|^eurocopa$|^(?:conmebol )?copa america$|^(?:fifa )?(?:club )?world cup$|^(?:fifa )?intercontinental cup$|^world cup qualification conmebol$|^fifa world cup qualification \(conmebol\)$/))return 'intl';
 if((!c||['europe','international','world'].includes(c))&&any(/^champions league$/))return 'ucl';
 if((!c||['europe','international','world'].includes(c))&&any(/^europa league$/))return 'uel';
 if((!c||['europe','international','world'].includes(c))&&any(/^(?:europa )?conference league$/))return 'uecl';
 return southAmerica.has(key)?key:domestic[key]&&any(domestic[key])?key:null;
}
export const catalogEligible=m=>!!scopeLeague(m);
const scoreValue=x=>x!==null&&x!==undefined&&/^\d+$/.test(String(x));
const logo=x=>{try{const u=new URL(x);return u.protocol==='https:'&&u.hostname==='img.thesports.com'?u.href:'';}catch{return '';}};
const dayFormatter=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Santiago',year:'numeric',month:'2-digit',day:'2-digit'});
export const chileDay=x=>dayFormatter.format(new Date(x));
export const inFourDays=(date,now=Date.now())=>{const day=chileDay(date),start=chileDay(now),end=new Date(Date.parse(start+'T00:00:00Z')+3*86400000).toISOString().slice(0,10);return day>=start&&day<=end;};
export function utcDays(now=Date.now()){const start=Date.parse(chileDay(now)+'T00:00:00Z');return Array.from({length:5},(_,i)=>new Date(start+i*86400000).toISOString().slice(0,10));}
export function normalizeScore(m,now=Date.now(),linkFinished=false){
 const comp=name(m.competition), c=norm(name(m.country)||name(m.country_name)), nc=norm(comp);
 const league=scopeLeague(m);
 const phase=matchPhase(m,now),date=new Date(m.time||m.date||'');
 const home=name(m.home_team??m.home),away=name(m.away_team??m.away);
 const id=typeof m.url==='string'?m.url.match(/^\/football\/match\/[a-z0-9-]+\/([a-z0-9]+)\/?$/i)?.[1]:null;
 if(!league||!comp||!home||!away||!id||!Number.isFinite(+date)||!['upcoming','live',...(linkFinished?['finished']:[])].includes(phase))return null;
 if(phase==='upcoming'&&!inFourDays(date,now)||phase==='live'&&(+date>now||now-date>8*3600000))return null;
 if(phase==='finished'&&(now-date>14*86400000||+date>now||!scoreValue(m.home_score)||!scoreValue(m.away_score)))return null;
 const score=['live','finished'].includes(phase)&&scoreValue(m.home_score)&&scoreValue(m.away_score)?`${m.home_score} – ${m.away_score}`:'—';
 return {source:'sportscore',id:'SS-'+id,league,competition:competitionTitle(comp,c),competitionId:'SS-'+league+'-'+norm(comp),home,away,homeLogo:logo(m.home_logo),awayLogo:logo(m.away_logo),competitionLogo:logo(m.competition_logo),status:phase==='live'?'live':phase==='finished'?'finished':'scheduled',date,score,elapsed:phase==='live'&&scoreValue(m.live_minute)?Number(m.live_minute):null,details:{},ssSlug:matchSlug(m)};
}
function pairingKey(s){
 return norm(s)
  .replace(/\s+-\s+[a-z]{2,3}$/i,'')
  .split('/')[0]
  .replace(/\b(fc|cf|sc|cd|ca|se|cr|ec|es|saf|sad|club|deportes|deportivo|atletico|u20|u19|u21|u23|sub20|sub19|youth|reserve|reserves|jong|b|ii|women|fem|w|ce|rj|sp|mg|rs|pr|ba)\b/g,' ')
  .replace(/[^a-z0-9]+/g,'')
  .trim();
}
export function combineSports(primary,rows,now=Date.now()){
 const candidates=mergeRows([],rows).map(raw=>({raw,match:normalizeScore(raw,now,true)})).filter(x=>x.match);
 primary=primary.map(m=>{const title=competitionTitle(m.competition,leagueCountry(m.league));return title&&title!==m.competition?{...m,competition:title}:m;});
 const result=[...primary], seen=new Set(primary.map(x=>x.id));
 const comparisons=compareCoverage(primary,candidates.map(x=>x.raw));
 for(let i=0;i<candidates.length;i++){
  const {match:m}=candidates[i];const comparison=comparisons[i];if(comparison.status==='coincidencia'){const original=comparison.candidates[0];const at=result.indexOf(original);if(at>=0&&m.ssSlug)result[at]={...original,ssSlug:m.ssSlug,...(m.status==='live'&&canUseLive({...original,ssSlug:m.ssSlug},liveSnapshot(candidates[i].raw),now)?{status:'live',score:m.score,elapsed:m.elapsed,secondaryLive:true}: {}),...(m.status==='finished'&&canShowSecondaryFinal({...original,ssSlug:m.ssSlug},secondaryFinalSnapshot(candidates[i].raw),now)?{secondaryFinal:secondaryFinalSnapshot(candidates[i].raw)}:{})};continue;}if(comparison.status!=='sin coincidencia'||seen.has(m.id))continue;
  const hM=pairingKey(m.home),aM=pairingKey(m.away);
  const dupIdx=result.findIndex(x=>{
   if(x.source==='sportscore')return x.id===m.id;
   const hX=pairingKey(x.home),aX=pairingKey(x.away);
   const samePair=hM&&aM&&hX&&aX&&((hX===hM&&aX===aM)||(hX===aM&&aX===hM));
   const closeTime=Math.abs(+x.date-+m.date)<=3*3600000;
   return samePair&&closeTime;
  });
  if(dupIdx>=0){
   const existing=result[dupIdx];
   if(existing.source==='api'&&m.ssSlug&&!existing.ssSlug){
    result[dupIdx]={...existing,ssSlug:m.ssSlug};
   }
   continue;
  }
  // Keep primary competition grouping when the title matches unambiguously.
  const ids=new Set(primary.filter(x=>x.league===m.league&&competitionKey(x.competition,leagueCountry(m.league))===competitionKey(m.competition,leagueCountry(m.league))).map(x=>x.competitionId));
  if(ids.size===1){m.competitionId=[...ids][0];m.competition=primary.find(x=>x.competitionId===m.competitionId&&x.league===m.league).competition;}
  if(!ids.size){const peer=result.find(x=>x.source==='sportscore'&&x.league===m.league&&competitionKey(x.competition,leagueCountry(m.league))===competitionKey(m.competition,leagueCountry(m.league)));if(peer){m.competitionId=peer.competitionId;m.competition=peer.competition;}}
  seen.add(m.id);result.push(m);
 }
 return result.sort((a,b)=>+a.date-+b.date);
}
let cache=null,lastAttempt=0,datedCache=null,datedAttempt=0;
let teamAttempt=0,teamReceived=0,teamRows=[],teamCursor=0,teamPool=new Set();
export function teamSlugs(rows){return [...new Set(rows.filter(catalogEligible).flatMap(m=>[m.home_slug,m.away_slug]).filter(x=>typeof x==='string'&&/^[a-z0-9][a-z0-9-]{0,199}$/i.test(x)))];}
async function supplementTeams(recent,now,fetcher){
 for(const slug of teamSlugs(recent||[]))teamPool.add(slug);
 while(teamPool.size>120)teamPool.delete(teamPool.values().next().value);
 if(!teamPool.size||teamAttempt&&now-teamAttempt<900000)return now-teamReceived<1800000?teamRows.filter(x=>normalizeScore(x,now,true)):[];
 teamAttempt=now;const pool=[...teamPool],batch=Array.from({length:Math.min(6,pool.length)},(_,i)=>pool[(teamCursor+i)%pool.length]);teamCursor=(teamCursor+batch.length)%pool.length;
 const responses=await Promise.allSettled(batch.map(async slug=>teamMatches(await getJSON(sourceUrl('team',slug,30),fetcher))));
 const good=responses.filter(r=>r.status==='fulfilled');if(good.length){teamRows=mergeRows(now-teamReceived<1800000?teamRows:[],good.flatMap(r=>r.value)).filter(x=>normalizeScore(x,now,true));teamReceived=now;}return now-teamReceived<1800000?teamRows:[];
}
async function getJSON(url,fetcher){const res=await fetcher(url,{credentials:'omit',redirect:'error',signal:AbortSignal.timeout(8000)});if(!res.ok)throw Error('HTTP '+res.status);return res.json();}
export function datedRows(p){if(Array.isArray(p?.fixtures))return p.fixtures.filter(x=>x&&typeof x==='object'&&!Array.isArray(x));return responseMatches(p);}
export function dateURL(day,status='upcoming'){if(!/^\d{4}-\d{2}-\d{2}$/.test(day))throw Error('Fecha inválida');if(!['upcoming','finished'].includes(status))throw Error('Estado inválido');const q=new URLSearchParams({sport:'football',date:day,status});return 'https://sportscore.com/api/v1/fixtures/?'+q;}
export async function supplementaryScores(now=Date.now(),fetcher=fetch){
 if(!sportsConfig.sportScoreEnabled)return {rows:[],status:'disabled'};
 if(lastAttempt&&now-lastAttempt<60000)return cache&&now-cache.at<300000?{...cache,status:'cached'}:{rows:[],status:'unavailable'};
 lastAttempt=now;let recent=null;
 try{recent=responseMatches(await getJSON(sourceUrl('matches','',50),fetcher));}catch{}
 const days=utcDays(now),key=days[0];
 const historyDays=Array.from({length:15},(_,i)=>new Date(now-i*86400000).toISOString().slice(0,10));
 const requests=[...days.map(day=>[day,'upcoming']),...historyDays.map(day=>[day,'finished'])];
 if(sportsConfig.datedFixturesExperimental&&(!datedAttempt||now-datedAttempt>=900000||datedCache?.key!==key&&now-datedAttempt>=60000)){
  datedAttempt=now;const responses=await Promise.allSettled(requests.map(async ([day,status])=>datedRows(await getJSON(dateURL(day,status),fetcher)).filter(x=>catalogEligible(x)&&normalizeScore(x,now,true))));
  const ok=responses.filter(x=>x.status==='fulfilled');const old=datedCache?.key===key?datedCache.rows:[];datedCache={key,rows:ok.length===requests.length?mergeRows([],ok.flatMap(x=>x.value)):mergeRows(old,ok.flatMap(x=>x.value)),ok:ok.length,total:requests.length,at:now};
 }
 const dated=datedCache?.key===key&&now-datedCache.at<1800000?datedCache:null;
 if(recent===null&&!dated?.ok)return cache&&now-cache.at<300000?{...cache,status:'cached'}:{rows:[],status:'unavailable',dated:dated?{ok:dated.ok,total:dated.total}:null};
 const extra=await supplementTeams(recent,now,fetcher);const rows=mergeRows(mergeRows(dated?.rows||[],extra),(recent||[]).filter(x=>catalogEligible(x)&&normalizeScore(x,now,true)));cache={rows,at:now,dated:dated?{ok:dated.ok,total:dated.total}:null};return {...cache,status:'ok'};
}
const detailCache=new Map();
const statMap={'Ball Possession':'Ball Possession','Shots on Target':'Shots on Goal','Shots off Target':'Shots off Goal','Corners':'Corner Kicks','Yellow Cards':'Yellow Cards','Red Cards':'Red Cards','Fouls':'Fouls','Attacks':'Attacks','Dangerous Attacks':'Dangerous Attacks'};
export function mapSportsDetails(payload,m){const d=payload?.match;if(!d||!m.ssSlug||matchSlug(d)!==m.ssSlug||teamKey(name(d.home_team??d.home),leagueCountry(m.league))!==teamKey(m.home,leagueCountry(m.league))||teamKey(name(d.away_team??d.away),leagueCountry(m.league))!==teamKey(m.away,leagueCountry(m.league))||!Number.isFinite(Date.parse(d.time))||Math.abs(Date.parse(d.time)-+m.date)>15*60000)return null;const statistics=['home','away'].map((side,i)=>({team:{id:m[side+'Id']??m.id+'-'+side},statistics:(Array.isArray(d.stats)?d.stats:[]).filter(x=>statMap[x?.label||x?.type||x?.name]&&x[side]!=null&&/^\d+(?:\.\d+)?%?$/.test(String(x[side]))).map(x=>({type:statMap[x.label||x.type||x.name],value:String(x[side])+((x.suffix==='%'&&!String(x[side]).endsWith('%'))?'%':'')}))}));
 const events=(Array.isArray(d.incidents)?d.incidents:[]).filter(x=>x&&/^\d+$/.test(String(x.time))).map(x=>({time:{elapsed:Number(x.time)},type:({Goal:'Goal','Yellow card':'Card','Red card':'Card',Substitution:'subst'})[x.type]||'Evento',detail:({'Yellow card':'Yellow Card','Red card':'Red Card',Goal:'Normal Goal',Substitution:'Substitution 1'})[x.type]||'',team:{name:typeof x.team==='string'?x.team:''},player:{name:name(x.player)||name(x.player_in)}}));
 const lineups=['home','away'].filter(side=>Array.isArray(d.lineups?.[side+'_xi'])&&d.lineups[side+'_xi'].length).map(side=>({team:{name:m[side]},formation:name(d.lineups[side+'_formation']),startXI:d.lineups[side+'_xi'].map(x=>({player:{name:name(x?.name),number:x?.number??x?.shirt_number??''}}))}));return {statistics,events,lineups};}
export async function sportsDetail(m,now=Date.now(),fetcher=fetch){if(!m?.ssSlug||!sportsConfig.sportScoreEnabled)return null;const key=JSON.stringify([m.ssSlug,m.id,m.home,m.away,+m.date]);const old=detailCache.get(key);if(old&&now-old.at<60000)return old.promise;const promise=(async()=>{try{const raw=await getJSON(sourceUrl('match',m.ssSlug),fetcher);const d=mapSportsDetails(raw,m);return d?{details:d,at:now,references:marketReferences(raw,now),live:liveSnapshot(raw.match),final:secondaryFinalSnapshot(raw.match)}:null;}catch{return null;}})();detailCache.set(key,{at:now,promise});if(detailCache.size>100)detailCache.delete(detailCache.keys().next().value);return promise;}
