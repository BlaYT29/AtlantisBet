// Remote state for free, nonredeemable points only. No local wallet fallback.
export function makeCloudPoints(client){
 let owner=null,version=0,snapshot=null;
 const switchOwner=id=>{if(id!==owner){owner=id;version++;snapshot=null;}};
 const state=id=>id&&id===owner?snapshot:null;
 const request=async(id,fn,args)=>{
  if(!id||id!==owner)throw Error('Sesión cambiada.');
  const generation=version;
  const {data,error}=await client.rpc(fn,args);
  if(generation!==version||id!==owner)throw Error('Sesión cambiada.');
  if(error)throw Error(error.code==='PGRST202'?'Instala primero el SQL de V70.':error.message||'No se pudo consultar Supabase.');
  return data;
 };
 let sequence=0;
 async function refresh(id){const seq=++sequence;const data=await request(id,'atl_recreation_snapshot');if(!data||data.version!==70||!Number.isSafeInteger(data.balance)||data.balance<0||!Array.isArray(data.records)||!Array.isArray(data.movements))throw Error('Respuesta de puntos inválida.');if(seq===sequence)snapshot=data;return state(id);}
 async function register(id,record){const items=record.items.map(({fixtureId,forecastKey,points,factor})=>({fixtureId,forecastKey,points,factor}));const data=await request(id,'atl_recreation_register',{p_id:record.id,p_mode:record.calculation.mode,p_items:items});if(!data||data.id!==record.id)throw Error('No se pudo confirmar el ticket.');return data;}
 return {switchOwner,state,refresh,register};
}
export function resolvedCount(record,fixtures,outcome,findFixture){
 if(Number.isInteger(record.resolvedCount))return Math.max(0,Math.min(record.items.length,record.resolvedCount));
 return (record.items||[]).filter(i=>{const o=outcome(i,findFixture(i,fixtures));return ['correct','incorrect'].includes(o.tone)||o.label==='Encuentro anulado';}).length;
}
