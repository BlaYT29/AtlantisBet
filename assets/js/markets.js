import {esc} from './data.js?v=810';
const names={'Match Winner':'Resultado del partido (1X2)','Both Teams Score':'Ambos equipos anotan','Goals Over/Under':'Total de goles','Correct Score':'Resultado exacto','Double Chance':'Doble oportunidad','Asian Handicap':'Hándicap asiático','First Half Winner':'Resultado del primer tiempo','Second Half Winner':'Resultado del segundo tiempo','Corners Over Under':'Total de córners','Cards Over/Under':'Total de tarjetas','Anytime Goal Scorer':'Goleador en cualquier momento','Draw No Bet':'Empate no válido','Home/Away':'Ganador sin empate','Goals Over/Under First Half':'Total de goles del primer tiempo','Goals Over/Under Second Half':'Total de goles del segundo tiempo','Both Teams Score - First Half':'Ambos anotan en el primer tiempo','Both Teams Score - Second Half':'Ambos anotan en el segundo tiempo'};
const values={'Home':'Local','Draw':'Empate','Away':'Visita','Yes':'Sí','No':'No'};
const translate=v=>values[v]||v.replace(/^Over /,'Más de ').replace(/^Under /,'Menos de ').replace(/Home/g,'Local').replace(/Away/g,'Visita').replace(/Draw/g,'Empate');
// Read-only reference view: group by market, preserve provenance, never combine odds.
export function marketsContent(row,m,now=Date.now()){
 if(!row||m.status!=='scheduled'||+m.date<=now||!(Date.parse(row.provider_updated_at)>now-86400000))return '';
 const books=Array.isArray(row.bookmakers)?row.bookmakers:[];
 const groups=new Map();
 for(const b of books){for(const x of Array.isArray(b.markets)?b.markets:[]){
  const valid=(Array.isArray(x.values)?x.values:[]).filter(v=>Number.isFinite(Number(v.odd))&&Number(v.odd)>1);
  if(!valid.length)continue;
  const key=String(x.id??x.name);if(!groups.has(key))groups.set(key,{name:x.name,offers:[]});
  groups.get(key).offers.push({source:b.name,values:valid});
 }}
 const priority=['Match Winner','Goals Over/Under','Both Teams Score','Double Chance','Correct Score','First Half Winner','Asian Handicap'];
 const rank=n=>priority.includes(n)?priority.indexOf(n):priority.length;
 const sorted=[...groups.values()].filter(g=>names[g.name]).sort((a,b)=>rank(a.name)-rank(b.name));
 const valuesHTML=o=>`<div class="market-values">${o.values.map(v=>`<div><span>${esc(translate(String(v.value)))}</span><b>${Number(v.odd).toFixed(2)}</b></div>`).join('')}</div>`;
 const sections=sorted.map((g,i)=>{const primary=g.offers.find(o=>o.source===m.bookmaker)||g.offers[0];return `<details class="market-section" ${i===0?'open':''}><summary>${esc(names[g.name]||g.name)}</summary>${valuesHTML(primary)}</details>`;}).join('');
 return sections?`<section class="extra-markets"><h3>Mercados prepartido</h3><p class="feed-note">${sorted.length} categorías disponibles · ${esc(new Date(row.provider_updated_at).toLocaleString('es-CL',{timeZone:'America/Santiago'}))}</p><details class="reference-disclosure"><summary>Fuentes de las cuotas informativas</summary><p>Datos externos; no son cuotas de Atlantis.</p><ul>${sorted.map(g=>`<li>${esc(names[g.name])}: ${esc((g.offers.find(o=>o.source===m.bookmaker)||g.offers[0]).source||'Proveedor externo')}</li>`).join('')}</ul></details>${sections}</section>`:'';
}
