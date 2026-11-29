import {fixtureFor,predictionOutcome} from './prediction-history.mjs';
// Independent browser-only recreational score. No purchase, redemption or monetary equivalence.
export const INITIAL_POINTS=10000;
export const newPoints=()=>({version:1,records:[],movements:[{id:'welcome',amount:INITIAL_POINTS,label:'Puntos gratuitos iniciales',date:new Date().toISOString()}]});
export const balanceOf=s=>s.movements.reduce((n,m)=>n+m.amount,0);
export function addRecord(s,r){
 const items=r.items||[],combo=r.calculation?.mode==='combo';
 if(!r.id||s.records.some(x=>x.id===r.id)||!items.length||new Set(items.map(i=>i.fixtureId)).size!==items.length)throw Error('Ticket inválido o duplicado.');
 if(!items.every(i=>i.fixtureId&&Number.isFinite(i.factor)&&i.factor>1&&Number.isSafeInteger(i.points)&&i.points>0&&i.points<=1000000))throw Error('Cada selección requiere puntos enteros positivos y una referencia válida.');
 const used=combo?r.calculation.used:items.reduce((a,i)=>a+i.points,0);
 const potential=combo?used*items.reduce((a,i)=>a*i.factor,1):items.reduce((a,i)=>a+i.points*i.factor,0);
 if(!Number.isSafeInteger(used)||used<=0||used!==r.calculation.used||!Number.isSafeInteger(Math.round(potential))||potential>1000000000)throw Error('Cantidad o cálculo fuera de rango.');
 if(used>balanceOf(s))throw Error('No tienes suficientes ATL gratuitos.');
 return {...s,records:[{...r,recreation:true,settlements:[]},...s.records],movements:[{id:r.id+':use',ticket:r.id,amount:-used,label:'Puntos utilizados',date:r.created},...s.movements]};
}
function outcome(i,fixtures){const f=fixtureFor(i,fixtures);if(!f||f.source!=='api')return null;const o=predictionOutcome(i,f);if(o.tone==='correct')return 'correct';if(o.tone==='incorrect')return 'incorrect';if(o.label==='Encuentro anulado')return 'void';return null;}
export function resolveRecords(s,fixtures){
 let changed=false;const moves=[];const date=new Date().toISOString();
 const records=s.records.map(r=>{
  const settlements=[...r.settlements];
  const apply=(key,amount,result)=>{if(settlements.some(x=>x.key===key))return;settlements.push({key,amount,result,date});changed=true;moves.push({id:r.id+':'+key,ticket:r.id,amount,label:result==='void'?'Puntos devueltos':result==='incorrect'?'Pronóstico no acertado':'Puntos por acierto',date});};
  if(r.calculation.mode==='combo'){
   if(!settlements.length){const outcomes=r.items.map(i=>outcome(i,fixtures));if(outcomes.includes('incorrect'))apply('combo',0,'incorrect');else if(outcomes.every(Boolean)){const factor=r.items.reduce((a,i,j)=>a*(outcomes[j]==='void'?1:i.factor),1);apply('combo',Math.round(r.calculation.used*factor),outcomes.every(x=>x==='void')?'void':'correct');}}
  }else for(const i of r.items){const o=outcome(i,fixtures);if(o)apply(i.fixtureId,o==='correct'?Math.round(i.points*i.factor):o==='void'?i.points:0,o);}
  return settlements.length===r.settlements.length?r:{...r,settlements};
 });
 return changed?{...s,records,movements:[...moves,...s.movements]}:s;
}
export const keyFor=id=>'atl.recreation.v62.'+id;
export function readPoints(id){const raw=localStorage.getItem(keyFor(id));if(!raw)return newPoints();const s=JSON.parse(raw);if(s.version!==1||!Array.isArray(s.records)||!Array.isArray(s.movements)||!Number.isSafeInteger(balanceOf(s))||balanceOf(s)<0)throw Error('Historial de puntos inválido.');return s;}
export async function transactPoints(id,change){if(!navigator.locks)throw Error('Abre el portal en localhost o HTTPS con un navegador compatible.');return navigator.locks.request(keyFor(id),()=>{const s=readPoints(id),next=change(s);if(next!==s||localStorage.getItem(keyFor(id))===null)localStorage.setItem(keyFor(id),JSON.stringify(next));return next;});}
