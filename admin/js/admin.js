// ============================================================================
// ATLANTIS ADMIN - PANEL PRINCIPAL (admin/js/admin.js)
// Incluye vistas administrativas, retiros CLP, puntos ATL y "Cuotas y mercados".
// ============================================================================

import {read as readQA,subscribe as subscribeQA,isLocal as localQA} from '../../qa/shared.mjs';
import {markup as abonosMarkup,mount as mountAbonos} from './abonos-qa.mjs?v=600';
import {healthMarkup,loadSourceHealth} from './source-health.js?v=420';
import {secondaryMarkup,initSecondary} from './secondary-source.js?v=750';
import {historyMarkup,initHistory,invoke as invokeQA} from './checkout-history.js?v=390';
import {checkoutMarkup,initCheckout} from './checkout-test.js?v=460';
import {matches,leagues,name,label,loadSports,feedError} from '../../assets/js/data.js?v=810';
import {showQuota} from './quota.js?v=760';
import {client} from '../../assets/js/supabase-client.js?v=180';

const $ = id => document.getElementById(id);
const icons = {
  home: 'M3 10 12 3l9 7v10H3z M9 20v-7h6v7',
  ball: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M8 9l4-3 4 3-2 5h-4z M12 6V3 M8 9 4 8 M10 14l-4 4 M14 14l4 4 M16 9l4-1',
  list: 'M5 5h14M5 12h14M5 19h14',
  user: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8z M4 21v-2a8 8 0 0 1 16 0v2',
  shield: 'M12 3 4 6v6c0 4 4 7 8 9 4-2 8-5 8-9V6z',
  chart: 'M4 20V4M4 20h17M8 16v-4m5 4V8m5 8V5',
  help: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2 M12 17h.01',
  wallet: 'M3 7h18v11H3z M3 11h18'
};
const icon = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[k]}"/></svg>`;

// Estructura de navegación del menú lateral izquierdo
const groups = [
  ['General', [
    ['resumen', 'Resumen ejecutivo', 'home'],
    ['usuarios', 'Usuarios', 'user'],
    ['puntos', 'Puntos gratuitos', 'chart'],
    ['verificaciones', 'Verificaciones', 'shield'],
    ['auditoria', 'Auditoría', 'list']
  ]],
  ['Finanzas', [
    ['retiros', 'Solicitudes de retiro', 'wallet']
  ]],
  ['Deportes', [
    ['partidos', 'Encuentros', 'ball'],
    ['cuotas', 'Cuotas y mercados', 'chart'],
    ['competiciones', 'Competiciones', 'list'],
    ['estadisticas', 'Estadísticas deportivas', 'chart'],
    ['segunda-fuente', 'Segunda fuente', 'ball']
  ]],
  ['Pruebas técnicas', [
    ['checkout', 'Checkout de prueba', 'shield'],
    ['pagos-qa', 'Movimientos de prueba', 'chart'],
    ['abonos-qa', 'Abonos y retiros', 'chart']
  ]],
  ['Soporte y seguridad', [
    ['soporte', 'Centro de ayuda', 'help'],
    ['configuracion', 'Configuración', 'shield']
  ]]
];

const pages = groups.flatMap(x => x[1]);
const escape = s => String(s ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
}[c]));
const status = s => `<span class="tag ${s === 'live' ? 'live' : s === 'scheduled' ? 'pending' : ''}">${label[s] || 'Desconocido'}</span>`;
const panel = (title, desc, body) => `<section class="panel"><h2>${title}</h2><p>${desc}</p>${body}</section>`;
const lines = items => items.map(([a, b]) => `<div class="line"><span>${escape(a)}</span><b>${escape(b)}</b></div>`).join('');
const counts = () => ['scheduled', 'live', 'finished'].map(s => [label[s], matches.filter(m => m.status === s).length]);
const chart = items => items.map(([k, n]) => `<div class="barrow"><span>${escape(k)}</span><div class="bartrack"><span style="width:${100 * n / Math.max(1, ...items.map(x => x[1]))}%"></span></div><b>${n}</b></div>`).join('');
const dayKey = d => {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago', year: 'numeric', month: '2-digit', day: '2-digit' })
      .formatToParts(d)
      .map(p => [p.type, p.value])
  );
  return `${parts.year}-${parts.month}-${parts.day}`;
};
const displayDate = d => new Intl.DateTimeFormat('es-CL', { timeZone: 'America/Santiago', dateStyle: 'short', timeStyle: 'short' }).format(d);
const table = rows => `<div class="tablewrap"><table><thead><tr><th>Encuentro</th><th>Competición</th><th>Fecha y hora</th><th>Estado</th><th>Marcador</th></tr></thead><tbody>${rows.map(m => `<tr><td data-label="Encuentro"><b>${escape(m.home)} — ${escape(m.away)}</b><small>${escape(m.id)}</small></td><td data-label="Competición">${escape(m.competition || name(m.league))}</td><td data-label="Fecha y hora">${escape(displayDate(m.date))}</td><td data-label="Estado">${status(m.status)}</td><td data-label="Marcador">${escape(m.score)}</td></tr>`).join('') || '<tr><td colspan="5">Sin coincidencias.</td></tr>'}</tbody></table></div>`;
const metric = (title, value, k, desc) => `<div class="metric"><span class="symbol">${icon(k)}</span><small>${title}</small><strong>${value}</strong><p>${desc}</p></div>`;
const fmtCLP = n => new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP' }).format(n);

function notifyAdmin(title, msg) {
  let host = document.getElementById('adminRealtimeToast');
  if (!host) {
    host = document.createElement('div');
    host.id = 'adminRealtimeToast';
    host.setAttribute('role', 'status');
    host.style.cssText = 'position:fixed;top:16px;right:16px;z-index:99999;max-width:360px;padding:12px 16px;border-radius:10px;background:#132b3a;color:#e6f7ff;border:1px solid #45cfc9;box-shadow:0 10px 28px rgba(0,0,0,.45);font-size:13px';
    document.body.appendChild(host);
  }
  host.innerHTML = `<strong>${escape(title)}</strong><div style="margin-top:4px;opacity:.9">${escape(msg)}</div>`;
  clearTimeout(host._t);
  host._t = setTimeout(() => host.remove(), 8000);
}

let adminRtChannel = null;
function subscribeAdminRealtime() {
  if (adminRtChannel) return;
  adminRtChannel = client.channel('admin-finance-rt')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'withdrawal_requests' }, payload => {
      const r = payload.new || {};
      notifyAdmin('Nuevo retiro solicitado', `${fmtCLP(Number(r.amount_clp || 0))} · ${r.bank || ''} (${r.holder_name || ''})`);
      const box = $('withdrawalsAdminList');
      if (box && current === 'retiros') void loadWithdrawals(box);
    })
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'mp_deposits' }, payload => {
      const d = payload.new || {};
      notifyAdmin('Nuevo movimiento de depósito', `Monto: ${fmtCLP(Number(d.amount_clp || d.amount || 0))}`);
    })
    .subscribe();
}

let current = 'resumen';
const visit = () => {
  const requested = location.hash.slice(1);
  current = pages.some(x => x[0] === requested) ? requested : 'resumen';
  render();
};

function render() {
  const title = pages.find(x => x[0] === current)[1];
  $('title').textContent = title;
  $('crumb').textContent = title;
  $('subtitle').textContent = 'Administración de cuentas y estado operativo del portal.';
  $('nav').innerHTML = groups.map(([group, items]) => `<div class="navlabel">${group}</div>${items.map(([id, itemTitle, k]) => `<button class="navitem ${id === current ? 'active' : ''}" data-page="${id}" ${id === current ? 'aria-current="page"' : ''}>${icon(k)}${itemTitle}</button>`).join('')}`).join('') + `<div class="navlabel">Operaciones</div><a class="navitem navlink" href="operaciones.html">${icon('list')}Centro de sincronización</a><a class="navitem navlink" href="manuales.html">${icon('ball')}Encuentros propios</a>`;

  let b = '';
  if (current === 'resumen') {
    b = `<div class="metrics">${metric('Perfiles registrados', '—', 'user', 'Fuente: Supabase')}${metric('Identidades aprobadas', '—', 'shield', 'Fuente: Supabase')}${metric('Revisión pendiente', '—', 'list', 'Fuente: Supabase')}${metric('Acreditado QA', '—', 'chart', 'Últimas 100 órdenes de prueba')}</div><div id="qaPendingOverview" class="notice" role="status"></div><div id="accountOverview" class="notice" role="status">Consultando datos de cuentas…</div><div class="columns overview-graphs">${panel('Verificaciones de identidad', 'Estado de registros de verificación.', '<div id="verifyChart" role="status">Cargando…</div>')}${panel('Movimientos de software QA', 'Últimas 100 órdenes de prueba · no son ingresos.', '<div id="qaOverview" role="status">Cargando…</div><a class="overview-link" href="#pagos-qa">Ver movimientos →</a>')}</div><div class="columns">${panel('Estado de servicios', 'Estado del entorno actual.', lines([['Supabase Auth', 'Sesión validada'], ['Fuente deportiva', feedError ? 'No disponible' : matches.length ? 'Datos importados' : 'Sin datos importados'], ['Revisión documental', 'Validación técnica'], ['Operaciones monetarias', 'Retiros y depósitos CLP']]))}${panel('Áreas de gestión', 'Accesos rápidos.', `<div class="quick-actions"><a href="#retiros">Solicitudes de retiro CLP →</a><a href="#usuarios">Usuarios y perfiles →</a><a href="operaciones.html">Sincronización y revisión documental →</a><a href="#verificaciones">Estado de verificación →</a><a href="#partidos">Calendario deportivo →</a><a href="#cuotas">Cuotas y mercados →</a><a href="manuales.html">Encuentros propios →</a><a href="#auditoria">Auditoría y controles →</a><a href="#pagos-qa">Movimientos de prueba BLACORP →</a></div>`)}</div>${healthMarkup()}${panel('Consumo API-Football', 'Control de solicitudes del servidor.', '<div id="quotaPanel" role="status"></div>')}${panel('Actividad deportiva', 'Registros importados de la fuente deportiva.', chart(counts()))}`;
  } else if (current === 'retiros') {
    b = panel('Solicitudes de retiro (CLP)', 'Revisión y gestión de retiros solicitados por usuarios.', `<div class="tools"><button type="button" id="reloadWithdrawalsBtn">Actualizar lista</button></div><div id="withdrawalsAdminList" role="status">Consultando solicitudes de retiro…</div>`);
  } else if (current === 'puntos') {
    b = panel('Puntos gratuitos por cuenta', 'Asignación manual de ATL gratuitos, no comprables, transferibles ni canjeables. No existen abonos monetarios ni retiros.', '<div id="recreationAdmin" role="status">Consultando Supabase…</div>');
  } else if (current === 'segunda-fuente') {
    b = secondaryMarkup();
  } else if (current === 'checkout') {
    b = checkoutMarkup();
  } else if (current === 'pagos-qa') {
    b = historyMarkup();
  } else if (current === 'abonos-qa') {
    b = abonosMarkup();
  } else if (current === 'usuarios' || current === 'verificaciones') {
    b = panel(current === 'usuarios' ? 'Directorio de perfiles' : 'Estado de verificaciones', 'El nombre de perfil no acredita identidad. La revisión documental se consulta desde Operaciones.', `<div id="accountRows" role="status">Consultando Supabase…</div><p><a href="operaciones.html">Abrir revisión documental privada →</a></p>`);
  } else if (current === 'partidos') {
    b = panel('Calendario deportivo', 'Filtra por nombre, competición, fecha o estado. <a href="operaciones.html">Importar y actualizar encuentros →</a> · <a href="manuales.html">Encuentros propios →</a>', `<div class="tools"><input id="q" placeholder="Buscar equipo o competición" aria-label="Buscar equipo"><select id="status" aria-label="Estado"><option value="">Todos los estados</option>${Object.keys(label).map(s => `<option value="${s}">${label[s]}</option>`).join('')}</select><label class="date-filter">Desde<input type="date" id="fromDay"></label><label class="date-filter">Hasta<input type="date" id="toDay"></label><button id="clearFilters" type="button">Limpiar filtros</button></div><p id="filterMessage" role="status"></p><div id="results">${table(matches)}</div>`);
  } else if (current === 'cuotas') {
    b = panel('Cuotas y mercados', 'Revisa y edita cuotas 1X2, Ambos anotan y Total de goles para partidos vigentes de API/feed y manuales.', '<div id="oddsAdminRoot" role="status">Cargando partidos y cuotas…</div>');
  } else if (current === 'competiciones') {
    b = panel('Catálogo de competiciones', 'Cantidad de encuentros importados por grupo.', lines([...new Map(matches.map(m => [m.competitionId, m.competition])).entries()].map(([id, n]) => [n, String(matches.filter(m => m.competitionId === id).length)])));
  } else if (current === 'estadisticas') {
    b = `<div class="columns">${panel('Encuentros por estado', 'Distribución de encuentros importados.', chart(counts()))}${panel('Encuentros por competición', 'Cantidad de registros importados.', chart(leagues.map(([k, n]) => [n, matches.filter(m => m.league === k).length])))}</div>`;
  } else {
    const contents = {
      usuarios: ['Gestión de cuentas', 'Acceso administrativo no habilitado. No se consultan cuentas ni correos personales.'],
      verificaciones: ['Revisión de seguridad', 'No se solicitan ni almacenan documentos de identidad en esta vista.'],
      auditoria: ['Registro de auditoría', 'La auditoría real debe generarse en el servidor y protegerse de cambios no autorizados.'],
      soporte: ['Centro de ayuda', 'El portal incluye preguntas frecuentes y recuperación de acceso. No se muestran conversaciones privadas.'],
      configuracion: ['Configuración del panel', 'Esta vista no utiliza credenciales privilegiadas ni permite modificar el servidor.']
    };
    const [a, c] = contents[current];
    b = panel(a, 'Módulo de revisión', `<div class="notice">${c}</div><div class="empty"><a href="operaciones.html">Abrir gestión de información →</a></div>`);
  }

  $('content').innerHTML = b;

  if (current === 'retiros') {
    $('reloadWithdrawalsBtn').onclick = () => void loadWithdrawals($('withdrawalsAdminList'));
    void loadWithdrawals($('withdrawalsAdminList'));
  }
  if (current === 'puntos') void loadRecreationAdmin($('recreationAdmin'));
  if (current === 'cuotas') void loadOddsAdmin($('oddsAdminRoot'));
  if (current === 'segunda-fuente') initSecondary(matches);
  if (current === 'checkout') initCheckout();
  if (current === 'pagos-qa') initHistory();
  if (current === 'abonos-qa') mountAbonos();

  if (current === 'resumen') {
    const target = $('qaPendingOverview');
    if (target) {
      const refresh = () => {
        if (!target.isConnected) return;
        const n = localQA() ? readQA().requests.filter(r => r.status === 'pending').length : 0;
        target.replaceChildren();
        if (localQA()) {
          target.append(document.createTextNode(n + ' solicitudes pendientes de la cuenta ficticia · '));
          const a = document.createElement('a');
          a.href = '#abonos-qa';
          a.textContent = 'Revisar solicitudes';
          target.append(a);
        } else {
          target.hidden = true;
        }
      };
      refresh();
      const unsubscribe = subscribeQA(() => {
        if (!target.isConnected) {
          unsubscribe();
          return;
        }
        refresh();
      });
    }
    showQuota($('quotaPanel'));
    loadSourceHealth($('sourceHealth'));
    loadQASummary($('qaOverview'));
  }

  if (['resumen', 'usuarios', 'verificaciones'].includes(current)) loadAccounts(current);

  if (current === 'partidos') {
    const filter = () => {
      const from = $('fromDay').value, to = $('toDay').value;
      if (from && to && from > to) {
        $('filterMessage').textContent = 'La fecha inicial no puede ser posterior a la final.';
        $('results').innerHTML = table([]);
        return;
      }
      const rows = matches.filter(m =>
        (!from || dayKey(m.date) >= from) &&
        (!to || dayKey(m.date) <= to) &&
        (!$('status').value || m.status === $('status').value) &&
        `${m.home} ${m.away} ${m.competition || name(m.league)}`.toLowerCase().includes($('q').value.trim().toLowerCase())
      );
      $('results').innerHTML = table(rows);
      $('filterMessage').textContent = rows.length + ' encuentros · hora de Santiago';
    };
    $('q').oninput = filter;
    $('status').onchange = filter;
    $('fromDay').onchange = filter;
    $('toDay').onchange = filter;
    $('clearFilters').onclick = () => {
      for (const id of ['q', 'status', 'fromDay', 'toDay']) $(id).value = '';
      filter();
    };
    filter();
  }
}

// ============================================================================
// FUNCIÓN PRINCIPAL DE CUOTAS Y MERCADOS (#cuotas)
// - Incluye líneas de Total de goles: 1.5, 2.0, 2.5, 3.0, 3.5, 4.0, 4.5, 5.0, 5.5, 6.0, 6.5.
// - Mantiene cuotas manuales aunque la API no entregue ese mercado o línea.
// ============================================================================
async function loadOddsAdmin(root) {
  if (!root) return;
  root.textContent = 'Cargando partidos y cuotas…';

  const [{ data: oddsRows, error: oErr }, { data: manualRows, error: mErr }] = await Promise.all([
    client.from('atl_sports_odds').select('fixture_id,bookmaker_id,home,draw,away,extra_markets,fetched_at'),
    client.from('atl_manual_fixtures').select('id,competition,home,away,kickoff,status,archived,reference_home,reference_draw,reference_away').eq('archived', false)
  ]);

  if (!root.isConnected) return;
  if (oErr || mErr) {
    root.textContent = 'No se pudieron cargar las cuotas desde Supabase.';
    return;
  }

  // Mezcla de cuotas de API y cuotas manuales (bookmaker_id = 999):
  // Si existe fila manual (999), toma sus valores y conserva extra_markets.
  const oddsByFixture = new Map();
  for (const r of (oddsRows || [])) {
    const prev = oddsByFixture.get(r.fixture_id);
    if (!prev) {
      oddsByFixture.set(r.fixture_id, { ...r });
    } else if (Number(r.bookmaker_id) === 999) {
      oddsByFixture.set(r.fixture_id, {
        ...prev,
        ...r,
        home: r.home ?? prev.home,
        draw: r.draw ?? prev.draw,
        away: r.away ?? prev.away,
        extra_markets: {
          ...(prev.extra_markets || {}),
          ...(r.extra_markets || {})
        }
      });
    } else if (Number(prev.bookmaker_id) === 999) {
      prev.extra_markets = {
        ...(r.extra_markets || {}),
        ...(prev.extra_markets || {})
      };
    }
  }

  const nowMs = Date.now();
  const cutoffPastMs = nowMs - (3 * 60 * 60 * 1000);

  const feedItems = (matches || []).map(m => {
    const numId = Number(String(m.id || '').replace(/\D+/g, ''));
    const od = oddsByFixture.get(numId);
    const ex = od?.extra_markets || {};
    const ts = m.date ? new Date(m.date).getTime() : 0;
    const isFinished =
      m.status === 'finished' ||
      m.status === 'cancelled' ||
      m.status === 'abandoned' ||
      (ts > 0 && ts < cutoffPastMs && m.status !== 'live');
    const started = m.status !== 'scheduled' || (ts > 0 && nowMs >= ts);

    return {
      source: 'feed',
      key: String(numId || m.id),
      title: `${m.home} — ${m.away}`,
      league: m.competition || name(m.league),
      ts,
      dateText: ts > 0 ? displayDate(new Date(ts)) : '—',
      started,
      isFinished,
      statusText: isFinished ? 'Finalizado / Pasado' : (started ? 'Iniciado / Bloqueado' : 'Programado'),
      home: od?.home ?? m.odds?.home ?? '',
      draw: od?.draw ?? m.odds?.draw ?? '',
      away: od?.away ?? m.odds?.away ?? '',
      extraMarkets: ex
    };
  });

  const manualLabels = {
    scheduled: 'Programado',
    live: 'En juego',
    finished: 'Finalizado',
    postponed: 'Aplazado',
    suspended: 'Suspendido',
    cancelled: 'Cancelado',
    abandoned: 'Abandonado'
  };

  const manualItems = (manualRows || []).map(mf => {
    const ts = mf.kickoff ? new Date(mf.kickoff).getTime() : 0;
    const isFinished =
      mf.status === 'finished' ||
      mf.status === 'cancelled' ||
      mf.status === 'abandoned' ||
      (ts > 0 && ts < cutoffPastMs && mf.status !== 'live');
    const started = mf.status !== 'scheduled' || (ts > 0 && nowMs >= ts);

    return {
      source: 'manual',
      key: mf.id,
      title: `${mf.home} — ${mf.away}`,
      league: mf.competition || 'Manual',
      ts,
      dateText: ts > 0 ? displayDate(new Date(ts)) : '—',
      started,
      isFinished,
      statusText: isFinished ? 'Finalizado / Pasado' : (started ? 'Iniciado / Bloqueado' : (manualLabels[mf.status] || mf.status)),
      home: mf.reference_home ?? '',
      draw: mf.reference_draw ?? '',
      away: mf.reference_away ?? '',
      extraMarkets: {}
    };
  });

  const seen = new Set();
  const all = [...manualItems, ...feedItems]
    .filter(it => {
      const sig = `${it.source}|${it.title.toLowerCase()}|${it.dateText}`;
      if (seen.has(sig)) return false;
      seen.add(sig);
      return true;
    })
    .sort((a, b) => {
      if (a.isFinished !== b.isFinished) return a.isFinished ? 1 : -1;
      return (a.ts || Number.MAX_SAFE_INTEGER) - (b.ts || Number.MAX_SAFE_INTEGER);
    });

  // Todas las líneas de Total de goles solicitadas
  const goalLines = ['1.5', '2.0', '2.5', '3.0', '3.5', '4.0', '4.5', '5.0', '5.5', '6.0', '6.5'];
  let page = 0;
  const pageSize = 25;
  let selectedItem = null;

  const parseOdd = raw => {
    if (raw == null) return null;
    const cleaned = String(raw).replace(',', '.').trim();
    if (!cleaned) return null;
    const n = Number(cleaned);
    return Number.isFinite(n) && n > 1 ? Number(n.toFixed(2)) : NaN;
  };

  const renderEditor = () => {
    const host = root.querySelector('#oddsEditorBox');
    if (!selectedItem) {
      host.innerHTML = '';
      return;
    }
    const ex = selectedItem.extraMarkets || {};
    const goalsObj = ex.total_goals || {};

    host.innerHTML = `
      <section class="panel" style="margin-top:14px;border:1px solid rgba(69,207,201,.35)">
        <div style="display:flex;justify-content:space-between;gap:10px;align-items:center;flex-wrap:wrap">
          <div>
            <h3 style="margin:0">Editar cuotas: ${escape(selectedItem.title)}</h3>
            <small>${escape(selectedItem.league)} · ${escape(selectedItem.dateText)} · ${escape(selectedItem.statusText)}</small>
          </div>
          <button type="button" id="closeOddsEditor">Cerrar editor</button>
        </div>

        <h4 style="margin:14px 0 6px">1. Resultado del partido (1 / X / 2)</h4>
        <div class="tools">
          <label>Local (1) <input type="text" inputmode="decimal" id="edHome" value="${escape(selectedItem.home)}" placeholder="Ej. 2.10" style="width:90px"></label>
          <label>Empate (X) <input type="text" inputmode="decimal" id="edDraw" value="${escape(selectedItem.draw)}" placeholder="Ej. 3.20" style="width:90px"></label>
          <label>Visita (2) <input type="text" inputmode="decimal" id="edAway" value="${escape(selectedItem.away)}" placeholder="Ej. 3.40" style="width:90px"></label>
        </div>

        <h4 style="margin:14px 0 6px">2. Ambos anotan</h4>
        <div class="tools">
          <label>Sí anotan ambos <input type="text" inputmode="decimal" id="edBttsYes" value="${escape(ex.btts_yes ?? '')}" placeholder="Ej. 1.80" style="width:90px"></label>
          <label>No anotan ambos <input type="text" inputmode="decimal" id="edBttsNo" value="${escape(ex.btts_no ?? '')}" placeholder="Ej. 1.95" style="width:90px"></label>
        </div>

        <h4 style="margin:14px 0 6px">3. Total de goles (elige las líneas que quieras cargar)</h4>
        <div class="tablewrap">
          <table>
            <thead>
              <tr>
                <th>Línea de goles</th>
                <th>Más de (cuota)</th>
                <th>Menos de (cuota)</th>
              </tr>
            </thead>
            <tbody>
              ${goalLines.map(line => {
                const rowG = goalsObj[line] || {};
                return `
                  <tr data-goal-line="${escape(line)}">
                    <td><b>Total goles ${escape(line)}</b></td>
                    <td><input type="text" inputmode="decimal" class="g-over" value="${escape(rowG.over ?? '')}" placeholder="Ej. 1.85" style="width:95px"></td>
                    <td><input type="text" inputmode="decimal" class="g-under" value="${escape(rowG.under ?? '')}" placeholder="Ej. 1.90" style="width:95px"></td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>

        <div class="tools" style="margin-top:14px">
          <button type="button" id="saveAllOddsBtn">Guardar todas las cuotas</button>
        </div>
      </section>
    `;

    host.querySelector('#closeOddsEditor').onclick = () => {
      selectedItem = null;
      renderEditor();
    };

    host.querySelector('#saveAllOddsBtn').onclick = async () => {
      const h = parseOdd(host.querySelector('#edHome').value);
      const d = parseOdd(host.querySelector('#edDraw').value);
      const a = parseOdd(host.querySelector('#edAway').value);
      const by = parseOdd(host.querySelector('#edBttsYes').value);
      const bn = parseOdd(host.querySelector('#edBttsNo').value);

      if ([h, d, a, by, bn].some(v => Number.isNaN(v)) || h == null || a == null) {
        alert('Revisa las cuotas: Local y Visita son obligatorias (mayores a 1.00) y cualquier cuota cargada debe ser mayor a 1.00.');
        return;
      }

      const totalGoals = {};
      for (const tr of host.querySelectorAll('[data-goal-line]')) {
        const lineKey = tr.dataset.goalLine;
        const ov = parseOdd(tr.querySelector('.g-over').value);
        const un = parseOdd(tr.querySelector('.g-under').value);
        if (Number.isNaN(ov) || Number.isNaN(un)) {
          alert(`Revisa las cuotas de Total de goles (${lineKey}): deben ser mayores a 1.00.`);
          return;
        }
        if (ov != null || un != null) {
          totalGoals[lineKey] = {};
          if (ov != null) totalGoals[lineKey].over = ov;
          if (un != null) totalGoals[lineKey].under = un;
        }
      }

      const extraMarkets = { ...(selectedItem.extraMarkets || {}) };
      if (by != null) extraMarkets.btts_yes = by; else delete extraMarkets.btts_yes;
      if (bn != null) extraMarkets.btts_no = bn; else delete extraMarkets.btts_no;
      if (Object.keys(totalGoals).length) extraMarkets.total_goals = totalGoals; else delete extraMarkets.total_goals;

      const btn = host.querySelector('#saveAllOddsBtn');
      btn.disabled = true;
      try {
        const { error } = await client.rpc('atl_admin_save_odds', {
          p_source: selectedItem.source,
          p_fixture_key: String(selectedItem.key),
          p_home: h,
          p_draw: d,
          p_away: a,
          p_extra_markets: extraMarkets
        });
        if (error) throw error;

        selectedItem.home = h;
        selectedItem.draw = d ?? '';
        selectedItem.away = a;
        selectedItem.extraMarkets = extraMarkets;
        notifyAdmin('Cuotas guardadas', `${selectedItem.title} · 1X2 y mercados actualizados`);
        renderList();
      } catch (err) {
        alert(err.message || 'No se pudieron guardar las cuotas.');
      } finally {
        btn.disabled = false;
      }
    };
  };

  root.innerHTML = `
    <div class="tools">
      <input id="oddsSearch" placeholder="Buscar equipo o competición…">
      <select id="oddsSourceFilter">
        <option value="">Todos los orígenes</option>
        <option value="feed">API / Feed</option>
        <option value="manual">Manuales</option>
      </select>
      <label style="display:inline-flex;align-items:center;gap:6px">
        <input type="checkbox" id="showFinishedOdds"> Mostrar ya finalizados
      </label>
    </div>
    <p id="oddsMsg" role="status"></p>
    <div class="tablewrap">
      <table>
        <thead>
          <tr>
            <th>Encuentro</th>
            <th>Estado</th>
            <th>1 / X / 2</th>
            <th>Mercados extra</th>
            <th>Acción</th>
          </tr>
        </thead>
        <tbody id="oddsTbody"></tbody>
      </table>
    </div>
    <div class="pagination" style="margin-top:10px">
      <button type="button" id="oddsPrevPage">Anterior</button>
      <button type="button" id="oddsNextPage">Siguiente</button>
    </div>
    <div id="oddsEditorBox"></div>
  `;

  const getFiltered = () => {
    const q = root.querySelector('#oddsSearch').value.trim().toLowerCase();
    const src = root.querySelector('#oddsSourceFilter').value;
    const includeFinished = root.querySelector('#showFinishedOdds').checked;
    return all.filter(it =>
      (includeFinished || !it.isFinished) &&
      (!src || it.source === src) &&
      (!q || `${it.title} ${it.league} ${it.key}`.toLowerCase().includes(q))
    );
  };

  const renderList = () => {
    const filtered = getFiltered();
    const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
    if (page >= totalPages) page = totalPages - 1;
    if (page < 0) page = 0;

    const slice = filtered.slice(page * pageSize, (page + 1) * pageSize);
    root.querySelector('#oddsMsg').textContent = `${filtered.length} encuentros · página ${page + 1} de ${totalPages}`;

    root.querySelector('#oddsTbody').innerHTML = slice.map((it, idx) => {
      const ex = it.extraMarkets || {};
      const extraCount = (ex.btts_yes || ex.btts_no ? 1 : 0) + (ex.total_goals ? Object.keys(ex.total_goals).length : 0);
      const b1x2 = [it.home, it.draw, it.away].filter(v => v !== '' && v != null).join(' / ') || 'Sin cuotas';
      return `
        <tr>
          <td><b>${escape(it.title)}</b><br><small>${escape(it.league)} · ${escape(it.dateText)}</small></td>
          <td><span class="tag ${it.started && !it.isFinished ? 'live' : (!it.isFinished ? 'pending' : '')}">${escape(it.statusText)}</span></td>
          <td><b>${escape(b1x2)}</b></td>
          <td>${extraCount ? `${extraCount} mercado(s) extra` : 'Solo 1X2'}</td>
          <td><button type="button" class="edit-odds-row-btn" data-idx="${idx}">Editar cuotas</button></td>
        </tr>
      `;
    }).join('') || '<tr><td colspan="5">No hay encuentros vigentes para mostrar con ese filtro.</td></tr>';

    root.querySelectorAll('.edit-odds-row-btn').forEach(btn => {
      btn.onclick = () => {
        selectedItem = slice[Number(btn.dataset.idx)];
        renderEditor();
        root.querySelector('#oddsEditorBox')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      };
    });

    root.querySelector('#oddsPrevPage').disabled = page <= 0;
    root.querySelector('#oddsNextPage').disabled = (page + 1) >= totalPages;
  };

  root.querySelector('#oddsSearch').oninput = () => { page = 0; renderList(); };
  root.querySelector('#oddsSourceFilter').onchange = () => { page = 0; renderList(); };
  root.querySelector('#showFinishedOdds').onchange = () => { page = 0; renderList(); };
  root.querySelector('#oddsPrevPage').onclick = () => { page--; renderList(); };
  root.querySelector('#oddsNextPage').onclick = () => { page++; renderList(); };

  renderList();
}

async function loadQASummary(root) {
  if (!root) return;
  let busy = false;
  const update = async () => {
    if (busy || !root.isConnected) return;
    busy = true;
    try {
      const data = await invokeQA({ action: 'list' });
      if (!root.isConnected) return;
      const rows = Array.isArray(data.orders) ? data.orders : [];
      const approved = rows.filter(r => r.status === 'processed' && r.detail === 'accredited');
      const pending = rows.filter(r => ['created', 'pending', 'action_required', 'in_process'].includes(r.status));
      const notified = rows.filter(r => r.webhook_at).length;
      const total = approved.reduce((a, r) => a + (Number(r.paid_amount) || 0), 0);
      root.innerHTML = chart([['Acreditadas', approved.length], ['Pendientes', pending.length], ['Otros estados', rows.length - approved.length - pending.length]]) + `<div class="qa-overview-total"><span>Acreditado QA</span><strong>${escape(fmtCLP(total))}</strong></div><p class="muted">${notified} de ${rows.length} órdenes con notificación recibida.</p>`;
      const metricEl = document.querySelectorAll('.metrics .metric strong')[3];
      if (metricEl) metricEl.textContent = fmtCLP(total);
    } catch {
      if (root.isConnected) root.textContent = 'No se pudo consultar el historial QA.';
    } finally {
      busy = false;
    }
  };
  await update();
  const timer = setInterval(() => {
    if (!root.isConnected) {
      clearInterval(timer);
      return;
    }
    if (!document.hidden) void update();
  }, 30000);
}

let requestNo = 0;
async function loadAccounts(view) {
  const request = ++requestNo, target = view === 'resumen' ? 'accountOverview' : 'accountRows';
  try {
    const { data: auth, error: ae } = await client.auth.getUser();
    if (ae || auth?.user?.app_metadata?.atlantis_admin !== true) throw Error('Permiso administrativo no disponible');
    const { data: allowed, error: pe } = await client.rpc('atlantis_admin_read_enabled');
    if (pe || allowed !== true) throw Error('Ejecuta la configuración SQL de V0.20 para habilitar lectura administrativa.');
    if (view === 'resumen') {
      const results = await Promise.all([
        client.from('profiles').select('id', { count: 'exact', head: true }),
        client.from('verification_status').select('user_id', { count: 'exact', head: true }).eq('identity_status', 'approved'),
        client.from('verification_status').select('user_id', { count: 'exact', head: true }).eq('identity_status', 'pending'),
        client.from('verification_status').select('user_id', { count: 'exact', head: true }).eq('identity_status', 'rejected')
      ]);
      if (results.some(r => r.error)) throw Error('No se pudo consultar los indicadores.');
      if (request !== requestNo || current !== view) return;
      document.querySelectorAll('.metrics .metric strong').forEach((n, i) => {
        if (i < 3) n.textContent = String(results[i].count ?? '—');
      });
      if ($('verifyChart')) $('verifyChart').innerHTML = chart([['Aprobadas', results[1].count ?? 0], ['Pendientes', results[2].count ?? 0], ['Rechazadas', results[3].count ?? 0]]);
      $(target).textContent = 'Conexión de lectura activa · Indicadores de perfiles y verificaciones existentes. Las solicitudes documentales de prueba se revisan en Operaciones.';
      return;
    }
    const pageSize = 25;
    let page = 0;
    const query = async () => {
      const tableName = view === 'usuarios' ? 'profiles' : 'verification_status', cols = view === 'usuarios' ? 'id,display_name,country' : 'user_id,identity_status,age_verified', key = view === 'usuarios' ? 'id' : 'user_id';
      const { data, error, count } = await client.from(tableName).select(cols, { count: 'exact' }).order(key).range(page * pageSize, (page + 1) * pageSize - 1);
      if (error) throw Error('No fue posible consultar los registros.');
      if (request !== requestNo || current !== view || !$(target)) return;
      const users = view === 'usuarios';
      const headers = users ? ['Nombre de perfil', 'País', 'Identificador'] : ['Identificador', 'Identidad', 'Mayoría de edad'];
      const rows = (data || []).map(r => users ? [r.display_name && r.display_name.toLowerCase() !== 'usuario' ? r.display_name : 'Nombre pendiente', r.country || 'Sin indicar', r.id] : [r.user_id, ({ pending: 'Pendiente', approved: 'Aprobada', rejected: 'Rechazada' }[r.identity_status] || r.identity_status || 'Sin información'), r.age_verified ? 'Verificada' : 'No verificada']);
      $(target).innerHTML = `<p class="account-count">${count ?? 0} registros · página ${page + 1}</p><div class="tablewrap"><table><thead><tr>${headers.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(row => `<tr>${row.map((cell, i) => `<td data-label="${headers[i]}">${escape(cell)}</td>`).join('')}</tr>`).join('') || '<tr><td colspan="3">No hay registros.</td></tr>'}</tbody></table></div><div class="pagination"><button id="prevAccounts" ${page === 0 ? 'disabled' : ''}>Anterior</button><button id="nextAccounts" ${((page + 1) * pageSize >= (count ?? 0)) ? 'disabled' : ''}>Siguiente</button></div>`;
      $('prevAccounts').onclick = () => { page--; query().catch(fail); };
      $('nextAccounts').onclick = () => { page++; query().catch(fail); };
    };
    const fail = e => { if (request === requestNo && current === view && $(target)) $(target).textContent = e.message; };
    await query();
  } catch (e) {
    if (request === requestNo && current === view && $(target)) $(target).textContent = e.message;
  }
}

$('nav').onclick = e => {
  const b = e.target.closest('[data-page]');
  if (b) {
    location.hash = b.dataset.page;
    document.body.classList.remove('nav-open');
    $('navToggle').setAttribute('aria-expanded', 'false');
  }
};
$('navToggle').onclick = () => {
  $('navToggle').setAttribute('aria-expanded', String(document.body.classList.toggle('nav-open')));
};
document.addEventListener('click', e => {
  if (document.body.classList.contains('nav-open') && !$('sidebar').contains(e.target) && !$('navToggle').contains(e.target)) {
    document.body.classList.remove('nav-open');
    $('navToggle').setAttribute('aria-expanded', 'false');
  }
});
$('refresh').onclick = async () => {
  const view = current, scroll = window.scrollY, ids = ['q', 'status', 'fromDay', 'toDay'], values = Object.fromEntries(ids.map(id => [id, $(id)?.value]));
  await loadSports();
  if (view !== current) return;
  render();
  if (view === 'partidos') {
    for (const id of ids) if ($(id) && values[id] != null) $(id).value = values[id];
    $('q').dispatchEvent(new Event('input'));
  }
  window.scrollTo(0, scroll);
};
window.addEventListener('hashchange', visit);
await loadSports();
subscribeAdminRealtime();
visit();

async function loadRecreationAdmin(root) {
  let page = 0, user = '';
  let grantRequest = null;
  const renderRows = async () => {
    try {
      const { data: allowed, error: pe } = await client.rpc('atlantis_admin_read_enabled');
      if (pe || allowed !== true) throw Error('Permiso administrativo no disponible.');
      let q = client.from('atl_recreation_accounts').select('user_id,balance,created_at', { count: 'exact' }).order('created_at', { ascending: false }).order('user_id');
      if (user) q = q.eq('user_id', user);
      const { data, error, count } = await q.range(page * 25, page * 25 + 24);
      if (error) throw error;
      if (!root.isConnected) return;
      const rows = data || [];
      root.innerHTML = `<section class="panel"><h3>Asignar recompensa ATL</h3><p>Solo puntos gratuitos, sin valor económico. La asignación queda auditada.</p><form id="grantFreePoints"><div class="tools"><label>UUID del usuario<input name="user" required placeholder="Identificador completo" value="${escape(user)}"></label><label>Cantidad ATL<input name="amount" type="number" min="1" max="100000" step="1" required></label></div><label>Motivo<input name="reason" required minlength="5" maxlength="180" placeholder="Motivo de la asignación"></label><div class="tools"><button type="submit">Asignar puntos</button><button type="button" id="grantHistory">Historial de recompensas</button></div><p id="grantStatus" role="status"></p></form><div id="grantRows"></div></section><div class="tools"><input id="recreationUser" placeholder="UUID de usuario (opcional)" value="${escape(user)}"><button id="recreationSearch">Buscar</button><button id="recreationClear">Limpiar</button></div><p>${count ?? 0} cuentas · página ${page + 1}</p><div class="tablewrap"><table><thead><tr><th>Usuario</th><th>ATL gratuitos</th><th>Fecha de alta</th><th>Actividad</th></tr></thead><tbody>${rows.map(r => `<tr><td>${escape(r.user_id)}</td><td>${escape(r.balance)}</td><td>${escape(displayDate(new Date(r.created_at)))}</td><td><button data-rec-user="${escape(r.user_id)}">Ver tickets</button> <button data-rec-movements="${escape(r.user_id)}">Movimientos</button> <button data-rec-grant="${escape(r.user_id)}">Asignar ATL</button></td></tr>`).join('') || '<tr><td colspan="4">Sin registros.</td></tr>'}</tbody></table></div><div class="pagination"><button id="recPrev" ${page === 0 ? 'disabled' : ''}>Anterior</button><button id="recNext" ${(page + 1) * 25 >= (count ?? 0) ? 'disabled' : ''}>Siguiente</button></div><div id="recTickets" role="status"></div>`;
      const form = root.querySelector('#grantFreePoints');
      form.onsubmit = async e => {
        e.preventDefault();
        const f = new FormData(form), target = String(f.get('user')).trim(), amount = Number(f.get('amount')), reason = String(f.get('reason')).trim(), msg = root.querySelector('#grantStatus'), btn = form.querySelector('[type=submit]');
        if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(target) || !Number.isSafeInteger(amount) || amount < 1 || amount > 100000 || reason.length < 5 || reason.length > 180) {
          msg.textContent = 'Revisa el UUID, cantidad y motivo.';
          return;
        }
        const signature = JSON.stringify([target, amount, reason]);
        if (!grantRequest || grantRequest.signature !== signature) {
          if (!confirm(`Asignar ${amount} ATL gratuitos a ${target}?`)) return;
          grantRequest = { signature, id: crypto.randomUUID() };
        }
        btn.disabled = true;
        try {
          const r = await client.rpc('atl_recreation_grant_free_points', { p_id: grantRequest.id, p_user: target, p_amount: amount, p_reason: reason });
          if (r.error) throw r.error;
          grantRequest = null;
          user = target;
          page = 0;
          await renderRows();
          const result = root.querySelector('#grantStatus');
          if (result) result.textContent = (r.data.duplicate ? 'Asignación ya registrada. ' : 'Asignación registrada: +' + amount.toLocaleString('es-CL') + ' ATL. ') + 'Saldo: ' + Number(r.data.balance).toLocaleString('es-CL') + ' ATL.';
          void root.querySelector('#grantHistory').onclick();
        } catch (err) {
          msg.textContent = 'No se pudo confirmar: ' + String(err.message || 'error') + '. Reintenta con los mismos datos para evitar duplicados.';
        } finally {
          btn.disabled = false;
        }
      };
      root.querySelector('#grantHistory').onclick = async () => {
        const dest = root.querySelector('#grantRows');
        dest.textContent = 'Consultando…';
        const r = await client.from('atl_recreation_grants').select('id,user_id,admin_id,amount,reason,created_at').order('created_at', { ascending: false }).limit(50);
        if (!dest.isConnected) return;
        if (r.error) { dest.textContent = 'Historial no disponible. Comprueba el SQL V74.'; return; }
        dest.innerHTML = '<h3>Últimas 50 asignaciones</h3>' + lines((r.data || []).map(x => [x.user_id + ' · ' + x.reason, '+' + x.amount + ' ATL · ' + displayDate(new Date(x.created_at)) + ' · Admin ' + x.admin_id]));
      };
      root.querySelector('#recreationSearch').onclick = () => {
        const input = root.querySelector('#recreationUser').value.trim();
        if (input && !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(input)) {
          root.querySelector('#recTickets').textContent = 'Ingresa un UUID válido.';
          return;
        }
        user = input;
        page = 0;
        void renderRows();
      };
      root.querySelector('#recreationClear').onclick = () => { user = ''; page = 0; void renderRows(); };
      root.querySelector('#recPrev').onclick = () => { page--; void renderRows(); };
      root.querySelector('#recNext').onclick = () => { page++; void renderRows(); };
      root.querySelectorAll('[data-rec-grant]').forEach(btn => btn.onclick = () => { form.elements.user.value = btn.dataset.recGrant; form.elements.amount.focus(); form.scrollIntoView({ block: 'center', behavior: 'smooth' }); });
      root.querySelectorAll('[data-rec-movements]').forEach(btn => btn.onclick = async () => {
        const target = root.querySelector('#recTickets');
        target.textContent = 'Consultando movimientos…';
        const r = await client.from('atl_recreation_movements').select('id,amount,label,created_at,ticket').eq('user_id', btn.dataset.recMovements).order('created_at', { ascending: false }).limit(50);
        if (!target.isConnected) return;
        if (r.error) { target.textContent = 'No se pudieron consultar los movimientos.'; return; }
        target.innerHTML = '<h3>Movimientos de la cuenta</h3>' + ((r.data || []).length ? lines(r.data.map(x => [x.label + ' · ' + displayDate(new Date(x.created_at)), (x.amount > 0 ? '+' : '') + Number(x.amount).toLocaleString('es-CL') + ' ATL'])) : '<p>Sin movimientos.</p>');
      });
      root.querySelectorAll('[data-rec-user]').forEach(btn => btn.onclick = async () => {
        const target = root.querySelector('#recTickets');
        target.textContent = 'Consultando tickets…';
        const r = await client.from('atl_recreation_tickets').select('id,created_at,closed,record').eq('user_id', btn.dataset.recUser).order('created_at', { ascending: false }).limit(50);
        if (!target.isConnected) return;
        if (r.error) { target.textContent = 'No se pudo consultar tickets.'; return; }
        target.innerHTML = '<h3>Últimos 50 tickets</h3>' + lines((r.data || []).map(t => [t.id.slice(0, 8) + ' · ' + displayDate(new Date(t.created_at)), (t.closed ? 'Resuelto' : 'Pendiente') + ' · ' + (t.record?.items?.length ?? 0) + ' selecciones']));
      });
    } catch (e) {
      if (root.isConnected) root.textContent = 'No se pudo cargar puntos. Comprueba la instalación SQL y los permisos administrativos.';
    }
  };
  await renderRows();
}

async function loadWithdrawals(root) {
  if (!root) return;
  root.textContent = 'Consultando solicitudes de retiro…';
  try {
    const { data: auth, error: ae } = await client.auth.getUser();
    if (ae || auth?.user?.app_metadata?.atlantis_admin !== true) {
      throw Error('Permiso administrativo no disponible.');
    }

    const { data, error } = await client
      .from('withdrawal_requests')
      .select('id,user_id,amount_clp,holder_name,rut,bank,account_type,account_number,status,reject_reason,created_at,updated_at')
      .order('created_at', { ascending: false })
      .limit(100);

    if (error) throw error;
    if (!root.isConnected) return;

    const statusLabel = {
      pending: 'Pendiente',
      approved: 'Aprobado',
      completed: 'Completado',
      rejected: 'Rechazado',
      cancelled: 'Cancelado por usuario'
    };

    const rows = data || [];
    root.innerHTML = rows.length
      ? rows.map(r => `
          <article class="panel" style="margin-bottom:12px">
            <div style="display:flex;justify-content:space-between;gap:10px;align-items:center">
              <strong>${escape(fmtCLP(r.amount_clp))}</strong>
              <span class="tag ${r.status === 'pending' ? 'pending' : ''}">${escape(statusLabel[r.status] || r.status)}</span>
            </div>
            <p style="margin:8px 0 4px"><b>Titular:</b> ${escape(r.holder_name)} · <b>RUT:</b> ${escape(r.rut)}</p>
            <p style="margin:0 0 4px"><b>Banco:</b> ${escape(r.bank)} · <b>Tipo:</b> ${escape(r.account_type)} · <b>N° cuenta:</b> ${escape(r.account_number)}</p>
            <small style="display:block;color:var(--muted)">Usuario: ${escape(r.user_id)} · Creado: ${escape(displayDate(new Date(r.created_at)))}</small>
            ${r.reject_reason ? `<p style="color:#ff9fae;margin-top:6px">Motivo rechazo: ${escape(r.reject_reason)}</p>` : ''}
            ${(r.status === 'pending' || r.status === 'approved') ? `
              <div style="margin-top:10px;display:grid;gap:8px">
                <input type="text" data-reason-for="${escape(r.id)}" placeholder="Motivo (obligatorio solo si rechazas)" maxlength="300">
                <div class="tools" style="margin:0">
                  ${r.status === 'pending' ? `<button type="button" data-wd-action="approved" data-wd-id="${escape(r.id)}">Aprobar</button>` : ''}
                  <button type="button" data-wd-action="completed" data-wd-id="${escape(r.id)}">Marcar completado</button>
                  <button type="button" data-wd-action="rejected" data-wd-id="${escape(r.id)}">Rechazar y devolver saldo</button>
                </div>
              </div>
            ` : ''}
          </article>
        `).join('')
      : '<p>No hay solicitudes de retiro registradas.</p>';

    root.querySelectorAll('[data-wd-action]').forEach(btn => {
      btn.onclick = async () => {
        const id = btn.dataset.wdId;
        const nextStatus = btn.dataset.wdAction;
        const reasonInput = root.querySelector(`[data-reason-for="${CSS.escape(id)}"]`);
        const reason = reasonInput ? reasonInput.value.trim() : '';
        if (nextStatus === 'rejected' && reason.length < 3) {
          alert('Escribe un motivo de rechazo (mínimo 3 caracteres).');
          reasonInput?.focus();
          return;
        }
        btn.disabled = true;
        try {
          const { error: rpcErr } = await client.rpc('atl_review_withdrawal', {
            p_request_id: id,
            p_status: nextStatus,
            p_reason: nextStatus === 'rejected' ? reason : null
          });
          if (rpcErr) throw rpcErr;
          await loadWithdrawals(root);
        } catch (err) {
          alert(err.message || 'No se pudo actualizar la solicitud.');
          btn.disabled = false;
        }
      };
    });
  } catch (e) {
    if (root.isConnected) root.textContent = e.message || 'No se pudieron cargar los retiros.';
  }
}