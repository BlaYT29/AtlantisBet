import {referenceValues,serverValues} from './catalog-v39b.mjs?v=845';
export function registrationTarget(m,now=Date.now(),inFeed=false){
 const kickoff=+new Date(m?.date);if(m?.status!=='scheduled'||!(kickoff>now))return null;
 const id=String(m.id||'');
 if(!inFeed&&m.source==='sportscore'&&/^SS-[a-z0-9]+$/i.test(id)&&/^[a-z0-9][a-z0-9-]{0,199}$/i.test(m.ssSlug||''))return {kind:'sportscore',providerId:id.slice(3),slug:m.ssSlug,kickoff:new Date(kickoff).toISOString()};
 const oddsId=m.oddsCatalogId||(id.startsWith('OD-')?id.slice(3):'');
 if((!inFeed||m.referenceOdds)&&/^[A-Za-z0-9_-]{1,128}$/.test(oddsId)&&(!inFeed||(!m.oddsApiId&&!m.linkedOddsProvider)))return {kind:'odds',providerId:oddsId,kickoff:new Date(kickoff).toISOString()};
 return null;
}
export function adminQuoteDisplay(m,od,now=Date.now()){
 const active=serverValues(m,now);if(active)return {values:active,label:m.serverQuoteV41.source+' · vigente'};
 const refs=referenceValues(m,now);if(refs)return {values:refs,label:'The Odds API · pendiente de vínculo'};
 const saved=od?[od.home,od.draw,od.away]:null;
 if(saved&&saved.some(v=>v!=null&&v!==''))return {values:saved,label:'Guardadas · no verificadas como vigentes'};
 return {values:null,label:''};
}
