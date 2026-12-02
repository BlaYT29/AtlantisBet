import {preMatchOpen} from './competition-menu.js';
// Independent display layer: never modifies the primary quote or ticket fields.
export function primaryQuote(m,now=Date.now()){
 const at=Date.parse(m?.quoteAt);return !!m&&preMatchOpen(m,now)&&m.source==='api'&&Array.isArray(m.quotes)&&m.quotes.length===3&&m.quotes.every(v=>Number.isFinite(v)&&v>1&&v<=10000)&&at>now-86400000&&at<=now+300000;
}
export function fallbackReference(m,now=Date.now()){
 if(!m||!preMatchOpen(m,now)||!m.ssSlug||primaryQuote(m,now))return null;
 const ref=m.catalogSSReferences;
 if(!ref||ref.failed||!Number.isFinite(ref.receivedAt)||ref.receivedAt>now||now-ref.receivedAt>300000)return null;
 if(ref.providerAt!=null&&(!Number.isFinite(ref.providerAt)||ref.providerAt>now+60000||now-ref.providerAt>300000))return null;
 const row=ref.groups?.find(g=>g.key==='1x2'&&g.decimal===true)?.rows?.find(r=>r.company&&Array.isArray(r.values)&&r.values.length===3&&r.values.every(v=>Number.isFinite(v)&&v>1&&v<=10000));
 return row?{source:'SportScore',company:row.company,values:row.values,receivedAt:ref.receivedAt,providerAt:ref.providerAt}:null;
}
export function catalogQuote(m,now=Date.now()){
 if(!m||!preMatchOpen(m,now)||m.secondaryFinal||m.secondaryLive)return null;
 if(m.source==='api'){
  if(primaryQuote(m,now))return {source:'API-Football',values:m.quotes};
  const rows=(m.serverFallback||[]).filter(r=>['SportScore','The Odds API'].includes(r.source)&&Date.parse(r.kickoff)===+m.date&&Date.parse(r.expires_at)>now&&Date.parse(r.provider_at)<=now+60000&&[r.home,r.draw,r.away].map(Number).every(v=>Number.isFinite(v)&&v>1&&v<=10000));
  const r=rows.find(r=>r.source==='SportScore')||rows.find(r=>r.source==='The Odds API');
  if(r)return {source:r.source,values:[r.home,r.draw,r.away].map(Number)};
 }
 const direct=Array.isArray(m.quotes)&&m.quotes.length===3?m.quotes:(Array.isArray(m.manualQuotes)&&m.manualQuotes.length===3?m.manualQuotes:null);
 if(direct&&direct.every(v=>v==null||(Number.isFinite(Number(v))&&Number(v)>1&&Number(v)<=10000))&&direct.filter(v=>Number.isFinite(Number(v))&&Number(v)>1).length>=2){
  return {source:m.bookmaker||'Atlantis',values:direct.map(v=>(v!=null&&Number(v)>1?Number(v):0))};
 }
 return null;
}
// Only verified existing fixture links. Small batches, retry on a subsequent cycle.
export function makeReferenceLoader(){
 const cache=new Map();let cursor=0,busy=false;
 const key=m=>JSON.stringify([m.id,m.ssSlug,m.home,m.away,+m.date]);
 return async function load(rows,detail,now=Date.now()){
  const candidates=rows.filter(m=>m.ssSlug&&preMatchOpen(m,now)&&!primaryQuote(m,now)&&+m.date<now+4*86400000);
  for(const [k,x] of cache)if(now-x.at>300000)cache.delete(k);
  const due=candidates.filter(m=>!cache.has(key(m))||now-cache.get(key(m)).at>=240000);
  if(!busy&&due.length){busy=true;try{const batch=Array.from({length:Math.min(12,due.length)},(_,i)=>due[(cursor+i)%due.length]);cursor=(cursor+batch.length)%Math.max(1,due.length);
   for(let i=0;i<batch.length;i+=4)await Promise.all(batch.slice(i,i+4).map(async m=>{try{const d=await detail(m,now);cache.set(key(m),{at:now,ref:d?.references??null});}catch{cache.set(key(m),{at:now,ref:null});}}));
  }finally{busy=false;}}
  for(const m of candidates){const x=cache.get(key(m));if(x?.ref)m.catalogSSReferences=x.ref;}
  return rows;
 };
}