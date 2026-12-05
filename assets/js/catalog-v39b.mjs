import { uniqueByIdentity } from './catalog-identity-v42.mjs?v=842';
import { displayTeam, displayCompetition } from './catalog-names-v40.mjs?v=845';
// Catalog information only. Exact, oriented identity; never strip age/gender/category.
export const textKey=x=>String(x??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/\s+/g,' ');
// Explicit aliases, scoped to country. Never remove generic club, age or gender tokens.
const comps={
 es:{'la liga':'laliga','laliga':'laliga','primera division':'laliga','spanish la liga':'laliga'},
 en:{'english premier league':'premier league'},
 ar:{'liga profesional argentina':'primera division','liga profesional de futbol':'primera division','liga profesional':'primera division','argentine primera division':'primera division','argentina primera division':'primera division','argentina division 1':'primera division','argentine reserve league':'reserva','argentina reserve league':'reserva','argentine reserva':'reserva','reserva de argentina':'reserva','argentine youth league':'juvenil','argentine juvenil liga':'juvenil'},
 cl:{'chilean primera division':'primera division','chilean primera division a':'primera division'},
 br:{'brasileirao serie a':'serie a','brazilian serie a':'serie a','brasileirao serie b':'serie b'},
 it:{'italian serie a':'serie a'},de:{'german bundesliga':'bundesliga'},fr:{'french ligue 1':'ligue 1','french ligue one':'ligue 1'},
 lib:{'copa libertadores':'libertadores','conmebol libertadores':'libertadores'}
};
const aliases={ar:{'ca rosario central':'rosario central','club atletico rosario central':'rosario central','c a rosario central':'rosario central','ca boca juniors':'boca juniors','club atletico boca juniors':'boca juniors','ca river plate':'river plate','club atletico river plate':'river plate','ca independiente':'independiente','club atletico independiente':'independiente'}};
const teamKey=(name,country)=>{const k=textKey(name);const normalized=aliases[country]?.[k]||k;return country==='lib'||country==='intl'?normalized:textKey(displayTeam(normalized));};
// Only map explicitly recognized national divisions to one display group.
const canonicalGroups={cl:['primera division'],ar:['primera division','primera nacional'],en:['premier league'],es:['laliga','segunda division','primera federacion'],it:['serie a','primavera 1'],fr:['ligue 1'],de:['bundesliga'],pe:['liga 1'],uy:['copa uruguay'],co:['primera a']};
export function canonicalCompetitionId(m){
 const country=String(m?.league??'');const key=textKey(displayCompetition(m?.competition));
 return canonicalGroups[country]?.includes(key)?'ATL-COMP-'+country+'-'+key.replace(/ /g,'-'):'';
}
export function normalizeDisplayCompetition(m){
 const id=canonicalCompetitionId(m);if(!id)return m;
 return {...m,providerCompetitionId:m.providerCompetitionId??m.competitionId,competition:displayCompetition(m.competition),competitionId:id};
}
// Display only: tolerate seconds within the same minute in recognized divisions.
// Never use this key for registering tickets, linking providers or settling results.
export function displayIdentityKey(m){
 const exact=identityKey(m);if(!exact||!canonicalCompetitionId(m))return exact;
 const parts=JSON.parse(exact);parts[4]=Math.floor(parts[4]/60000);return JSON.stringify(parts);
}
export function identityKey(m){const country=String(m?.league??''),comp=textKey(displayCompetition(m?.competition)),h=teamKey(m?.home,country),a=teamKey(m?.away,country),at=+new Date(m?.date);if(!country||country==='intl'||!comp||!h||!a||!Number.isFinite(at))return '';return JSON.stringify([country,comps[country]?.[comp]||comp,h,a,at]);}
// Preserve the existing object and its ID: do not transplant quotes, scores or tickets.
export function uniqueCatalog(list,priority=m=>m.informationalOnly?0:1){
 const seenIds=new Set(),seenKeys=new Set(),out=[];
 for(const m of uniqueByIdentity(list,priority).sort((a,b)=>priority(b)-priority(a))){const key=displayIdentityKey(m);if(seenIds.has(m.id)||(key&&seenKeys.has(key)))continue;seenIds.add(m.id);if(key)seenKeys.add(key);out.push(m);}
 return out.sort((a,b)=>+a.date-+b.date);
}
export function normalizeImported(r,now=Date.now()){
 const date=new Date(r?.kickoff);if(!/^[A-Za-z0-9_-]{1,128}$/.test(r?.provider_id||'')||!['cl','ar','br','es','en','it','de','fr','lib'].includes(r.country_key)||!(+date>now)||!r.home_team||!r.away_team||!r.competition)return null;
 return {oddsCatalogId:r.provider_id,referenceOdds: validCatalogOdds(r,now),id:'OD-'+r.provider_id,source:'odds-catalog',calendarOnly:true,informationalOnly:true,league:r.country_key,competition:r.competition,competitionId:'OD-'+r.country_key+'-'+r.competition,home:r.home_team,away:r.away_team,status:'scheduled',date,score:'—',updated:r.imported_at,details:{}};
}
export function validCatalogOdds(r,now=Date.now()){
 const values=[r?.reference_home,r?.reference_draw,r?.reference_away].map(Number),at=Date.parse(r?.reference_at),kickoff=Date.parse(r?.kickoff);
 if(!values.every(v=>Number.isFinite(v)&&v>1&&v<=10000)||!Number.isFinite(at)||at>now+60000||now-at>=86400000||!(kickoff>now))return null;
 return {values,source:'The Odds API',at:new Date(at).toISOString(),expiresAt:new Date(Math.min(at+86400000,kickoff)).toISOString()};
}
// Reference data is NOT used to place tickets. Keep source IDs and original objects.
export function addImported(existing,rows,now=Date.now()){
 const out=[...existing],ids=new Map(existing.map(x=>[x.id,x]));
 for(const row of rows||[]){const m=normalizeImported(row,now);if(!m)continue;
   const k=identityKey(m), candidates=k?out.filter(x=>identityKey(x)===k):[];
   const exact=ids.get(m.id);
   if(exact){if(m.referenceOdds)exact.referenceOdds=m.referenceOdds;exact.oddsCatalogId=row.provider_id;continue;}
   if(candidates.length===1){if(m.referenceOdds)candidates[0].referenceOdds=m.referenceOdds;candidates[0].oddsCatalogId=row.provider_id;continue;}
   if(candidates.length>1)continue; // ambiguous; do not attach values or create a third row
   ids.set(m.id,m);out.push(m);
 }
 return out;
}
export function referenceValues(m,now=Date.now()){
 const q=m?.referenceOdds;
 return q&&Date.parse(q.expiresAt)>now&&+new Date(m.date)>now&&m.status==='scheduled'?q.values:null;
}
export function matchSourceLabel(m){if(m?.source==='manual')return 'Registro manual';if(m?.sportScoreFixtureId&&m?.oddsApiId)return 'SportScore · vinculado con The Odds API';if(m?.oddsApiId)return 'The Odds API · registro vinculado';if(m?.source==='odds-catalog')return 'Calendario de The Odds API';if(m?.source==='sportscore'||m?.secondaryLive||m?.secondaryFinal)return 'Datos de SportScore';if(m?.sportScoreFixtureId)return 'SportScore · registro vinculado';return 'Datos de API-Football';}

// Only a current server-approved quote can be used by the 1X2 selector.
export function serverValues(m,now=Date.now()){
 const q=m?.serverQuoteV41;
 if(!m||m.informationalOnly||m.status!=='scheduled'||!q||q.fixture_key!==m.id||Date.parse(q.kickoff)!==+new Date(m.date)||+new Date(m.date)<=now||!(Date.parse(q.expires_at)>now))return null;
 const v=[q.home_odd,q.draw_odd,q.away_odd].map(Number);
 return v.every(x=>Number.isFinite(x)&&x>1&&x<=10000)?v:null;
}
