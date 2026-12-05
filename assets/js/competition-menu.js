import {canonicalCompetitionId} from './catalog-v39b.mjs?v=845';
import {displayCompetition} from './catalog-names-v40.mjs?v=845';
import {competitionKey,leagueCountry} from './secondary-source.js?v=740';
export const competitionGroupId=m=>{const canonical=canonicalCompetitionId(m);if(canonical)return canonical;const k=competitionKey(m.competition,leagueCountry(m.league));return ['liga profesional argentina','primera a','segunda division','copa libertadores','copa sudamericana'].includes(k)?'canonical:'+m.league+':'+k:String(m.competitionId||m.competition);};
export function groupCompetitions(rows, leagues){
 const groups=new Map(leagues.map(([key,title])=>[key,{key,title,items:new Map()}]));
 for(const m of rows){const g=groups.get(m.league);if(!g)continue;const id=competitionGroupId(m);const item=g.items.get(id)||{id,title:displayCompetition(m.competition),count:0};item.count++;g.items.set(id,item);}
 return [...groups.values()].filter(g=>g.items.size).map(g=>({...g,items:[...g.items.values()].sort((a,b)=>a.title.localeCompare(b.title,'es'))}));
}
export function visibleStatus(m,now=Date.now()){return m.status==='scheduled'&&+m.date<=now?'unknown':m.status;}
export function preMatchOpen(m,now=Date.now()){return m.status==='scheduled'&&Number.isFinite(+m.date)&&+m.date>now;}
