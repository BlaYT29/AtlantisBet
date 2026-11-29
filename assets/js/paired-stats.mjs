// Fill missing paired statistics only, never mix sides from two snapshots.
export function mergePairedStats(primary,secondary,homeId,awayId){
 const ids=[homeId,awayId],rows=ids.map(id=>(Array.isArray(primary)?primary:[]).find(x=>String(x.team?.id)===String(id)));
 const incoming=ids.map(id=>(Array.isArray(secondary)?secondary:[]).find(x=>String(x.team?.id)===String(id)));
 const maps=rows.map(x=>new Map((Array.isArray(x?.statistics)?x.statistics:[]).filter(v=>v?.type).map(v=>[v.type,v.value])));
 const values=incoming.map(x=>new Map((Array.isArray(x?.statistics)?x.statistics:[]).filter(v=>v?.type).map(v=>[v.type,v.value])));
 let changed=false;
 for(const [k,v] of values[0]){const w=values[1].get(k);if(v==null||w==null||maps[0].get(k)!=null&&maps[1].get(k)!=null)continue;maps[0].set(k,v);maps[1].set(k,w);changed=true;}
 return {changed,statistics:changed?ids.map((id,i)=>({team:{...rows[i]?.team,id},statistics:[...maps[i]].map(([type,value])=>({type,value}))})):primary};
}
