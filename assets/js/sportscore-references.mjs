// Informational market data only. Never supplies ticket factors or wallet operations.
const fields={ '1x2':{title:'Resultado 1X2',keys:['home','draw','away'],labels:['Local','Empate','Visita'],decimal:true}, ah:{title:'Hándicap asiático',keys:['home','away'],labels:['Local','Visita'],line:true}, ou:{title:'Más / menos goles',keys:['over','under'],labels:['Más','Menos'],line:true} };
const numeric=x=>typeof x==='number'&&Number.isFinite(x)&&x>0&&x<=10000?x:null;
const safeText=(x,n=80)=>typeof x==='string'?x.trim().slice(0,n):'';
export function marketReferences(payload,at=Date.now()){
 const raw=payload?.match?.odds?.markets;const groups=[];
 for(const g of Array.isArray(raw)?raw.slice(0,30):[]){const spec=Object.hasOwn(fields,g?.key)?fields[g.key]:null;if(!spec||!Array.isArray(g.rows))continue;
  const rows=[];for(const r of g.rows.slice(0,30)){const company=safeText(r?.company);const values=spec.keys.map(k=>numeric(r?.[k]));const line=spec.line?safeText(String(r?.line??''),20):'';
   if(!company||values.some(v=>v===null||spec.decimal&&v<=1)||spec.line&&!/^[+-]?\d+(?:\.\d+)?(?:\s*\/\s*[+-]?\d+(?:\.\d+)?)?$/.test(line))continue;
   rows.push({company,line,values});}
  if(rows.length)groups.push({key:g.key,title:spec.title,labels:spec.labels,decimal:!!spec.decimal,rows});}
 const stamp=Date.parse(payload?.updated??'');return {groups,receivedAt:at,providerAt:Number.isFinite(stamp)&&stamp<=at+60000?stamp:null};
}
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function referencesHTML(m,now=Date.now()){
 const ref=m.ssReferences;if(!m.ssSlug)return '<p class="feed-note">SportScore: sin encuentro vinculado de forma inequívoca.</p>';
 if(!ref)return '<p class="feed-note">SportScore: consultando referencias…</p>';
 if(ref.failed)return '<p class="feed-note">SportScore: detalle no disponible o identidad no confirmada.</p>';
 if(now-ref.receivedAt>120000)return '<p class="feed-note">SportScore: consulta vencida; esperando actualización.</p>';
 if(!ref.groups.length)return '<p class="feed-note">SportScore: no devolvió mercados reconocidos para este encuentro.</p>';
 const stamp=ref.providerAt?new Date(ref.providerAt).toLocaleString('es-CL',{timeZone:'America/Santiago'}):'no informada';
 return `<details><summary>Comparación de mercados · SportScore</summary><p class="feed-note">Consulta recibida: ${esc(new Date(ref.receivedAt).toLocaleString('es-CL',{timeZone:'America/Santiago'}))} (Chile). Actualización declarada por el proveedor: ${esc(stamp)}. No utilizables en tickets.</p>${ref.groups.map(g=>`<section class="ss-ref-group"><h4>${esc(g.title)}</h4>${!g.decimal?'<p class="feed-note">Valores originales; formato no confirmado. No se convierten a decimal.</p>':''}<div class="ss-ref-scroll"><table><thead><tr><th>Fuente</th>${g.decimal?'':'<th>Línea</th>'}${g.labels.map(l=>`<th>${esc(l)}</th>`).join('')}</tr></thead><tbody>${g.rows.map(r=>`<tr><td>${esc(r.company)}</td>${g.decimal?'':`<td>${esc(r.line)}</td>`}${r.values.map(v=>`<td>${esc(v.toFixed(2))}</td>`).join('')}</tr>`).join('')}</tbody></table></div></section>`).join('')}<p class="feed-note"><a href="https://sportscore.com/" rel="dofollow">Powered by SportScore</a> · Consulta informativa, no es un feed de liquidación.</p></details>`;
}
