import {referenceValues,serverValues} from './catalog-v39b.mjs?v=846';
export function registrationTargets(m,now=Date.now(),inFeed=false){
 const at=+new Date(m?.date);if(m?.status!=='scheduled'||!(at>now))return [];
 const id=String(m.id||''),kickoff=new Date(at).toISOString(),out=[];
 const ssId=m.source==='sportscore'?id:String(m.sportScoreFixtureId||m.pendingSS?.id||'');
 const slug=m.ssSlug||m.pendingSS?.slug||'';
 if((!inFeed||(!m.sportScoreFixtureId&&m.pendingSS))&&/^SS-[a-z0-9]+$/i.test(ssId)&&/^[a-z0-9][a-z0-9-]{0,199}$/i.test(slug))out.push({kind:'sportscore',providerId:ssId.slice(3),slug,kickoff});
 const oddsId=m.oddsCatalogId||(id.startsWith('OD-')?id.slice(3):'');
 if((!inFeed||m.referenceOdds)&&/^[A-Za-z0-9_-]{1,128}$/.test(oddsId)&&(!inFeed||(!m.oddsApiId&&!m.linkedOddsProvider)))out.push({kind:'odds',providerId:oddsId,kickoff});
 return out;
}
export function registrationTarget(m,now=Date.now(),inFeed=false){return registrationTargets(m,now,inFeed)[0]||null;}
export function batchTargets(items,kind){const seen=new Set();return (items||[]).flatMap(item=>(item.registerTargets||[]).filter(t=>t.kind===kind).map(t=>({target:t,title:item.title}))).filter(({target})=>{const k=target.kind+':'+target.providerId;if(seen.has(k))return false;seen.add(k);return true;});}
export function adminQuoteDisplay(m,od,now=Date.now()){
 const active=serverValues(m,now);if(active)return {values:active,label:m.serverQuoteV41.source+' · vigente'};
 const refs=referenceValues(m,now);if(refs)return {values:refs,label:'The Odds API · pendiente de vínculo'};
 const saved=od?[od.home,od.draw,od.away]:null;
 if(saved&&saved.some(v=>v!=null&&v!==''))return {values:saved,label:'Guardadas · no verificadas como vigentes'};
 return {values:null,label:''};
}
