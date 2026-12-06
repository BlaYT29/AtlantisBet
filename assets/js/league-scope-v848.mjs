// Explicit scope for new catalog entries. Never delete or rewrite historical IDs.
const key=x=>String(typeof x==='object'&&x!==null?x.name??'':x??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[–—-]/g,' ').trim().replace(/\s+/g,' ');
const countries={cl:'cl',chile:'cl',ar:'ar',argentina:'ar',br:'br',brazil:'br',brasil:'br',co:'co',colombia:'co',pe:'pe',peru:'pe',uy:'uy',uruguay:'uy',ec:'ec',ecuador:'ec',py:'py',paraguay:'py',bo:'bo',bolivia:'bo',ve:'ve',venezuela:'ve',en:'en',england:'en',inglaterra:'en',es:'es',spain:'es',espana:'es',it:'it',italy:'it',italia:'it',de:'de',germany:'de',alemania:'de',fr:'fr',france:'fr',francia:'fr'};
const groups={
 cl:['primera division','primera division a','chilean primera division','chilean primera division a','chile primera division','chilean primera a','campeonato nacional','liga de primera','primera b','chilean primera b','chile primera b','primera division b','liga de ascenso','chi liga de ascenso','chilean primera division b','chilean primera b league','ascenso'],
 ar:['primera division','argentine primera division','argentina primera division','argentina division 1','liga profesional argentina','liga profesional de futbol','liga profesional','argentine liga profesional','argentina liga profesional','argentine division 1','argentine primera division a'],
 br:['serie a','serie b','brasileirao serie a','brasileirao serie b','brazilian serie a','brazilian serie b','brazil serie a','brazil serie b','campeonato brasileiro','campeonato brasileiro serie a','campeonato brasileiro serie b','brazilian league','brazilian campeonato brasileiro serie a','brazilian campeonato brasileiro serie b'],
 co:['primera a','categoria primera a','colombian primera a','colombia primera a','colombian categoria primera a','liga betplay','liga betplay dimayor'],
 pe:['liga 1','peruvian liga 1','peru liga 1','peruvian primera division','primera division','liga 1 te apuesto'],
 uy:['primera division','uruguayan primera division','uruguay primera division','uruguayan primera division a','primera division a','liga auf uruguaya'],
 ec:['serie a','ecuadorian serie a','ecuador serie a','liga pro','ligapro serie a','liga pro serie a','ecuadorian primera division','primera division'],
 py:['primera division','paraguayan primera division','paraguay primera division','division profesional','paraguayan division profesional'],
 bo:['primera division','bolivian primera division','bolivia primera division','division profesional','bolivian division profesional'],
 ve:['primera division','venezuelan primera division','venezuela primera division','liga futve'],
 en:['premier league','english premier league'], es:['laliga','la liga','spanish la liga','spanish primera division','primera division'], it:['serie a','italian serie a'], de:['bundesliga','german bundesliga'], fr:['ligue 1','french ligue 1','french ligue one'],
 lib:['libertadores','copa libertadores','conmebol libertadores','conmebol copa libertadores'], sud:['sudamericana','copa sudamericana','conmebol sudamericana','conmebol copa sudamericana'], ucl:['champions league','uefa champions league'], uel:['europa league','uefa europa league']
};
const continental=['lib','sud','ucl','uel'];
const allowed=Object.fromEntries(Object.entries(groups).map(([c,values])=>[c,new Set(values.map(key))]));
export function scopeLeague(country,competition){const c=key(country),l=key(competition);const cup=continental.find(x=>allowed[x].has(l));if(cup)return cup;const code=countries[c];return code&&allowed[code].has(l)?code:null;}
// A malformed first-division label must not include a youth/reserve/women's team.
const extraTeam=x=>/(?:^|[\s(])(?:u\s?\d{2}|sub\s?\d{2}|under\s?\d{2}|youth|reserve[s]?|reserva[s]?|women|femenin[oa]s?|juvenil(?:es)?)(?:$|[\s)])/i.test(key(x))||/\(w\)\s*$/i.test(String(x??''));
export function allowedCompetition(m){return !!scopeLeague(m?.league??m?.country??m?.country_name,m?.competition)&&!extraTeam(m?.home_team??m?.home)&&!extraTeam(m?.away_team??m?.away);}
