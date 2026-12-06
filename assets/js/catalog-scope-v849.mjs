// Calendar visibility only. Never infer a confirmed identity from a name match.
export const hasSportScore=m=>/^SS-[a-z0-9]+$/i.test(String(m?.sportScoreFixtureId||''));
export const sportScoreCandidate=m=>/^SS-[a-z0-9]+$/i.test(String(m?.pendingSS?.id||''));
export function catalogVisible849(m,{historical=false}={}){
 if(!m)return false;
 if(historical)return true;
 return m.source==='manual'||(m.source==='sportscore'&&/^SS-[a-z0-9]+$/i.test(String(m.id)))||hasSportScore(m)||sportScoreCandidate(m);
}
export function catalogTradable849(m){return !!m&&!m.informationalOnly&&(m.source==='manual'||(m.source==='api'&&hasSportScore(m)));}
// An unverified candidate may be listed for registration, but never open a market.
export function flagUnverified849(m){return m?.source==='api'&&sportScoreCandidate(m)&&!hasSportScore(m)?{...m,informationalOnly:true,calendarOnly:true}:m;}
export function registrationTargets849(m,targets){return (targets||[]).filter(t=>t.kind==='sportscore'||(t.kind==='odds'&&hasSportScore(m)));}
