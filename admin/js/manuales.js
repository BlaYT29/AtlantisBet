import {client} from '../../assets/js/supabase-client.js?v=180';

const $ = id => document.getElementById(id);
const form = $('manualForm');

let rows = [];
let editing = null;
let busy = false;
let activeUser = null;

const fields = [
  'country_key',
  'competition',
  'home',
  'away',
  'kickoff',
  'status',
  'max_stake_per_user_clp',
  'home_score',
  'away_score',
  'minute',
  'reference_home',
  'reference_draw',
  'reference_away'
];

const numeric = new Set([
  'max_stake_per_user_clp',
  'home_score',
  'away_score',
  'minute',
  'reference_home',
  'reference_draw',
  'reference_away'
]);

const node = (tag, text) => {
  const n = document.createElement(tag);
  if (text != null) n.textContent = text;
  return n;
};

const labels = {
  scheduled: 'Programado',
  live: 'En juego',
  finished: 'Finalizado',
  postponed: 'Aplazado',
  suspended: 'Suspendido',
  cancelled: 'Cancelado',
  abandoned: 'Abandonado'
};

function lock(message) {
  activeUser = null;
  editing = null;
  rows = [];
  HTMLFormElement.prototype.reset.call(form);
  $('workspace').hidden = true;
  $('list').replaceChildren();
  $('audit').replaceChildren();
  $('gate').textContent = message;
}

async function permit() {
  const {data, error} = await client.auth.getUser();
  if (error || !data?.user || data.user.app_metadata?.atlantis_admin !== true) {
    lock('Acceso denegado.');
    throw Error('Acceso denegado.');
  }
  const {data: ok, error: e} = await client.rpc('atlantis_admin_read_enabled');
  if (e || ok !== true) {
    lock('No se pudo validar el permiso administrativo.');
    throw Error('No se pudo validar el permiso administrativo.');
  }
  activeUser = data.user.id;
  return activeUser;
}

function localDate(s) {
  const d = new Date(s);
  return new Date(+d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

function feedback(s, error = false) {
  $('feedback').textContent = s;
  $('feedback').dataset.error = String(error);
}

function reset() {
  editing = null;
  HTMLFormElement.prototype.reset.call(form);
  $('formTitle').textContent = 'Nuevo encuentro';
  feedback('');
}

function edit(r) {
  if (busy || r.archived) return;
  editing = r;
  for (const key of fields) {
    if (!form.elements[key]) continue;
    form.elements[key].value = key === 'kickoff' ? localDate(r[key]) : (r[key] ?? '');
  }
  $('formTitle').textContent = 'Editar encuentro';
  feedback('');
  form.scrollIntoView({block: 'start', behavior: 'smooth'});
}

function formatOddsSummary(item) {
  const parts = [];
  if (item.reference_home != null) parts.push(`1: ${item.reference_home}`);
  if (item.reference_draw != null) parts.push(`X: ${item.reference_draw}`);
  if (item.reference_away != null) parts.push(`2: ${item.reference_away}`);
  return parts.length ? parts.join(' · ') : 'Sin cuotas manuales';
}

function formatCapSummary(item) {
  if (item.max_stake_per_user_clp == null) return 'Sin tope por cuenta';
  return `Tope/cuenta: $${Number(item.max_stake_per_user_clp).toLocaleString('es-CL')} CLP`;
}

async function refresh() {
  const uid = await permit();
  const [r, a] = await Promise.all([
    client.from('atl_manual_fixtures').select('*').order('kickoff', {ascending: false}).limit(100),
    client.from('atl_manual_fixture_audit').select('fixture_id,action,before_data,after_data,changed_at,actor').order('changed_at', {ascending: false}).limit(30)
  ]);

  if (activeUser !== uid) return;
  if (r.error || a.error) {
    throw Error('No se pudieron consultar encuentros o auditoría. Comprueba la migración V0.26 y la conexión.');
  }

  rows = r.data || [];
  $('list').replaceChildren();

  const visible = rows.filter(x => $('showArchived').checked || !x.archived);
  for (const item of visible) {
    const box = node('div');
    box.className = 'manual-item';
    const info = node('div');
    info.append(
      node('strong', item.home + ' — ' + item.away),
      node('small', `${item.competition} · ${new Date(item.kickoff).toLocaleString('es-CL')} · ${labels[item.status] || item.status} · ${item.home_score ?? '—'} : ${item.away_score ?? '—'} · ${formatOddsSummary(item)} · ${formatCapSummary(item)} · Rev. ${item.revision}${item.archived ? ' · Archivado' : ''}`)
    );

    const actions = node('div');
    actions.className = 'manual-row-actions';
    if (!item.archived) {
      const b = node('button', 'Editar');
      b.onclick = () => edit(item);
      const archive = node('button', 'Archivar');
      archive.onclick = () => archiveFixture(item, archive);
      actions.append(b, archive);
    }
    box.append(info, actions);
    $('list').append(box);
  }

  if (!visible.length) {
    $('list').textContent = 'No hay encuentros propios registrados.';
  }

  $('audit').replaceChildren();
  for (const item of a.data || []) {
    const d = node('details');
    d.append(
      node('summary', `${new Date(item.changed_at).toLocaleString('es-CL')} · ${item.action === 'INSERT' ? 'Creación' : item.after_data.archived && !item.before_data?.archived ? 'Archivado' : 'Corrección'} · ${item.after_data.home} — ${item.after_data.away}`),
      node('p', 'Administrador: ' + item.actor),
      node('pre', JSON.stringify({anterior: item.before_data, actual: item.after_data}, null, 2))
    );
    $('audit').append(d);
  }

  if (!a.data?.length) {
    $('audit').textContent = 'Todavía no hay cambios registrados.';
  }
}

async function archiveFixture(item, btn) {
  if (busy || !confirm('¿Archivar este encuentro? Se ocultará del portal y conservará su auditoría.')) return;
  busy = true;
  btn.disabled = true;
  try {
    await permit();
    const {data, error} = await client
      .from('atl_manual_fixtures')
      .update({archived: true})
      .eq('id', item.id)
      .eq('revision', item.revision)
      .select('id');

    if (error || !data?.length) {
      throw Error(error?.message || 'El registro cambió; actualiza la lista.');
    }
    if (editing?.id === item.id) reset();
    feedback('Encuentro archivado.');
    try {
      await refresh();
    } catch {
      feedback('Encuentro archivado. Actualiza la lista para ver el cambio.');
    }
  } catch (e) {
    feedback(e.message, true);
  } finally {
    busy = false;
    btn.disabled = false;
  }
}

form.onsubmit = async e => {
  e.preventDefault();
  if (busy) return;
  busy = true;
  const btn = form.querySelector('[type=submit]');
  btn.disabled = true;

  try {
    const uid = await permit();
    const data = {};

    for (const k of fields) {
      if (!form.elements[k]) continue;
      const raw = String(form.elements[k].value ?? '').trim();
      data[k] = numeric.has(k)
        ? (raw === '' ? null : Number(raw))
        : (k === 'kickoff' ? new Date(raw).toISOString() : raw);
    }

    if (data.home.toLowerCase() === data.away.toLowerCase()) {
      throw Error('Los equipos deben ser diferentes.');
    }

    if (data.max_stake_per_user_clp !== null && data.max_stake_per_user_clp < 500) {
      throw Error('El límite por cuenta debe ser de al menos $500 CLP o dejarse vacío.');
    }

    const factors = [data.reference_home, data.reference_draw, data.reference_away].filter(x => x !== null);
    if (factors.length === 1) {
      throw Error('Ingresa al menos dos cuotas (por ejemplo Local y Visita, o Local, Empate y Visita) o déjalas vacías.');
    }

    if ((data.home_score === null) !== (data.away_score === null)) {
      throw Error('Completa ambos marcadores.');
    }

    if (['live', 'finished'].includes(data.status) && data.home_score === null) {
      throw Error('Se requiere marcador.');
    }

    const req = editing
      ? client.from('atl_manual_fixtures').update(data).eq('id', editing.id).eq('revision', editing.revision)
      : client.from('atl_manual_fixtures').insert(data);

    const {data: saved, error} = await req.select('id');
    if (activeUser !== uid) return;
    if (error || !saved?.length) {
      throw Error(error?.message || 'El registro cambió. Actualiza la lista antes de editar.');
    }

    reset();
    feedback('Encuentro guardado.');
    try {
      await refresh();
    } catch {
      feedback('Encuentro guardado. Actualiza la lista para ver el cambio.');
    }
  } catch (e) {
    feedback(e.message, true);
  } finally {
    busy = false;
    btn.disabled = false;
  }
};

$('clearManual').onclick = () => {
  if (!busy) reset();
};
$('showArchived').onchange = () => refresh().catch(e => feedback(e.message, true));
$('refresh').onclick = () => refresh().catch(e => feedback(e.message, true));

client.auth.onAuthStateChange((event, session) => {
  if (event === 'SIGNED_OUT' || (activeUser && session?.user?.id !== activeUser)) {
    lock('Sesión cerrada o modificada.');
  }
});

(async () => {
  await permit();
  $('workspace').hidden = false;
  $('gate').textContent = 'Acceso autorizado';
  await refresh();
})().catch(e => {
  $('gate').textContent = e.message;
});
