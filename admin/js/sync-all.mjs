export function syncPlan(now=Date.now()){
 const day=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Santiago',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(now));
 const days=[day,new Date(Date.parse(day+'T00:00:00Z')+86400000).toISOString().slice(0,10)];
 return [...days.map(date=>({action:'date',date})),...days.flatMap(date=>[1,2,3].map(page=>({action:'odds-sample',date,page})))];
}
export async function runSync({invoke,refresh,coverage,onStep=()=>{},now=Date.now()}){
 const report={api:[],sportscore:null,odds:null};const plan=syncPlan(now);
 for(const [i,body] of plan.entries()){
  onStep(`API-Football · ${i+1}/${plan.length}`);
  try{const data=await invoke(body);report.api.push({body,updated:Number(data.updated||0)});}catch(e){report.api.push({body,error:e.message});if(/límite|reserva|acceso denegado/i.test(e.message))break;}
 }
 onStep('SportScore · lectura del catálogo');try{report.sportscore=await refresh();}catch{report.sportscore={error:'No disponible'};}
 onStep('The Odds API · diagnóstico de cobertura');try{report.odds=await coverage();}catch(e){report.odds={error:e.message};}
 return report;
}
