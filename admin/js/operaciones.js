import {runSync} from './sync-all.mjs?v=680';
import {loadSports,matches,secondaryStatus} from '../../assets/js/data.js?v=810';
import {catalogQuote} from '../../assets/js/catalog-references.mjs?v=800';
import {showCalendar} from './calendar-status.js?v=400';
import {showQuota} from './quota.js?v=760';
import {client} from '../../assets/js/supabase-client.js?v=180';

const $=x=>document.getElementById(x);
let user;
const el=(tag,t)=>{const n=document.createElement(tag);if(t)n.textContent=t;return n};

async function permitted(){
  const {data,error}=await client.auth.getUser();
  if(error||data?.user?.app_metadata?.atlantis_admin!==true)return false;
  const {data:allowed,error:e}=await client.rpc('atlantis_admin_read_enabled');
  if(e||allowed!==true)return false;
  user=data.user;
  return true;
}

async function requireAdmin(){
  if(!await permitted()){
    $('operations').hidden=true;
    $('gate').textContent='Acceso denegado o sesión no disponible.';
    throw Error('Acceso denegado');
  }
}

async function changes(){
  const {data,error}=await client
    .from('atl_sports_changes')
    .select('fixture_id,changed_at,previous,revised')
    .order('changed_at',{ascending:false})
    .limit(30);
  $('changes').replaceChildren();
  if(error||!data?.length){
    $('changes').textContent=error?'Historial no disponible.':'No hay cambios registrados.';
    return;
  }
  for(const r of data){
    const b=el('details');
    b.append(
      el('summary',`Encuentro ${r.fixture_id} · ${new Date(r.changed_at).toLocaleString('es-CL')}`),
      el('p',`Anterior: ${JSON.stringify(r.previous)}`),
      el('p',`Actual: ${JSON.stringify(r.revised)}`)
    );
    $('changes').append(b);
  }
}

async function reviews(){
  await requireAdmin();
  const {data,error}=await client
    .from('atl_identity_review')
    .select('id,user_id,full_name,rut,birth_date,status,review_note,reviewed_at')
    .order('created_at',{ascending:false})
    .limit(50);
  const root=$('reviews');
  root.replaceChildren();
  if(error||!data?.length){
    root.textContent=error?'No se pudo consultar solicitudes.':'No hay solicitudes.';
    return;
  }
  for(const r of data){
    const box=el('section');
    box.style.cssText='border-top:1px solid #38566c;padding:18px 0;margin-top:16px;overflow-wrap:anywhere';
    box.append(
      el('h3',r.full_name),
      el('p',`Estado: ${r.status} · RUT: ${r.rut} · Nacimiento: ${r.birth_date}`),
      el('small',`Cuenta: ${r.user_id}`)
    );
    const preview=el('div');
    for(const side of ['front','back']){
      const b=el('button',side==='front'?'Ver anverso':'Ver reverso');
      b.className='id-primary';
      b.style.margin='8px 8px 8px 0';
      b.onclick=async()=>{
        try{
          await requireAdmin();
          const prefix=`${r.user_id}/${r.id}/${side}`;
          let blob;
          for(const ext of ['jpg','png']){
            const res=await client.storage.from('atl-identity-private').download(prefix+'.'+ext);
            if(!res.error){blob=res.data;break}
          }
          if(!blob)throw Error('Documento no disponible.');
          const img=el('img');
          const url=URL.createObjectURL(blob);
          img.src=url;
          img.alt=side;
          img.style.cssText='max-width:100%;max-height:350px;display:block;margin:10px 0';
          img.onload=()=>URL.revokeObjectURL(url);
          preview.replaceChildren(img);
        }catch(e){preview.textContent=e.message}
      };
      box.append(b);
    }
    box.append(preview);
    if(r.status==='pending'){
      const note=el('textarea');
      note.placeholder='Motivo / observación de revisión (obligatorio)';
      note.maxLength=500;
      const check=el('input');
      check.type='checkbox';
      const l=el('label','He revisado ambos documentos sintéticos y los datos declarados.');
      l.prepend(check);
      const feedback=el('p');
      box.append(note,l);
      for(const status of ['approved','rejected']){
        const btn=el('button',status==='approved'?'Aprobar solicitud de prueba':'Rechazar solicitud');
        btn.className='id-primary';
        btn.style.margin='10px 8px 0 0';
        btn.onclick=async()=>{
          if(!note.value.trim()||!check.checked){
            feedback.textContent='Completa la revisión y la observación.';
            return;
          }
          btn.disabled=true;
          try{
            await requireAdmin();
            const {data,error}=await client
              .from('atl_identity_review')
              .update({
                status,
                reviewed_by:user.id,
                reviewed_at:new Date().toISOString(),
                review_note:note.value.trim()
              })
              .eq('id',r.id)
              .eq('status','pending')
              .select('id');
            if(error||!data?.length)throw Error('No se pudo guardar la revisión.');
            await reviews();
          }catch(e){feedback.textContent=e.message;btn.disabled=false}
        };
        box.append(btn);
      }
      box.append(feedback);
    }else if(r.review_note){
      box.append(el('p',r.review_note));
    }
    root.append(box);
  }
}

let fixtures=[],picked=new Set(),marketRows=new Map(),quoteRows=new Map(),fallbackRows=new Map(),inventoryError=false,busy=false;
const tz='America/Santiago';
const normalizeText=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const fixtureTitle=f=>`${f.payload?.teams?.home?.name||'Local'} — ${f.payload?.teams?.away?.name||'Visita'}`;
const fixtureSub=f=>`${f.payload?.league?.name||'Competición'} · ${new Date(f.fixture_date).toLocaleString('es-CL',{timeZone:tz})} · ID ${f.fixture_id}`;
const future=f=>Date.parse(f.fixture_date)>Date.now()&&f.payload?.fixture?.status?.short==='NS';
const matchSearch=(f,q)=>normalizeText(fixtureTitle(f)+' '+fixtureSub(f)).includes(normalizeText(q));

function fallbackFor(f){
  return (fallbackRows.get(Number(f.fixture_id))||[])
    .filter(r=>Date.parse(r.kickoff)===Date.parse(f.fixture_date)&&Date.parse(r.expires_at)>Date.now())
    .sort((a,b)=>(a.source==='SportScore'?0:1)-(b.source==='SportScore'?0:1))[0];
}

function hasQuote(f){return quoteRows.has(Number(f.fixture_id))||!!fallbackFor(f);}

function coverage(f){
  const r=marketRows.get(Number(f.fixture_id)),q=quoteRows.get(Number(f.fixture_id)),fb=fallbackFor(f);
  if(!r&&!q&&!fb)return 'Sin registros vigentes';
  const count=(r?.bookmakers||[]).reduce((n,b)=>n+(b.markets||[]).length,0);
  return [q?'1X2 · Guardada':fb?'1X2 · '+fb.source:'',count?`${count} mercados (por proveedor)`:''].filter(Boolean).join(' · ')||'Sin valores disponibles';
}

function showCoverage(){
  const f=fixtures.find(x=>String(x.fixture_id)===$('oddsFixture').value);
  $('oddsCoverage').textContent=inventoryError?'No fue posible comprobar registros guardados.':f?coverage(f):'Selecciona un encuentro para comprobar sus registros guardados.';
}

function renderOdds(){
  const root=$('oddsFixture'),prev=root.value;
  root.replaceChildren(new Option('Selecciona un encuentro',''));
  for(const f of fixtures.filter(f=>future(f)&&matchSearch(f,$('oddsSearch').value))){
    root.add(new Option(fixtureTitle(f)+' · '+fixtureSub(f),String(f.fixture_id)));
  }
  if([...root.options].some(o=>o.value===prev))root.value=prev;
  showCoverage();
}

const liveCodes=new Set(['1H','HT','2H','ET','BT','P','LIVE','INT']);
const finalCodes=new Set(['FT','AET','PEN','AWD','WO','ABD','CANC']);

function detailRows(){
  const mode=$('detailStatus').value;
  return fixtures.filter(f=>{
    const code=f.payload?.fixture?.status?.short;
    const date=new Intl.DateTimeFormat('en-CA',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit'});
    return (mode==='all'||(mode==='today'&&date.format(new Date(f.fixture_date))===date.format(new Date()))||(mode==='active'&&liveCodes.has(code))||(mode==='finished'&&finalCodes.has(code)))&&matchSearch(f,$('detailSearch').value);
  });
}

function updateCount(){$('detailCount').textContent=`${picked.size} seleccionados · modo local`;}

function rangeDates(f){
  const start=f.elements.date.value,end=f.elements.end.value;
  const a=Date.parse(start+'T00:00:00Z'),b=Date.parse(end+'T00:00:00Z');
  const n=(b-a)/86400000+1;
  if(!Number.isInteger(n)||n<1||n>31)throw Error('Selecciona un rango de fechas válido.');
  return Array.from({length:n},(_,i)=>new Date(a+i*86400000).toISOString().slice(0,10));
}

function rangeCost(){
  try{$('rangeCost').textContent=`${rangeDates($('syncForm')).length} día(s) seleccionados (sin API-Football)`;}
  catch(e){$('rangeCost').textContent=e.message}
}

function renderDetails(){
  const root=$('detailChoices');
  root.replaceChildren();
  const rows=detailRows();
  if(!rows.length)root.textContent='No hay encuentros coincidentes.';
  for(const f of rows){
    const id=Number(f.fixture_id),l=el('label'),c=el('input'),s=el('span',fixtureTitle(f));
    l.className='ops-choice';
    c.type='checkbox';
    c.checked=picked.has(id);
    s.append(el('small',fixtureSub(f)));
    c.onchange=()=>{picked.clear();if(c.checked)picked.add(id);renderDetails();};
    l.append(c,s);
    root.append(l);
  }
  updateCount();
}

function renderInventory(){
  const root=$('inventoryList');
  root.replaceChildren();
  const futureRows=fixtures.filter(future);
  $('inventoryStatus').textContent=inventoryError
    ?'No fue posible leer todos los registros.'
    :`${futureRows.length} encuentros futuros consultados · ${futureRows.filter(f=>hasQuote(f)).length} con 1X2 vigente.`;
  const grouped=new Map();
  for(const f of futureRows){
    const name=(f.payload?.league?.country||'Otros')+' · '+(f.payload?.league?.name||'Competición');
    const r=grouped.get(name)||{total:0,quotes:0,markets:0};
    r.total++;
    if(hasQuote(f))r.quotes++;
    if(marketRows.has(Number(f.fixture_id)))r.markets++;
    grouped.set(name,r);
  }
  const summary=$('coverageByLeague');
  summary.replaceChildren();
  if(!inventoryError){
    for(const [name,r] of [...grouped].sort((a,b)=>b[1].quotes-a[1].quotes||a[0].localeCompare(b[0],'es'))){
      const line=el('div');
      line.className='ops-inventory-row';
      line.append(el('span',name),el('b',`${r.quotes}/${r.total} 1X2 · ${r.markets} mercados`));
      summary.append(line);
    }
  }else summary.textContent='Cobertura no verificada';
  for(const f of futureRows.slice(0,100)){
    const r=el('div'),s=el('span',fixtureTitle(f));
    r.className='ops-inventory-row';
    s.append(el('small',fixtureSub(f)));
    r.append(s,el('b',inventoryError?'Sin verificar':coverage(f)));
    root.append(r);
  }
  if(!futureRows.length)root.textContent='No hay encuentros futuros importados.';
}

async function inventory(){
  await requireAdmin();
  const [f,m,q,fb]=await Promise.all([
    client.from('atl_sports_feed').select('fixture_id,fixture_date,payload').gte('fixture_date',new Date(Date.now()-2*86400000).toISOString()).lte('fixture_date',new Date(Date.now()+8*86400000).toISOString()).order('fixture_date').limit(1000),
    client.from('atl_sports_markets').select('fixture_id,bookmakers,provider_updated_at').gte('provider_updated_at',new Date(Date.now()-86400000).toISOString()).limit(1000),
    client.from('atl_sports_odds').select('fixture_id,provider_updated_at,home,draw,away').gte('provider_updated_at',new Date(Date.now()-86400000).toISOString()).limit(1000),
    client.from('atl_forecast_fallback').select('fixture_id,source,kickoff,expires_at').limit(1000)
  ]);
  inventoryError=!!(f.error||m.error||q.error||fb.error);
  fallbackRows=new Map();
  for(const r of fb.data||[]){
    const id=Number(r.fixture_id),list=fallbackRows.get(id)||[];
    list.push(r);
    fallbackRows.set(id,list);
  }
  if(!f.error)fixtures=f.data||[];
  marketRows=new Map((m.data||[]).map(r=>[Number(r.fixture_id),r]));
  quoteRows=new Map((q.data||[]).filter(r=>[r.home,r.draw,r.away].every(v=>Number.isFinite(Number(v))&&Number(v)>1)).map(r=>[Number(r.fixture_id),r]));
  renderOdds();
  renderDetails();
  renderInventory();
}

async function updateAll(){
  if(busy)return;
  await requireAdmin();
  busy=true;
  const root=$('allReport');
  const buttons=[...document.querySelectorAll('.ops-card button')];
  buttons.forEach(b=>b.disabled=true);
  try{
    const r=await runSync({
      invoke:async()=>({updated:0,disabled:true}),
      onStep:t=>root.textContent=t,
      refresh:async()=>{
        if(!await loadSports())throw Error('Catálogo no disponible');
        return {
          status:secondaryStatus,
          linked:matches.filter(m=>m.ssSlug).length,
          exclusive:matches.filter(m=>m.source==='sportscore').length,
          references:matches.filter(m=>catalogQuote(m)?.source==='SportScore').length
        };
      },
      coverage:async()=>{
        await requireAdmin();
        const {data,error}=await client.functions.invoke('atl-odds-coverage',{
          body:{
            includeOdds:$('includeOddsCoverage').checked,
            expanded:$('expandedCoverage').checked,
            includeExtra:$('extraCoverage').checked,
            sportscoreLinks:matches.filter(m=>m.source==='api'&&m.ssSlug&&m.status==='scheduled'&&+m.date>Date.now()).map(m=>({fixtureId:Number(m.id.slice(3)),slug:m.ssSlug}))
          }
        });
        if(error){
          let detail;
          try{detail=await error.context?.json()}catch{}
          throw Error(detail?.error||'Función de cobertura no desplegada o no disponible');
        }
        return data;
      }
    });
    root.replaceChildren();
    root.append(el('p','API-Football: desactivada en el sistema.'));
    const ss=r.sportscore;
    root.append(el('p',ss?.error?'SportScore: '+ss.error:`SportScore: ${ss?.linked||0} vinculados · ${ss?.exclusive||0} exclusivos · ${ss?.references||0} cuotas complementarias ya guardadas. Lectura sujeta a caché y cobertura.`));
    const odds=r.odds;
    if(odds?.sportscore)root.append(el('p',`SportScore: ${odds.sportscore.saved} cuotas 1X2 guardadas en servidor · ${odds.sportscore.attempted} consultas · ${odds.sportscore.errors} errores${odds.sportscore.skipped?' · consulta reciente':''}.`));
    if(odds?.sportscore?.links!=null)root.append(el('p',`SportScore: ${odds.sportscore.links} vínculos futuros enviados · ${odds.sportscore.eligible} aptos para consulta · ${odds.sportscore.noValid} respuestas sin cuota verificable · ${odds.sportscore.missingPrimary} encuentros principales sin 1X2 vigente. Los exclusivos no se incluyen en este proceso.`));
    if(odds?.extraSaved!=null)root.append(el('p',`The Odds API: ${odds.extraSaved} opciones adicionales guardadas para encuentros vinculados.`));
    if(odds?.saved!=null)root.append(el('p',`The Odds API: ${odds.saved} encuentros vinculados y guardados en servidor${odds?.cached?' (caché)':''}.`));
    root.append(el('p',odds?.skipped?'The Odds API: omitida voluntariamente (0 créditos).':odds?.error?'The Odds API: '+odds.error:`The Odds API: ${odds?.remaining??'—'} créditos informados · ${odds?.checkedAt?new Date(odds.checkedAt).toLocaleString('es-CL',{timeZone:'America/Santiago'}):'—'} · ${odds?.cached?0:odds?.used??'—'} créditos informados en esta consulta${odds?.cached?' (caché)':''}`));
    for(const x of odds?.rows||[])root.append(el('p',`${x.label}: ${x.error||`${x.with1x2}/${x.events} encuentros con 1X2`}`));
    await inventory();
  }finally{
    busy=false;
    buttons.forEach(b=>b.disabled=false);
    void showQuota($('quotaPanel'));
    void showCalendar($('calendarStatus'));
  }
}

async function checkQuotaOnly(){
  if(busy)return;
  busy=true;
  const msg=$('quotaActionReport');
  try{
    msg.textContent='API-Football desactivada. Refrescando lectura local desde Supabase…';
    await inventory();
    msg.textContent='Lectura local actualizada (sin consultar API-Football).';
  }catch(e){msg.textContent=e.message;}
  finally{busy=false;void showQuota($('quotaPanel'));}
}

async function refreshScoresOnly(){
  if(busy)return;
  busy=true;
  const msg=$('quotaActionReport');
  try{
    msg.textContent='Actualizando inventario local desde Supabase…';
    await inventory();
    msg.textContent='Inventario local actualizado. API-Football desactivada; no se consultó The Odds API.';
  }catch(e){msg.textContent='Marcadores: '+e.message;}
  finally{busy=false;void showQuota($('quotaPanel'));void showCalendar($('calendarStatus'));}
}

async function main(){
  await requireAdmin();
  $('includeOddsCoverage').onchange=()=>{$('expandedCoverage').disabled=!$('includeOddsCoverage').checked;$('extraCoverage').disabled=!$('includeOddsCoverage').checked;if(!$('includeOddsCoverage').checked)$('extraCoverage').checked=false;if(!$('includeOddsCoverage').checked)$('expandedCoverage').checked=false;};
  $('checkQuota').onclick=checkQuotaOnly;
  $('refreshScores').onclick=refreshScoresOnly;
  $('syncAll').onclick=()=>updateAll().catch(e=>$('allReport').textContent=e.message);
  $('gate').textContent='Acceso autorizado';
  $('operations').hidden=false;
  $('refreshCalendar').onclick=()=>showCalendar($('calendarStatus'));
  void showCalendar($('calendarStatus'));
  $('syncForm').elements.date.value=new Intl.DateTimeFormat('en-CA',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  $('oddsPageForm').elements.date.value=$('syncForm').elements.date.value;
  $('syncForm').elements.end.value=$('syncForm').elements.date.value;
  $('syncForm').oninput=rangeCost;
  $('weekRange').onclick=()=>{
    const f=$('syncForm');
    f.elements.date.value=new Intl.DateTimeFormat('en-CA',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
    f.elements.end.value=new Date(Date.parse(f.elements.date.value+'T00:00:00Z')+86400000).toISOString().slice(0,10);
    rangeCost();
  };
  rangeCost();
  $('detailSearch').oninput=renderDetails;
  $('detailStatus').onchange=()=>{picked.clear();renderDetails();};
  $('pickAll').onclick=()=>{picked.clear();const f=detailRows()[0];if(f)picked.add(Number(f.fixture_id));renderDetails();};
  $('pickNone').onclick=()=>{picked.clear();renderDetails();};
  $('oddsSearch').oninput=renderOdds;
  $('oddsFixture').onchange=showCoverage;
  $('refreshInventory').onclick=()=>inventory().catch(e=>$('inventoryStatus').textContent=e.message);

  for(const id of ['oddsForm','oddsPageForm','syncForm','detailForm']){
    $(id).onsubmit=async e=>{
      e.preventDefault();
      if(busy)return;
      const state=$('syncState');
      state.dataset.error='false';
      state.textContent='Consultas externas de API-Football desactivadas. Actualizando inventario local desde Supabase…';
      await inventory().catch(()=>{});
    };
  }

  $('reload').onclick=()=>reviews().catch(e=>$('gate').textContent=e.message);
  await Promise.all([reviews(),changes(),showQuota($('quotaPanel')),inventory()]);
}

main().catch(e=>$('gate').textContent=e.message);
client.auth.onAuthStateChange(e=>{
  if(e==='SIGNED_OUT'){
    $('operations').hidden=true;
    $('reviews').replaceChildren();
    $('gate').textContent='Sesión cerrada.';
  }
});