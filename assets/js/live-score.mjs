// Display-only live score. Never used for settling points or finalizing a match.
export function liveSnapshot(raw){
 const h=raw?.home_score,a=raw?.away_score,minute=raw?.live_minute;
 const digits=v=>v!==null&&v!==undefined&&/^\d+$/.test(String(v));
 const status=String(raw?.status||raw?.status_text||'').toLowerCase().replace(/[_-]/g,' ');
 if(!/^(live|in play|in progress|playing|halftime|half time|1h|2h|ht|et|first half|second half)$/.test(status)||!digits(h)||!digits(a))return null;
 return {score:`${h} – ${a}`,elapsed:digits(minute)?Number(minute):null};
}
export function canUseLive(m,snapshot,now=Date.now()){
 if(!snapshot||!m?.ssSlug||+m.date>now||!['live','scheduled','unknown'].includes(m.status)||['FT','AET','PEN','CANC','ABD','PST','SUSP','INT'].includes(m.statusCode))return false;
 const at=Date.parse(m.updated);
 return m.source==='sportscore'||m.secondaryLive||m.status!=='live'||!Number.isFinite(at)||now-at>5*60000;
}

// A secondary final result is explicitly labelled and never changes the ticket input.
export function secondaryFinalSnapshot(raw){
 const status=String(raw?.status||raw?.status_text||'').toLowerCase().replace(/[_-]/g,' ');
 const digits=v=>v!==null&&v!==undefined&&/^\d+$/.test(String(v));
 return /^(finished|finalizado|ended|ft|full time|aet|pen|after penalties)$/.test(status)&&digits(raw?.home_score)&&digits(raw?.away_score)?{score:`${raw.home_score} – ${raw.away_score}`} : null;
}
export function canShowSecondaryFinal(m,snapshot,now=Date.now()){
 return !!snapshot&&!!m?.ssSlug&&Number.isFinite(+m.date)&&+m.date<now&&now-+m.date<48*3600000&&['scheduled','unknown','live'].includes(m.status)&&!['FT','AET','PEN','CANC','ABD','PST','SUSP','INT','AWD','WO'].includes(m.statusCode);
}
// A stale live event is not declared final; it moves out of the live view until verified.
export function viewStatus(m,now=Date.now()){if(m.secondaryFinal)return 'finished';const start=+m.date,at=Date.parse(m.updated);if(m.status==='live'&&Number.isFinite(start)&&now-start>4*3600000&&(!Number.isFinite(at)||now-at>30*60000))return 'unknown';return m.status;}
export const viewScore=m=>m.secondaryFinal?.score??m.score;
