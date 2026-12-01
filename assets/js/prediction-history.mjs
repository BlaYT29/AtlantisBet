import {forecastCorrect} from './forecast-markets.mjs?v=560';
// A saved sports selection is a bookmark, not a wager or a balance transaction.
export function fixtureFor(item, fixtures){
 if(item.fixtureId)return fixtures.find(m=>m.id===item.fixtureId);
 // v48 records had no ID. Only link an unambiguous exact match.
 const found=fixtures.filter(m=>m.home===item.home&&m.away===item.away&&m.competition===item.competition&&Number(new Date(m.date))===Date.parse(item.date));
 return found.length===1?found[0]:undefined;
}
export function fixtureState(fixture){
 if(!fixture)return 'Sin datos';
 if(fixture.status==='live')return 'En vivo';
 if(['finished','cancelled','abandoned'].includes(fixture.status))return 'Resuelto';
 return 'Pendiente';
}
export function recordState(record, fixtures){
 if(record.closed===true)return 'Resuelto';
 const items=record.items||[];
 const states=items.map(item=>fixtureState(fixtureFor(item,fixtures)));
 if(record.calculation?.mode==='combo'&&items.some(item=>predictionOutcome(item,fixtureFor(item,fixtures)).tone==='incorrect'))return 'Resuelto';
 if(states.includes('En vivo'))return 'En vivo';
 if(states.length&&states.every(s=>s==='Resuelto'))return 'Resuelto';
 return 'Pendiente';
}
export function filterRecords(records, fixtures, filter){
 return records.filter(r=>{if(filter==='all')return true;const state=recordState(r,fixtures);if(['Ganados','Perdidos','Otros resueltos'].includes(filter)){if(state!=='Resuelto')return false;const tone=recordOutcome(r,fixtures).tone;return filter==='Ganados'?tone==='correct':filter==='Perdidos'?tone==='incorrect':!['correct','incorrect'].includes(tone);}return state===filter;});
}

// Display-only mathematical snapshot; never read or modify a wallet.
export const formatPoints=n=>new Intl.NumberFormat('es-CL',{maximumFractionDigits:0}).format(Number.isFinite(n)?n:0);
export function calculationSnapshot(totals,mode){
 const {used,result,factor}=totals;
 if(![used,result,factor].every(n=>Number.isFinite(n)&&n>=0))return null;
 return {used,result,factor,mode:mode==='combo'?'combo':'simple'};
}

// Evaluation of a sports prediction only; never performs settlement or changes a balance.
export function predictionOutcome(item,fixture){
 if(!fixture)return {label:'Sin datos',tone:'neutral',icon:'?'};
 if(fixture.status==='cancelled'||fixture.status==='abandoned')return {label:'Encuentro anulado',tone:'neutral',icon:'—'};
 if(fixture.status==='live')return {label:'En vivo',tone:'live',icon:'●'};
 if(fixture.status!=='finished')return {label:fixture.status==='postponed'?'Aplazado':fixture.status==='suspended'?'Suspendido':'Pendiente',tone:'pending',icon:'◷'};
 // Only regular-time finished scores; extra time, penalties and administrative results need separate data.
 if(fixture.statusCode!=='FT')return {label:'Finalizado · por revisar',tone:'neutral',icon:'?'};
 const score=String(fixture.score??'').match(/^(\d+)\s*[–—-]\s*(\d+)$/);
 if(score&&typeof item.forecastKey==='string'){const correct=forecastCorrect(item.forecastKey,Number(score[1]),Number(score[2]));if(correct!==null)return correct?{label:'Acertado',tone:'correct',icon:'✓'}:{label:'No acertado',tone:'incorrect',icon:'×'};return {label:'Resultado por revisar',tone:'neutral',icon:'?'};}
 const side=item.pick==='Empate'?1:item.pick===item.home&&item.home!==item.away?0:item.pick===item.away&&item.home!==item.away?2:null;
 if(!score||side===null)return {label:'Resultado por revisar',tone:'neutral',icon:'?'};
 const h=Number(score[1]),a=Number(score[2]),winner=h>a?0:h<a?2:1;
 return winner===side?{label:'Acertado',tone:'correct',icon:'✓'}:{label:'No acertado',tone:'incorrect',icon:'×'};
}

// Overall sports accuracy, separate from the history filter and without wallet operations.
export function recordOutcome(record,fixtures){
 if(record.closed===true&&Array.isArray(record.settlements)&&record.settlements.length){const states=record.settlements.map(s=>s.result);if(states.every(s=>s==='void'))return {label:'Anulado',tone:'neutral'};if(states.every(s=>s==='correct'||s==='void'))return {label:states.includes('void')?'Acertado · con anulaciones':'Acertado',tone:'correct'};if(states.every(s=>s==='incorrect'||s==='void'))return {label:'No acertado',tone:'incorrect'};return {label:'Resuelto · resultados mixtos',tone:'neutral'};}
 const items=record.items||[], outcomes=items.map(item=>predictionOutcome(item,fixtureFor(item,fixtures)));
 const state=recordState(record,fixtures);
 const combo=record.calculation?.mode==='combo';
 if((combo||items.length===1)&&outcomes.some(x=>x.tone==='incorrect'))return {label:'No acertado',tone:'incorrect'};
 if(state==='Resuelto'&&outcomes.length){
  if(outcomes.every(x=>x.tone==='correct'))return {label:'Acertado',tone:'correct'};
  if(outcomes.every(x=>x.label==='Encuentro anulado'))return {label:'Anulado',tone:'neutral'};
  if(outcomes.every(x=>x.tone==='correct'||x.label==='Encuentro anulado')&&outcomes.some(x=>x.tone==='correct'))return {label:'Acertado · con anulaciones',tone:'correct'};
  if(outcomes.every(x=>['correct','incorrect'].includes(x.tone)))return {label:'Resuelto · resultados mixtos',tone:'neutral'};
  return {label:'Resuelto · por revisar',tone:'neutral'};
 }
 return {label:state,tone:state==='En vivo'?'live':'pending'};
}
export function ticketCashoutQuote(record, fixtures, nowMs = Date.now(), bufferMs = 60_000) {
  if (!record || record.closed === true) {
    return { available: false, amountClp: 0, mode: null };
  }
  const items = Array.isArray(record.items) ? record.items : [];
  if (!items.length) {
    return { available: false, amountClp: 0, mode: null };
  }

  const stake = Number(record.calculation?.used ?? record.stake_clp ?? 0);
  if (!Number.isFinite(stake) || stake <= 0) {
    return { available: false, amountClp: 0, mode: null };
  }

  let wonCount = 0;
  let pendingCount = 0;
  let wonFactor = 1;
  let maxFactor = 1;
  let pendingStarted = false;

  for (const item of items) {
    const fixture = fixtureFor(item, fixtures);
    const out = predictionOutcome(item, fixture);
    const odd = Math.max(Number(item.factor ?? item.odds ?? 1), 1);

    if (out.tone === 'incorrect') {
      return { available: false, amountClp: 0, mode: null };
    }
    if (out.tone === 'correct') {
      wonCount += 1;
      wonFactor *= odd;
      maxFactor *= odd;
    } else if (out.label === 'Encuentro anulado') {
      // Anulado no multiplica ni bloquea como pendiente activo
    } else {
      pendingCount += 1;
      maxFactor *= odd;
      const kickoffMs = fixture?.date ? +new Date(fixture.date) : Date.parse(item.date || '');
      if (!Number.isFinite(kickoffMs) || nowMs >= kickoffMs - bufferMs) {
        pendingStarted = true;
      }
    }
  }

  if (pendingCount === 0) {
    return { available: false, amountClp: 0, mode: null };
  }

  const isCombo = record.calculation?.mode === 'combo';
  const maxPayout = isCombo
    ? Math.floor(stake * maxFactor)
    : Math.max(Number(record.calculation?.result ?? record.payout_clp ?? 0), Math.floor(stake * maxFactor));

  if (wonCount === 0) {
    if (pendingStarted) {
      return { available: false, amountClp: 0, mode: 'prematch' };
    }
    const amountClp = Math.min(Math.floor(stake * 0.95), maxPayout);
    return { available: amountClp > 0, amountClp, mode: 'prematch' };
  }

  const alpha = pendingCount === 1 ? 0.75 : pendingCount === 2 ? 0.60 : 0.45;
  const amountClp = Math.min(
    Math.floor((stake * wonFactor) * alpha),
    Math.floor(maxPayout * 0.85)
  );
  return { available: amountClp > 0, amountClp, mode: 'proportional' };
}