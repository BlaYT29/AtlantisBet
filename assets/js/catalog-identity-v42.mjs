const aliasKey=x=>typeof x==='string'?x.startsWith('ss-')?'SS-'+x.slice(3):x:'';
export function identityMap(rows){
 const map=new Map(), conflicts=new Set();
 for(const r of rows||[]){if(typeof r?.alias_key!=='string'||!/^ATL-[0-9a-f-]{36}$/.test(r.atl_id))continue;
  const k=aliasKey(r.alias_key), prior=map.get(k);if(prior&&(prior.atl_id!==r.atl_id||prior.settlement_key!==r.settlement_key))conflicts.add(k);else map.set(k,r);
 }
 for(const k of conflicts)map.delete(k);return map;
}
export function attachIdentity(m,map){
 const direct=map.get(aliasKey(m.id));
 // A named provider alias is only a supplementary hint; never overwrite an existing direct identity.
 const ss=m.sportScoreFixtureId?map.get(aliasKey(m.sportScoreFixtureId)):null;
 const hit=direct||ss;
 if(!hit||direct&&ss&&direct.atl_id!==ss.atl_id)return m;
 return {...m,atlId:hit.atl_id,settlementKey:hit.settlement_key||null};
}
export function uniqueByIdentity(rows,priority=()=>0){
 const seen=new Set(),out=[];
 for(const m of [...rows].sort((a,b)=>priority(b)-priority(a))){const k=m.atlId||m.id;if(seen.has(k))continue;seen.add(k);out.push(m);}
 return out.sort((a,b)=>+a.date-+b.date);
}
