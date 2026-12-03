// Exact identity helpers. No fuzzy name matching, no numeric coercion of bigint IDs.
export function exactFixtureId(value) {
  if (typeof value !== 'string' && !(typeof value === 'number' && Number.isSafeInteger(value))) return '';
  const id=String(value).trim();
  return /^[1-9]\d{0,18}$/.test(id) && (id.length<19 || id<='9223372036854775807') ? id : '';
}
export function ssKey(value) {
  const s=String(value??'').trim();
  const m=/^ss[-:]([a-z0-9]+)$/i.exec(s);
  return m ? 'ss-'+m[1].toLowerCase() : '';
}
function sourceKey(raw) {
  const url=/^\/football\/match\/[a-z0-9-]+\/([a-z0-9]+)\/?$/i.exec(String(raw?.url??''));
  return url ? ssKey('SS-'+url[1]) : ssKey(raw?.sportscore_id??raw?.id);
}
const countryCodes={chile:'cl',argentina:'ar',brazil:'br',brasil:'br',colombia:'co',peru:'pe',uruguay:'uy',paraguay:'py',ecuador:'ec',bolivia:'bo',venezuela:'ve',spain:'es',espana:'es',england:'en',inglaterra:'en',italy:'it',italia:'it',germany:'de',alemania:'de',france:'fr',francia:'fr'};
const countryName=x=>String(typeof x==='object'&&x!==null?x.name??'':x??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
export const countryCode=x=>countryCodes[countryName(x)]||'';
export function sourceCountries(rows) {
  const map=new Map();
  for (const row of rows||[]) {
    const key=sourceKey(row), code=countryCode(row?.country)||countryCode(row?.country_name);
    if(!key||!code)continue;
    if(!map.has(key))map.set(key,code);
    else if(map.get(key)!==code)map.set(key,'');
  }
  return map;
}
export function indexFeed(rows) {
  const byId=new Map(), byAlias=new Map();
  for(const r of rows||[]){
    const id=exactFixtureId(r.fixture_id), alias=ssKey(r.payload?.fixture?.sportscore_id);
    if(!id)continue;
    byId.set(id,r);
    if(alias){const set=byAlias.get(alias)||new Set();set.add(id);byAlias.set(alias,set);}
  }
  return {byId,byAlias};
}
export function resolveFeedLink(match,index) {
  const raw=String(match?.id??'');
  const id=raw.startsWith('AF-')?exactFixtureId(raw.slice(3)):'';
  const alias=ssKey(match?.sportScoreFixtureId)||ssKey(raw);
  const candidates=alias?index.byAlias.get(alias):null;
  if(candidates&&candidates.size!==1)return '';
  const linked=candidates?[...candidates][0]:'';
  if(id&&linked&&id!==linked)return '';
  const selected=id||linked;
  const row=index.byId.get(selected);
  if(!row)return '';
  const a=+new Date(match.date), b=Date.parse(row.fixture_date);
  if(!Number.isFinite(a)||!Number.isFinite(b)||a!==b)return '';
  return selected;
}
