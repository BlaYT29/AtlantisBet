import {displayTeam, textKey} from './catalog-names-v40.mjs?v=846';
const countries={chile:'cl',argentina:'ar',brazil:'br',brasil:'br',colombia:'co',peru:'pe',uruguay:'uy',bolivia:'bo',england:'en',inglaterra:'en',spain:'es',espana:'es',italy:'it',italia:'it',germany:'de',alemania:'de',france:'fr',francia:'fr'};
const leagues={39:'en',140:'es',135:'it',78:'de',61:'fr',265:'cl',128:'ar',71:'br',72:'br'};
const allowed=new Set(Object.values(countries));
const key=(country,team)=>allowed.has(country)&&team?country+'|'+textKey(displayTeam(team)):'';
const logo=x=>{try{const u=new URL(x);return u.protocol==='https:'&&['img.thesports.com','media.api-sports.io'].includes(u.hostname)&&!u.username&&!u.password?u.href:'';}catch{return '';}};
// Do not reuse logos between countries or across reserve/youth categories, or if source images conflict.
export function enrichTeamLogos(matches,stored=[],secondary=[]){
 const map=new Map();
 function add(country,team,value){const k=key(country,team),u=logo(value);if(!k||!u)return;const a=map.get(k)||new Set();a.add(u);map.set(k,a);}
 for(const r of stored||[]){const c=textKey(r.country);add(countries[c]||(allowed.has(c)?c:leagues[r.league_id]),r.team_name,r.logo);}
 for(const m of [...matches,...secondary]){for(const side of ['home','away'])add(m.league,m[side],m[side+'Logo']);}
 for(const m of matches){for(const side of ['home','away']){if(m[side+'Logo'])continue;const urls=map.get(key(m.league,m[side]));if(urls?.size===1)m[side+'Logo']=[...urls][0];}}
 return matches;
}
