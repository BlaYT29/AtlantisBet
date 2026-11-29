// Pre-match sports forecast calculator only. No wallet, payment, wager or settlement.
const groupNames={btts:'Ambos equipos anotan',goals:'Total de goles',double:'Doble oportunidad'};
const dc={'Home/Draw':'Local o empate','Draw/Home':'Local o empate','Home/Away':'Local o visita','Away/Home':'Local o visita','Draw/Away':'Empate o visita','Away/Draw':'Empate o visita'};
export function extraForecasts(row,fixture,now=Date.now()){
 const at=Date.parse(row?.provider_updated_at||'');
 if(fixture?.source!=='api'||fixture.status!=='scheduled'||!(+new Date(fixture.date)>now)||!Number.isFinite(at)||at<=now-86400000||at>now+300000)return [];
 const books=Array.isArray(row?.bookmakers)?row.bookmakers.filter(b=>b&&typeof b==='object'&&Array.isArray(b.markets)):[];
 const output=[];
 for(const [group,name] of Object.entries({btts:'Both Teams Score',goals:'Goals Over/Under',double:'Double Chance'})){
  const ordered=[...books].sort((a,b)=>(b.name===fixture.bookmaker)-(a.name===fixture.bookmaker)||Number(a.id)-Number(b.id));
  for(const book of ordered){const market=book.markets.find(x=>x?.name===name);if(!market||!Array.isArray(market.values))continue;
   const values=[];const seen=new Set();
   for(const value of market.values){const factor=Number(value?.odd),raw=String(value?.value??'');if(!Number.isFinite(factor)||factor<=1||factor>10000)continue;let key,title,choice;
    if(group==='btts'&&['Yes','No'].includes(raw)){choice=raw==='Yes'?'yes':'no';key='btts-'+choice;title=raw==='Yes'?'Sí':'No';}
    if(group==='goals'){const m=raw.match(/^(Over|Under) ([0-9]+\.5)$/);if(m&&Number(m[2])<=10.5){choice=m[1].toLowerCase()+'-'+m[2];key='goals-'+choice;title=(m[1]==='Over'?'Más de ':'Menos de ')+m[2].replace('.',',');}}
    if(group==='double'&&dc[raw]){choice=raw.includes('Home')&&raw.includes('Draw')?'1x':raw.includes('Away')&&raw.includes('Draw')?'x2':'12';key='double-'+choice;title=dc[raw];}
    if(!key||seen.has(key))continue;seen.add(key);values.push({key,title,group,groupName:groupNames[group],choice,factor,source:book.name});
   }
   if(values.length){output.push(...values);break;}
  }
 }
 return output;
}
export function combinedExtra(m,now=Date.now()){
 if(!m||m.source!=='api'||m.status!=='scheduled'||!(+new Date(m.date)>now)||m.secondaryFinal||m.secondaryLive)return [];
 const at=Date.parse(m.extraAt),out=new Map();if(at>now-86400000&&at<=now+300000)for(const x of m.extraForecasts||[])out.set(x.key,x);
 for(const r of [...(m.serverExtra||[])].sort((a,b)=>(a.source==='SportScore'?0:1)-(b.source==='SportScore'?0:1))){
  const k=r.market_key,factor=Number(r.factor);if(out.has(k)||!validForecastKey(k)||typeof k!=='string'||!['SportScore','The Odds API'].includes(r.source)||Date.parse(r.kickoff)!==+m.date||!(Date.parse(r.expires_at)>now)||!(Date.parse(r.provider_at)<=now+60000)||!(factor>1&&factor<=10000))continue;
  const group=k.split('-')[0],choice=k.slice(group.length+1);let title;if(group==='goals')title=(choice.startsWith('over-')?'Más de ':'Menos de ')+choice.split('-')[1].replace('.',',');if(group==='btts')title=choice==='yes'?'Sí':'No';if(group==='double')title=({ '1x':'Local o empate',x2:'Empate o visita',12:'Local o visita'})[choice];if(title)out.set(k,{key:k,title,group,groupName:groupNames[group],choice,factor,source:r.source});
 }return [...out.values()];
}
export function forecastFor(m,key,now=Date.now()){return combinedExtra(m,now).find(x=>x.key===key);}
export function validForecastKey(k){return [0,1,2].includes(k)||typeof k==='string'&&/^(btts-(yes|no)|goals-(over|under)-([0-9]|10)\.5|double-(1x|x2|12))$/.test(k);}
export function forecastCorrect(key,h,a){if(!Number.isSafeInteger(h)||!Number.isSafeInteger(a)||h<0||a<0)return null;if(key==='btts-yes')return h>0&&a>0;if(key==='btts-no')return h===0||a===0;if(key==='double-1x')return h>=a;if(key==='double-x2')return a>=h;if(key==='double-12')return h!==a;const m=String(key).match(/^goals-(over|under)-([0-9]|10)\.5$/);if(!m)return null;const threshold=Number(m[2])+0.5;return m[1]==='over'?h+a>threshold:h+a<threshold;}
