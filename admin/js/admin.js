import {catalogVisible849,hasSportScore,registrationTargets849} from '../../assets/js/catalog-scope-v849.mjs?v=849';
import {allowedCompetition} from '../../assets/js/league-scope-v848.mjs?v=848';
import { displayTeam, displayCompetition } from '../../assets/js/catalog-names-v40.mjs?v=846';
import { uniqueCatalog, referenceValues, serverValues } from '../../assets/js/catalog-v39b.mjs?v=846';
import { registrationTargets, batchTargets, adminQuoteDisplay } from '../../assets/js/catalog-admin-v43.mjs?v=846';
// ============================================================================
// BLOQUE 1: IMPORTS, HELPERS Y NAVEGACIÓN
// ============================================================================
import { matches, leagues, name, label, loadSports, feedError, exactFixtureId } from '../../assets/js/data.js?v=849';
import { indexFeed, resolveFeedLink } from '../../assets/js/catalog-identity.mjs?v=839';
import { client } from '../../assets/js/supabase-client.js?v=180';

console.info("AtlantisBet catálogo v849 activo (calendario principal SportScore)");

const $ = id => document.getElementById(id);
const tz = 'America/Santiago';

const icons = {
  home: 'M3 10 12 3l9 7v10H3z M9 20v-7h6v7',
  ball: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M8 9l4-3 4 3-2 5h-4z M12 6V3 M8 9 4 8 M10 14l-4 4 M14 14l4 4 M16 9l4-1',
  list: 'M5 5h14M5 12h14M5 19h14',
  user: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8z M4 21v-2a8 8 0 0 1 16 0v2',
  shield: 'M12 3 4 6v6c0 4 4 7 8 9 4-2 8-5 8-9V6z',
  chart: 'M4 20V4M4 20h17M8 16v-4m5 4V8m5 8V5',
  wallet: 'M3 7h18v11H3z M3 11h18',
  gift: 'M4 9h16v4H4z M12 9v12M6 13h12v8H6z M12 9c-1.5-2.5-5-2.5-5 0s3.5 1 5 0c1.5-2.5 5-2.5 5 0s-3.5 1-5 0z',
  coin: 'M12 4a8 5 0 1 0 0 10a8 5 0 0 0 0-10z M4 9v5a8 5 0 0 0 16 0V9 M4 14v5a8 5 0 0 0 16 0v-5',
  ticket: 'M4 7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4z M12 6v12'
};

const icon = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[k]}"/></svg>`;

const groups = [
  ['General', [
    ['resumen', 'Resumen ejecutivo', 'home'],
    ['usuarios', 'Usuarios', 'user'],
    ['verificaciones', 'Verificaciones', 'shield']
  ]],
  ['Finanzas', [
    ['bonos', 'Bonos', 'gift'],
    ['depositos', 'Depósitos', 'coin'],
    ['tickets', 'Tickets', 'ticket'],
    ['retiros', 'Solicitudes de retiro', 'wallet']
  ]],
  ['Deportes', [
    ['partidos', 'Encuentros', 'ball'],
    ['cuotas', 'Cuotas y mercados', 'chart'],
    ['propios', 'Encuentros propios', 'list']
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

const fmtCLP = n => new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP' }).format(Number(n) || 0);

const displayDate = d => {
  if (!d) return '—';
  const dt = d instanceof Date ? d : new Date(d);
  if (!Number.isFinite(+dt)) return '—';
  return new Intl.DateTimeFormat('es-CL', { timeZone: tz, dateStyle: 'short', timeStyle: 'short' }).format(dt);
};

const dayKey = d => {
  if (!d) return '';
  const dt = d instanceof Date ? d : new Date(d);
  if (!Number.isFinite(+dt)) return '';
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' })
      .formatToParts(dt)
      .map(p => [p.type, p.value])
  );
  return `${parts.year}-${parts.month}-${parts.day}`;
};

const statusBadge = s => `<span class="tag ${s === 'live' ? 'live' : s === 'scheduled' ? 'pending' : ''}">${escape(label[s] || s || 'Desconocido')}</span>`;
const panel = (title, desc, body) => `<section class="panel"><h2>${escape(title)}</h2><p>${escape(desc)}</p>${body}</section>`;
const metric = (title, value, k, desc) => `<div class="metric"><span class="symbol">${icon(k)}</span><small>${escape(title)}</small><strong>${escape(value)}</strong><p>${escape(desc)}</p></div>`;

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
  host._t = setTimeout(() => host.remove(), 7000);
}

let adminRtChannel = null;
function subscribeAdminRealtime() {
  if (adminRtChannel) return;
  adminRtChannel = client.channel('admin-rt-clean')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'withdrawal_requests' }, payload => {
      const r = payload.new || {};
      notifyAdmin('Nuevo retiro solicitado', `${fmtCLP(r.amount_clp)} · ${r.bank || ''} (${r.holder_name || ''})`);
      if (current === 'retiros') void loadWithdrawals($('withdrawalsAdminList'));
    })
    .subscribe();
}

let current = 'resumen';
let requestNo = 0;

const visit = () => {
  const requested = location.hash.slice(1);
  current = pages.some(x => x[0] === requested) ? requested : 'resumen';
  render();
};


// ============================================================================
// BLOQUE 2: ROUTER DE VISTAS Y PESTAÑA ENCUENTROS (ESTADO / MARCADOR)
// ============================================================================
function render() {
  const pageTitle = pages.find(x => x[0] === current)[1];
  $('title').textContent = pageTitle;
  $('crumb').textContent = pageTitle;
  $('subtitle').textContent = 'Gestión directa de partidos, cuotas, resultados, bonos, depósitos, tickets y cuentas.';

  $('nav').innerHTML = groups.map(([group, items]) => `
    <div class="navlabel">${escape(group)}</div>
    ${items.map(([id, itemTitle, k]) => `
      <button class="navitem ${id === current ? 'active' : ''}" data-page="${id}" ${id === current ? 'aria-current="page"' : ''}>
        ${icon(k)}${escape(itemTitle)}
      </button>
    `).join('')}
  `).join('');

  let html = '';

  if (current === 'resumen') {
    html = `
      <div class="metrics">
        ${metric('Usuarios registrados', '—', 'user', 'Perfiles en Supabase')}
        ${metric('Verificaciones aprobadas', '—', 'shield', 'Identidad aprobada')}
        ${metric('Revisión pendiente', '—', 'list', 'Solicitudes por revisar')}
        ${metric('Encuentros cargados', String(matches.length), 'ball', feedError ? 'Revisar fuente' : 'Catálogo activo')}
      </div>
      <div id="accountOverview" class="notice" role="status">Consultando indicadores…</div>
      <div class="columns">
        ${panel('Estado del sistema', 'Operación sin API-Football externa.', `
          <div class="line"><span>Fuente deportiva</span><b>${escape(feedError ? 'Sin datos' : `${matches.length} encuentros`)}</b></div>
          <div class="line"><span>Cierre de apuestas</span><b>Automático por hora de inicio</b></div>
          <div class="line"><span>Liquidación de tickets</span><b>Manual al finalizar marcador</b></div>
        `)}
        ${panel('Accesos directos', 'Ir directo a operación diaria.', `
          <div class="quick-actions">
            <a href="#bonos">Ver bonos activados y rollover →</a>
            <a href="#depositos">Ver depósitos por usuario →</a>
            <a href="#tickets">Ver tickets y detalle por usuario →</a>
            <a href="#propios">Crear o editar encuentros propios →</a>
            <a href="#cuotas">Editar cuotas y mercados →</a>
            <a href="#partidos">Ver encuentros y cargar marcadores →</a>
            <a href="#retiros">Revisar solicitudes de retiro →</a>
            <a href="#verificaciones">Revisar verificaciones →</a>
          </div>
        `)}
      </div>
    `;
  } else if (current === 'usuarios' || current === 'verificaciones') {
    html = panel(
      current === 'usuarios' ? 'Usuarios registrados' : 'Verificaciones de identidad',
      current === 'usuarios' ? 'Listado de usuarios y perfiles registrados.' : 'Revisión de solicitudes y documentos.',
      `<div id="accountRows" role="status">Consultando Supabase…</div>${current === 'verificaciones' ? '<div id="identityReviewsBox" style="margin-top:16px"></div>' : ''}`
    );
  } else if (current === 'bonos') {
    html = panel(
      'Bonos activados y progreso',
      'Revisa quién activó cada bono, estado, saldo restante, avance de rollover y tickets jugados.',
      `<div class="tools"><button type="button" id="reloadBonusesBtn">Actualizar bonos</button></div><div id="bonusesAdminRoot" role="status">Consultando bonos en Supabase…</div>`
    );
  } else if (current === 'depositos') {
    html = panel(
      'Depósitos por usuario',
      'Consulta cuándo depositó cada usuario, monto en CLP, estado del pago y referencias.',
      `<div class="tools"><button type="button" id="reloadDepositsBtn">Actualizar depósitos</button></div><div id="depositsAdminRoot" role="status">Consultando depósitos en Supabase…</div>`
    );
  } else if (current === 'tickets') {
    html = panel(
      'Tickets de usuarios e inspector por cuenta',
      'Revisa los tickets jugados, estados, cash outs y filtra o inspecciona toda la actividad de un usuario.',
      `<div class="tools"><button type="button" id="reloadTicketsBtn">Actualizar tickets</button></div><div id="ticketsAdminRoot" role="status">Consultando tickets en Supabase…</div>`
    );
  } else if (current === 'retiros') {
    html = panel(
      'Solicitudes de retiro (CLP)',
      'Aprueba, marca completados o rechaza retiros devolviendo saldo.',
      `<div class="tools"><button type="button" id="reloadWithdrawalsBtn">Actualizar lista</button></div><div id="withdrawalsAdminList" role="status">Consultando solicitudes de retiro…</div>`
    );
  } else if (current === 'partidos') {
    html = panel(
      'Encuentros',
      'Filtra partidos y cambia su estado o carga el marcador final para liquidar tickets.',
      `
        <div class="tools">
          <input id="q" placeholder="Buscar equipo o competición" aria-label="Buscar equipo">
          <select id="status" aria-label="Estado">
            <option value="">Todos los estados</option>
            ${Object.keys(label).map(s => `<option value="${s}">${escape(label[s])}</option>`).join('')}
          </select>
          <label class="date-filter">Desde<input type="date" id="fromDay"></label>
          <label class="date-filter">Hasta<input type="date" id="toDay"></label>
          <button id="clearFilters" type="button">Limpiar</button>
        </div>
        <p id="filterMessage" role="status"></p>
        <div id="results"></div>
        <div id="finishMatchBox"></div>
      `
    );
  } else if (current === 'cuotas') {
    html = panel(
      'Cuotas y mercados',
      'Edita cuotas 1 / X / 2, Ambos anotan y Total de goles (1.5 a 6.5).',
      '<div id="oddsAdminRoot" role="status">Cargando partidos y cuotas…</div>'
    );
  } else if (current === 'propios') {
    html = panel(
      'Encuentros propios',
      'Crea o edita encuentros personalizados (ligas locales, UFC, etc.), define hora de inicio (cierre automático de apuestas) y cuotas.',
      '<div id="ownFixturesRoot" role="status">Cargando encuentros propios…</div>'
    );
  }

  $('content').innerHTML = html;

  if (current === 'resumen') {
    void loadAccounts('resumen');
  } else if (current === 'usuarios') {
    void loadAccounts('usuarios');
  } else if (current === 'verificaciones') {
    void loadAccounts('verificaciones');
    void loadIdentityReviews($('identityReviewsBox'));
  } else if (current === 'bonos') {
    $('reloadBonusesBtn').onclick = () => void loadBonusesAdmin($('bonusesAdminRoot'));
    void loadBonusesAdmin($('bonusesAdminRoot'));
  } else if (current === 'depositos') {
    $('reloadDepositsBtn').onclick = () => void loadDepositsAdmin($('depositsAdminRoot'));
    void loadDepositsAdmin($('depositsAdminRoot'));
  } else if (current === 'tickets') {
    $('reloadTicketsBtn').onclick = () => void loadTicketsAdmin($('ticketsAdminRoot'));
    void loadTicketsAdmin($('ticketsAdminRoot'));
  } else if (current === 'retiros') {
    $('reloadWithdrawalsBtn').onclick = () => void loadWithdrawals($('withdrawalsAdminList'));
    void loadWithdrawals($('withdrawalsAdminList'));
  } else if (current === 'partidos') {
    initMatchesTab();
  } else if (current === 'cuotas') {
    void loadOddsAdmin($('oddsAdminRoot'));
  } else if (current === 'propios') {
    void loadOwnFixtures($('ownFixturesRoot'));
  }
}

function parseScoreParts(scoreText) {
  const m = String(scoreText || '').match(/(\d+)\s*[–-]\s*(\d+)/);
  if (!m) return { home: 0, away: 0 };
  return { home: Number(m[1]), away: Number(m[2]) };
}

function initMatchesTab() {
  let selectedMatch = null;

  const renderFinishBox = () => {
    const box = $('finishMatchBox');
    if (!box) return;
    if (!selectedMatch) {
      box.innerHTML = '';
      return;
    }
    const parts = parseScoreParts(selectedMatch.score);
    box.innerHTML = `
      <section class="panel" style="margin-top:16px;border:1px solid rgba(82,215,209,.4)">
        <div style="display:flex;justify-content:space-between;gap:10px;align-items:center;flex-wrap:wrap">
          <div>
            <h3 style="margin:0">Gestionar estado / marcador: ${escape(selectedMatch.home)} — ${escape(selectedMatch.away)}</h3>
            <small>${escape(selectedMatch.competition || name(selectedMatch.league))} · ${escape(displayDate(selectedMatch.date))}</small>
          </div>
          <button type="button" id="closeFinishBox">Cerrar</button>
        </div>
        <div class="tools" style="margin-top:12px">
          <label>Estado
            <select id="matchNextStatus">
              <option value="scheduled" ${selectedMatch.status === 'scheduled' ? 'selected' : ''}>Programado</option>
              <option value="live" ${selectedMatch.status === 'live' ? 'selected' : ''}>En juego</option>
              <option value="finished" ${selectedMatch.status === 'finished' ? 'selected' : ''}>Finalizado (liquidar)</option>
              <option value="cancelled" ${selectedMatch.status === 'cancelled' ? 'selected' : ''}>Cancelado</option>
              <option value="postponed" ${selectedMatch.status === 'postponed' ? 'selected' : ''}>Aplazado</option>
            </select>
          </label>
          <label>Goles local <input type="number" id="matchHomeGoals" min="0" max="99" value="${parts.home}" style="width:85px"></label>
          <label>Goles visita <input type="number" id="matchAwayGoals" min="0" max="99" value="${parts.away}" style="width:85px"></label>
          <button type="button" id="saveMatchStateBtn">Guardar estado / marcador</button>
        </div>
        <p id="matchStateMsg" role="status" class="muted"></p>
      </section>
    `;

    $('closeFinishBox').onclick = () => {
      selectedMatch = null;
      renderFinishBox();
    };

    $('saveMatchStateBtn').onclick = async () => {
      const nextSt = $('matchNextStatus').value;
      const hg = Number($('matchHomeGoals').value);
      const ag = Number($('matchAwayGoals').value);
      if (!Number.isInteger(hg) || hg < 0 || !Number.isInteger(ag) || ag < 0) {
        $('matchStateMsg').textContent = 'Ingresa marcadores válidos (0 o mayor).';
        return;
      }

      const btn = $('saveMatchStateBtn');
      const targetMatch = selectedMatch;
      btn.disabled = true;
      try {
        const isManual = targetMatch.source === 'manual' && targetMatch.rawManualId;
        const fixtureKey = isManual
          ? String(targetMatch.rawManualId)
          : (targetMatch.source === 'api' && /^AF-[1-9]\d*$/.test(String(targetMatch.id || '')) ? exactFixtureId(String(targetMatch.id).slice(3)) : '');

        if (!fixtureKey) throw new Error('ID de partido inválido.');

        const { error: stateErr } = await client.rpc('atl_admin_set_fixture_state', {
          p_source: isManual ? 'manual' : 'feed',
          p_fixture_key: fixtureKey,
          p_status: nextSt,
          p_home_goals: hg,
          p_away_goals: ag
        });
        if (stateErr) throw stateErr;

        if (nextSt === 'finished') {
          const { error: finishErr } = await client.rpc('atl_finish_fixture', {
            p_fixture_id: (targetMatch.oddsApiId || targetMatch.catalogRegisteredV43) ? targetMatch.id : fixtureKey,
            p_home_goals: hg,
            p_away_goals: ag,
            p_match_status: 'finished'
          });
          if (finishErr) throw finishErr;
        }

        await loadSports(true);
        notifyAdmin('Partido actualizado', `${targetMatch.home} — ${targetMatch.away} (${hg} - ${ag})`);
        if (!$('finishMatchBox')?.isConnected) return;
        selectedMatch = null;
        renderFinishBox();
        filter();
      } catch (err) {
        if ($('matchStateMsg')?.isConnected) {
          $('matchStateMsg').textContent = err.message || 'No se pudo actualizar el partido.';
        }
      } finally {
        if (btn.isConnected) btn.disabled = false;
      }
    };
  };

  const drawTable = rows => {
    $('results').innerHTML = `
      <div class="tablewrap">
        <table>
          <thead>
            <tr><th>Encuentro</th><th>Competición</th><th>Fecha y hora</th><th>Estado</th><th>Marcador</th><th>Acción</th></tr>
          </thead>
          <tbody>
            ${rows.map((m, idx) => `
              <tr>
                <td data-label="Encuentro"><b>${escape(displayTeam(m.home))} — ${escape(displayTeam(m.away))}</b><small>${escape(m.id)}</small></td>
                <td data-label="Competición">${escape(m.competition || name(m.league))}</td>
                <td data-label="Fecha y hora">${escape(displayDate(m.date))}</td>
                <td data-label="Estado">${statusBadge(m.status)}</td>
                <td data-label="Marcador">${escape(m.score)}</td>
                <td data-label="Acción"><button type="button" class="edit-match-btn" data-ridx="${idx}">Estado / Marcador</button></td>
              </tr>
            `).join('') || '<tr><td colspan="6">Sin coincidencias.</td></tr>'}
          </tbody>
        </table>
      </div>
    `;

    $('results').querySelectorAll('.edit-match-btn').forEach(b => {
      b.onclick = () => {
        selectedMatch = rows[Number(b.dataset.ridx)];
        renderFinishBox();
        $('finishMatchBox')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      };
    });
  };

  const filter = () => {
    const from = $('fromDay').value, to = $('toDay').value;
    if (from && to && from > to) {
      $('filterMessage').textContent = 'La fecha inicial no puede ser posterior a la final.';
      drawTable([]);
      return;
    }
    const rows = matches.filter(m =>
      (!from || dayKey(m.date) >= from) &&
      (!to || dayKey(m.date) <= to) &&
      (!$('status').value || m.status === $('status').value) &&
      `${m.home} ${m.away} ${m.competition || name(m.league)}`.toLowerCase().includes($('q').value.trim().toLowerCase())
    );
    drawTable(rows);
    $('filterMessage').textContent = `${rows.length} encuentros · hora de Santiago`;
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


// ============================================================================
// BLOQUE 3: PESTAÑA CUOTAS Y MERCADOS
// ============================================================================
async function loadOddsAdmin(root,previousReport = '') {
  if (!root) return;
  root.textContent = 'Cargando partidos y cuotas…';

  const [
    { data: oddsRows, error: oErr },
    { data: manualRows, error: mErr },
    { data: feedRows, error: fErr }
  ] = await Promise.all([
    client.from('atl_sports_odds').select('fixture_id::text,bookmaker_id,home,draw,away,extra_markets,fetched_at'),
    client.from('atl_manual_fixtures').select('id,competition,home,away,kickoff,status,archived,reference_home,reference_draw,reference_away').eq('archived', false),
    client.from('atl_sports_feed').select('fixture_id::text,fixture_date,payload').order('fixture_date', { ascending: false }).limit(1000)
  ]);

  if (!root.isConnected) return;
  if (oErr || mErr || fErr) {
    root.textContent = 'No se pudieron cargar las cuotas desde Supabase.';
    return;
  }

  const feedIndex = indexFeed(feedRows);
  const validFeedIds = new Set(feedIndex.byId.keys());

  const oddsByFixture = new Map();
  for (const r of (oddsRows || [])) {
    const key = exactFixtureId(r.fixture_id);
    if (!key || !validFeedIds.has(key)) continue;
    const prev = oddsByFixture.get(key);
    const isAdminOverride = Number(r.bookmaker_id) === 999;
    if (!prev || isAdminOverride) {
      oddsByFixture.set(key, {
        ...prev,
        ...r,
        extra_markets: isAdminOverride
          ? { ...(r.extra_markets || {}) }
          : { ...(prev?.extra_markets || {}), ...(r.extra_markets || {}) }
      });
    }
  }

  const nowMs = Date.now();
  const cutoffPastMs = nowMs - (3 * 60 * 60 * 1000);

  const feedItems = uniqueCatalog((matches || []).filter(m=>m.source!=='manual'&&allowedCompetition(m)&&catalogVisible849(m)),m=>m.source==='api'?4:m.source==='sportscore'?3:1)
    .filter(m => m.source !== 'manual')
    .map(m => {
      const rawStr = String(m.id || '').trim();
      const digitsOnly = resolveFeedLink(m, feedIndex) || (/^AF-[1-9]\d*$/.test(m.settlementKey||'') ? resolveFeedLink({...m,id:m.settlementKey},feedIndex) : '');
      const isInFeed = Boolean(digitsOnly && validFeedIds.has(digitsOnly));
      const od = digitsOnly ? oddsByFixture.get(digitsOnly) : null;
      const ex = od?.extra_markets || {};
      const displayOdds=adminQuoteDisplay(m,od,nowMs);
      const targets=registrationTargets849(m,registrationTargets(m,nowMs,isInFeed));
      const ts = m.date ? new Date(m.date).getTime() : 0;
      const isFinished = m.status === 'finished' || m.status === 'cancelled' || (ts > 0 && ts < cutoffPastMs && m.status !== 'live');
      const started = m.status !== 'scheduled' || (ts > 0 && nowMs >= ts);

      return {
        source: isInFeed ? 'feed' : 'secondary',
        canSaveOdds: isInFeed && hasSportScore(m) && !started && !isFinished && ts > nowMs,
        registerTargets: !started&&!isFinished?targets:[],
        oneXTwoOnly: !!(m.catalogRegisteredV43||m.oddsApiId||m.linkedOddsProvider),
        displayedOdds:displayOdds.values,
        oddsLabel:displayOdds.label,
        isInFeed,
        key: digitsOnly || rawStr,
        title: `${displayTeam(m.home)} — ${displayTeam(m.away)}`,
        league: displayCompetition(m.competition || name(m.league)),
        ts,
        dateText: ts > 0 ? displayDate(new Date(ts)) : '—',
        started,
        isFinished,
        statusText: isFinished ? 'Finalizado / Pasado' : (started ? 'Iniciado / Bloqueado' : 'Programado'),
        home: od?.bookmaker_id===999 ? od.home??'' : displayOdds.values?.[0]??'',
        draw: od?.bookmaker_id===999 ? od.draw??'' : displayOdds.values?.[1]??'',
        away: od?.bookmaker_id===999 ? od.away??'' : displayOdds.values?.[2]??'',
        extraMarkets: ex
      };
    });

  const manualItems = (manualRows || []).filter(mf=>allowedCompetition({...mf,league:mf.country_key})).map(mf => {
    const ts = mf.kickoff ? new Date(mf.kickoff).getTime() : 0;
    const isFinished = mf.status === 'finished' || mf.status === 'cancelled' || (ts > 0 && ts < cutoffPastMs && mf.status !== 'live');
    const started = mf.status !== 'scheduled' || (ts > 0 && nowMs >= ts);
    const manualOddsRow = oddsByFixture.get(String(mf.id ?? '').trim());
    return {
      source: 'manual',
      canSaveOdds: !started && !isFinished && ts > nowMs,
      isInFeed: true,
      key: mf.id,
      title: `${mf.home} — ${mf.away}`,
      league: mf.competition || 'Propio',
      ts,
      dateText: ts > 0 ? displayDate(new Date(ts)) : '—',
      started,
      isFinished,
      statusText: isFinished ? 'Finalizado / Pasado' : (started ? 'Iniciado / Bloqueado' : 'Programado'),
      home: mf.reference_home ?? manualOddsRow?.home ?? '',
      draw: mf.reference_draw ?? manualOddsRow?.draw ?? '',
      away: mf.reference_away ?? manualOddsRow?.away ?? '',
      extraMarkets: manualOddsRow?.extra_markets ? { ...manualOddsRow.extra_markets } : {}
    };
  });

  const uniqueFeedItems = [...new Map(feedItems.map(m => [m.source + ':' + m.key, m])).values()];
  const all = [...manualItems, ...uniqueFeedItems].sort((a, b) => {
    if (a.isFinished !== b.isFinished) return a.isFinished ? 1 : -1;
    return (a.ts || Number.MAX_SAFE_INTEGER) - (b.ts || Number.MAX_SAFE_INTEGER);
  });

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
    if (!host) return;
    if (!selectedItem) {
      host.innerHTML = '';
      return;
    }
    const ex = selectedItem.extraMarkets || {};
    const goalsObj = ex.total_goals || {};

    host.innerHTML = `
      <section class="panel" style="margin-top:14px;border:1px solid rgba(82,215,209,.4)">
        <div style="display:flex;justify-content:space-between;gap:10px;align-items:center;flex-wrap:wrap">
          <div>
            <h3 style="margin:0">Editar cuotas: ${escape(selectedItem.title)}</h3>
            <small>${escape(selectedItem.league)} · ${escape(selectedItem.dateText)} · ${escape(selectedItem.statusText)}${!selectedItem.isInFeed ? ' · Solo lectura: sin registro asociado en el feed' : !selectedItem.canSaveOdds ? ' · Edición cerrada' : ''}</small>
          </div>
          <button type="button" id="closeOddsEditor">Cerrar</button>
        </div>

        <h4 style="margin:14px 0 6px">1. Resultado (1 / X / 2)</h4>
        <div class="tools">
          <label>Local (1) <input type="text" inputmode="decimal" id="edHome" value="${escape(selectedItem.home)}" style="width:90px"></label>
          <label>Empate (X) <input type="text" inputmode="decimal" id="edDraw" value="${escape(selectedItem.draw)}" style="width:90px"></label>
          <label>Visita (2) <input type="text" inputmode="decimal" id="edAway" value="${escape(selectedItem.away)}" style="width:90px"></label>
        </div>

        ${selectedItem.oneXTwoOnly?'<p class="muted">El registro nuevo está limitado a 1X2. Los mercados adicionales anteriores no se alteran.</p>':''}
        <div ${selectedItem.oneXTwoOnly?'hidden':''}>
        <h4 style="margin:14px 0 6px">2. Ambos anotan</h4>
        <div class="tools">
          <label>Sí anotan ambos <input type="text" inputmode="decimal" id="edBttsYes" value="${escape(ex.btts_yes ?? '')}" style="width:90px"></label>
          <label>No anotan ambos <input type="text" inputmode="decimal" id="edBttsNo" value="${escape(ex.btts_no ?? '')}" style="width:90px"></label>
        </div>

        <h4 style="margin:14px 0 6px">3. Total de goles</h4>
        <div class="tablewrap">
          <table>
            <thead><tr><th>Línea</th><th>Más de</th><th>Menos de</th></tr></thead>
            <tbody>
              ${goalLines.map(line => {
                const rowG = goalsObj[line] || {};
                return `
                  <tr data-goal-line="${escape(line)}">
                    <td><b>Total goles ${escape(line)}</b></td>
                    <td><input type="text" inputmode="decimal" class="g-over" value="${escape(rowG.over ?? '')}" style="width:95px"></td>
                    <td><input type="text" inputmode="decimal" class="g-under" value="${escape(rowG.under ?? '')}" style="width:95px"></td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>

        </div>
        <div class="tools" style="margin-top:14px">
          <button type="button" id="saveAllOddsBtn" ${selectedItem.canSaveOdds ? '' : 'disabled'}>Guardar cuotas</button>
        </div>
      </section>
    `;

    host.querySelector('#closeOddsEditor').onclick = () => {
      selectedItem = null;
      renderEditor();
    };

    host.querySelector('#saveAllOddsBtn').onclick = async () => {
      if (!selectedItem.canSaveOdds || !selectedItem.ts || selectedItem.ts <= Date.now()) {
        alert('Edición no disponible: el encuentro no está registrado en el feed o ya comenzó.');
        return;
      }

      const h = parseOdd(host.querySelector('#edHome').value);
      const d = parseOdd(host.querySelector('#edDraw').value);
      const a = parseOdd(host.querySelector('#edAway').value);
      const by = parseOdd(host.querySelector('#edBttsYes').value);
      const bn = parseOdd(host.querySelector('#edBttsNo').value);

      if ([h, d, a, by, bn].some(v => Number.isNaN(v)) || h == null || a == null || (selectedItem.oneXTwoOnly&&d==null)) {
        alert('Revisa las cuotas: Local y Visita son obligatorias; para los registros nuevos, también Empate (mayores a 1.00).');
        return;
      }

      const totalGoals = {};
      for (const tr of host.querySelectorAll('[data-goal-line]')) {
        const lineKey = tr.dataset.goalLine;
        const ov = parseOdd(tr.querySelector('.g-over').value);
        const un = parseOdd(tr.querySelector('.g-under').value);
        if (Number.isNaN(ov) || Number.isNaN(un)) {
          alert(`Revisa la línea ${lineKey}: cuotas deben ser mayores a 1.00.`);
          return;
        }
        if (ov != null || un != null) {
          totalGoals[lineKey] = {};
          if (ov != null) totalGoals[lineKey].over = ov;
          if (un != null) totalGoals[lineKey].under = un;
        }
      }

      const extraMarkets = { ...(selectedItem.extraMarkets || {}) };
      if(!selectedItem.oneXTwoOnly){
      if (by != null) extraMarkets.btts_yes = by; else delete extraMarkets.btts_yes;
      if (bn != null) extraMarkets.btts_no = bn; else delete extraMarkets.btts_no;
      if (Object.keys(totalGoals).length) extraMarkets.total_goals = totalGoals; else delete extraMarkets.total_goals;
      }

      const btn = host.querySelector('#saveAllOddsBtn');
      const targetItem = selectedItem;
      btn.disabled = true;
      try {
        const { error } = await client.rpc('atl_admin_save_odds', {
          p_source: targetItem.source,
          p_fixture_key: String(targetItem.key),
          p_home: h,
          p_draw: d,
          p_away: a,
          p_extra_markets: extraMarkets
        });
        if (error) throw error;
        targetItem.home = h;
        targetItem.draw = d ?? '';
        targetItem.away = a;
        targetItem.extraMarkets = extraMarkets;
        await loadSports(true);
        notifyAdmin('Cuotas guardadas', targetItem.title);
        if (root.isConnected) await loadOddsAdmin(root);
      } catch (err) {
        alert(err.message || 'No se pudieron guardar las cuotas.');
      } finally {
        if (btn.isConnected) btn.disabled = false;
      }
    };
  };

  root.innerHTML = `
    <div class="tools">
      <input id="oddsSearch" placeholder="Buscar equipo o competición…">
      <select id="oddsSourceFilter">
        <option value="">Todos</option>
        <option value="feed">Partidos (Feed)</option>
        <option value="secondary">Otra fuente</option>
        <option value="manual">Propios</option>
      </select>
      <label style="display:inline-flex;align-items:center;gap:6px">
        <input type="checkbox" id="showFinishedOdds"> Mostrar finalizados
      </label>
    </div>
    <div class="tools" style="flex-wrap:wrap;margin:10px 0">
      <button type="button" id="ssBulk846">Registrar SportScore pendientes</button>
      <button type="button" id="odBulk846">Vincular cuotas Odds API pendientes</button>
      <button type="button" id="ssSync846">Actualizar SportScore (sin créditos Odds)</button>
      <button type="button" id="odSync846">Actualizar The Odds API (1X2)</button>
      <label style="display:inline-flex;align-items:center;gap:6px"><input type="checkbox" id="noQuotes846"> Solo sin cuotas vigentes</label>
    </div>
    <pre id="batchReport846" role="status" style="white-space:pre-wrap;max-height:260px;overflow:auto"></pre>
    <p id="oddsMsg" role="status"></p>
    <div class="tablewrap">
      <table>
        <thead><tr><th>Encuentro</th><th>Estado</th><th>1 / X / 2</th><th>Mercados extra</th><th>Acción</th></tr></thead>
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
    const onlyMissing=root.querySelector('#noQuotes846').checked;
    return all.filter(it =>
      (!onlyMissing || !(it.displayedOdds||[it.home,it.draw,it.away]).every(v=>Number(v)>1) || /no verificadas|pendiente de vínculo/.test(it.oddsLabel||'')) &&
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
      const b1x2 = (it.displayedOdds||[it.home,it.draw,it.away]).filter(v=>v!==''&&v!=null).join(' / ') || 'Sin cuotas';
      return `
        <tr>
          <td><b>${escape(it.title)}</b><br><small>${escape(it.league)} · ${escape(it.dateText)}</small></td>
          <td><span class="tag ${it.started && !it.isFinished ? 'live' : (!it.isFinished ? 'pending' : '')}">${escape(it.statusText)}</span></td>
          <td><b>${escape(b1x2)}</b>${it.oddsLabel?`<br><small>${escape(it.oddsLabel)}</small>`:''}</td>
          <td>${extraCount ? `${extraCount} extra` : 'Solo 1X2'}</td>
          <td>${it.canSaveOdds ? `<button type="button" class="edit-odds-row-btn" data-idx="${idx}">Editar cuotas</button>` : it.registerTargets?.length?'':`<small>${it.isInFeed ? 'Edición cerrada' : 'Pendiente de registro verificable'}</small>`}${(it.registerTargets||[]).map((t,j)=>` <button type="button" class="register-catalog-row-btn" data-idx="${idx}" data-target="${j}">${t.kind==='odds'?'Vincular cuotas Odds API':'Registrar SportScore'}</button>`).join('')}</td>
        </tr>
      `;
    }).join('') || '<tr><td colspan="5">No hay encuentros para mostrar.</td></tr>';

    root.querySelectorAll('.edit-odds-row-btn').forEach(btn => {
      btn.disabled=batchBusy;
      btn.onclick = () => {
        selectedItem = slice[Number(btn.dataset.idx)];
        renderEditor();
        root.querySelector('#oddsEditorBox')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      };
    });

    root.querySelectorAll('.register-catalog-row-btn').forEach(btn=>{
      btn.disabled=batchBusy;
      btn.onclick=()=>{
        const item=slice[Number(btn.dataset.idx)],target=item?.registerTargets?.[Number(btn.dataset.target)];
        if(target)runRegistration([{target,title:item.title}]);
      };
    });
    root.querySelector('#ssBulk846').disabled=batchBusy||!batchTargets(filtered,'sportscore').length;
    root.querySelector('#odBulk846').disabled=batchBusy||!batchTargets(filtered,'odds').length;
    root.querySelector('#ssBulk846').textContent='Registrar SportScore ('+batchTargets(filtered,'sportscore').length+')';
    root.querySelector('#odBulk846').textContent='Vincular cuotas Odds API ('+batchTargets(filtered,'odds').length+')';
    root.querySelector('#oddsPrevPage').disabled = page <= 0;
    root.querySelector('#oddsNextPage').disabled = (page + 1) >= totalPages;
  };

  let batchBusy=false;
  const report=root.querySelector('#batchReport846');report.textContent=previousReport;
  async function invokeCoverage(body){
    const {data,error}=await client.functions.invoke('atl-odds-coverage',{body});
    if(error){let msg=error.message;try{const detail=await error.context?.json();msg=detail?.error||msg;}catch{}throw Error(msg);}
    if(data?.error)throw Error(data.error);return data;
  }
  function lockControls(on){batchBusy=on;for(const el of root.querySelectorAll('#ssBulk846,#odBulk846,#ssSync846,#odSync846,.register-catalog-row-btn,.edit-odds-row-btn'))el.disabled=on;}
  async function runRegistration(items){
    if(batchBusy||!items.length)return;
    if(!confirm('Registrar '+items.length+' encuentro(s) del filtro completo, no solo esta página. Confirma que verificaste las identidades y que gestionarás sus resultados reales. Puede habilitar cuotas 1X2. No se consultará The Odds API ni se generarán tickets o marcadores.'))return;
    lockControls(true);let ok=0,failed=0,stopped=false;const issues=[];
    try{
      for(const {target,title} of items){
        if(!root.isConnected){stopped=true;break;}
        report.textContent=`Registrando ${ok+failed+1}/${items.length}: ${title}…`;
        try{const data=await invokeCoverage({action:'register-catalog',...target,includeOdds:false,confirm:true});if(!data?.fixture_key)throw Error('Registro no confirmado');ok++;}
        catch(e){failed++;const message=e.message||'Error';issues.push(title+': '+message);if(/HTTP (401|403|429)|Acceso denegado|Sesión requerida/i.test(message)){stopped=true;break;}}
      }
    }finally{
      const summary=`Registrados: ${ok} · Errores: ${failed} · Sin intentar: ${items.length-ok-failed}${stopped?' · Proceso detenido por acceso o navegación.':''}`+(issues.length?'\n'+issues.join('\n'):'');
      report.textContent=summary;lockControls(false);
      if(root.isConnected){await loadSports(true);await loadOddsAdmin(root,summary);}
    }
  }
  async function refreshProvider(kind){
    if(batchBusy)return;
    if(kind==='odds'&&!confirm('Consultar 1X2 de ligas configuradas, incluyendo grandes ligas y Libertadores. Consume hasta 10 créditos si no hay caché. ¿Continuar?'))return;
    lockControls(true);report.textContent='Consultando '+kind+'…';let summary='';
    try{const data=await invokeCoverage(kind==='odds'?{action:'odds-only',includeOdds:true,expanded:true,includeExtra:false}:{action:'sportscore-sync',calendar:true,includeOdds:false});
      if(kind==='odds')summary=`The Odds API: ${data.cached?'respuesta en caché':(data.used??'?')+' créditos informados'} · ${data.remaining??'?'} restantes · ${data.catalogSaved??0} encuentros guardados.\n`+(data.rows||[]).map(r=>r.label+': '+(r.error||String(r.catalogSaved??0)+' registros')).join('\n');
      else{const r=data.sportscore||{};summary=`SportScore: ${r.listRequests??0} listas públicas consultadas · ${r.listCount??0} encuentros recibidos · ${r.attempted??0} detalles consultados · ${r.observations??0} observaciones · ${r.saved??0} cuotas válidas · ${r.noValid??0} sin cuota válida · ${r.errors??0} errores. Créditos Odds: 0.`+(r.skipped?'\nPausa: '+(r.reason||'consulta reciente')+(r.blockedUntil?' · hasta '+r.blockedUntil:''):'')+(r.issues?.length?'\n'+r.issues.join('\n'):'');}
    }catch(e){summary=e.message||'No se pudo actualizar';}
    finally{report.textContent=summary;lockControls(false);if(root.isConnected){await loadSports(true);await loadOddsAdmin(root,summary);}}
  }
  root.querySelector('#ssBulk846').onclick=()=>runRegistration(batchTargets(getFiltered(),'sportscore'));
  root.querySelector('#odBulk846').onclick=()=>runRegistration(batchTargets(getFiltered(),'odds'));
  root.querySelector('#ssSync846').onclick=()=>refreshProvider('sportscore');
  root.querySelector('#odSync846').onclick=()=>refreshProvider('odds');
  root.querySelector('#noQuotes846').onchange=()=>{page=0;renderList();};
  root.querySelector('#oddsSearch').oninput = () => { page = 0; renderList(); };
  root.querySelector('#oddsSourceFilter').onchange = () => { page = 0; renderList(); };
  root.querySelector('#showFinishedOdds').onchange = () => { page = 0; renderList(); };
  root.querySelector('#oddsPrevPage').onclick = () => { page--; renderList(); };
  root.querySelector('#oddsNextPage').onclick = () => { page++; renderList(); };

  renderList();
}


// ============================================================================
// BLOQUE 4: PESTAÑA ENCUENTROS PROPIOS
// ============================================================================
async function loadOwnFixtures(root) {
  if (!root) return;
  root.textContent = 'Cargando encuentros propios…';
  let editingId = null;

  const toLocalInput = iso => {
    if (!iso) return '';
    const d = new Date(iso);
    if (!Number.isFinite(+d)) return '';
    return new Date(+d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  };

  const renderPage = async () => {
    const { data, error } = await client
      .from('atl_manual_fixtures')
      .select('id,country_key,competition,home,away,kickoff,status,home_score,away_score,reference_home,reference_draw,reference_away,max_stake_per_user_clp,archived')
      .eq('archived', false)
      .order('kickoff', { ascending: false })
      .limit(100);

    if (!root.isConnected) return;
    if (error) {
      root.textContent = 'No se pudieron cargar los encuentros propios.';
      return;
    }

    const rows = data || [];
    root.innerHTML = `
      <form id="ownFixtureForm" class="panel" style="margin-bottom:16px">
        <h3 id="ownFormTitle" style="margin-top:0">Nuevo encuentro propio</h3>
        <div class="tools">
          <label>País / grupo
            <select name="country_key" required>
              ${leagues.map(([k, n]) => `<option value="${escape(k)}">${escape(n)}</option>`).join('')}
            </select>
          </label>
          <label>Competición / evento <input name="competition" required placeholder="Ej. Liga local o UFC"></label>
          <label>Local <input name="home" required></label>
          <label>Visita <input name="away" required></label>
          <label>Hora inicio <input name="kickoff" type="datetime-local" required></label>
          <label>Estado
            <select name="status">
              <option value="scheduled">Programado</option>
              <option value="live">En juego</option>
              <option value="finished">Finalizado</option>
              <option value="cancelled">Cancelado</option>
            </select>
          </label>
        </div>
        <div class="tools">
          <label>Cuota 1 <input name="reference_home" type="number" step="0.01" min="1.01" style="width:95px"></label>
          <label>Cuota X <input name="reference_draw" type="number" step="0.01" min="1.01" style="width:95px"></label>
          <label>Cuota 2 <input name="reference_away" type="number" step="0.01" min="1.01" style="width:95px"></label>
          <label>Tope por cuenta CLP <input name="max_stake_per_user_clp" type="number" min="500" step="100" style="width:130px"></label>
          <label>Goles local <input name="home_score" type="number" min="0" max="99" style="width:80px"></label>
          <label>Goles visita <input name="away_score" type="number" min="0" max="99" style="width:80px"></label>
        </div>
        <div class="tools">
          <button type="submit">Guardar encuentro</button>
          <button type="button" id="resetOwnForm">Limpiar</button>
        </div>
        <p id="ownFormMsg" role="status" class="muted"></p>
      </form>

      <div class="tablewrap">
        <table>
          <thead><tr><th>Encuentro</th><th>Competición</th><th>Inicio</th><th>Estado</th><th>1/X/2</th><th>Acciones</th></tr></thead>
          <tbody>
            ${rows.map((r, idx) => `
              <tr>
                <td><b>${escape(r.home)} — ${escape(r.away)}</b><small>${escape(r.home_score ?? '—')} : ${escape(r.away_score ?? '—')}</small></td>
                <td>${escape(r.competition)}</td>
                <td>${escape(displayDate(r.kickoff))}</td>
                <td>${escape(label[r.status] || r.status)}</td>
                <td>${escape([r.reference_home, r.reference_draw, r.reference_away].filter(v => v != null).join(' / ') || '—')}</td>
                <td>
                  <button type="button" class="own-edit-btn" data-oidx="${idx}">Editar</button>
                  <button type="button" class="own-del-btn" data-oidx="${idx}">Archivar</button>
                </td>
              </tr>
            `).join('') || '<tr><td colspan="6">Sin encuentros propios registrados.</td></tr>'}
          </tbody>
        </table>
      </div>
    `;

    const form = root.querySelector('#ownFixtureForm');
    const clearForm = () => {
      editingId = null;
      form.reset();
      const titleEl = root.querySelector('#ownFormTitle');
      if (titleEl) titleEl.textContent = 'Nuevo encuentro propio';
    };

    root.querySelector('#resetOwnForm').onclick = clearForm;

    root.querySelectorAll('.own-edit-btn').forEach(btn => {
      btn.onclick = () => {
        const r = rows[Number(btn.dataset.oidx)];
        editingId = r.id;
        for (const k of ['country_key', 'competition', 'home', 'away', 'status', 'reference_home', 'reference_draw', 'reference_away', 'max_stake_per_user_clp', 'home_score', 'away_score']) {
          if (form.elements[k]) form.elements[k].value = r[k] ?? '';
        }
        form.elements.kickoff.value = toLocalInput(r.kickoff);
        root.querySelector('#ownFormTitle').textContent = 'Editar encuentro propio';
        form.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      };
    });

    root.querySelectorAll('.own-del-btn').forEach(btn => {
      btn.onclick = async () => {
        const r = rows[Number(btn.dataset.oidx)];
        if (!confirm(`¿Archivar "${r.home} — ${r.away}"?`)) return;
        const { error: delErr } = await client
          .from('atl_manual_fixtures')
          .update({ archived: true })
          .eq('id', r.id);
        if (delErr) {
          alert(delErr.message);
          return;
        }
        if (editingId === r.id) clearForm();
        await loadSports(true);
        await renderPage();
      };
    });

    form.onsubmit = async e => {
      e.preventDefault();
      const msgEl = root.querySelector('#ownFormMsg');
      const fd = new FormData(form);
      const numOrNull = v => {
        const s = String(v ?? '').trim();
        if (!s) return null;
        const n = Number(s);
        return Number.isFinite(n) ? n : NaN;
      };

      const kickoffDate = new Date(String(fd.get('kickoff') || ''));
      if (!Number.isFinite(+kickoffDate)) {
        if (msgEl) msgEl.textContent = 'Ingresa una fecha y hora de inicio válida.';
        return;
      }

      const payload = {
        country_key: String(fd.get('country_key') || 'cl'),
        competition: String(fd.get('competition') || '').trim(),
        home: String(fd.get('home') || '').trim(),
        away: String(fd.get('away') || '').trim(),
        kickoff: kickoffDate.toISOString(),
        status: String(fd.get('status') || 'scheduled'),
        reference_home: numOrNull(fd.get('reference_home')),
        reference_draw: numOrNull(fd.get('reference_draw')),
        reference_away: numOrNull(fd.get('reference_away')),
        max_stake_per_user_clp: numOrNull(fd.get('max_stake_per_user_clp')),
        home_score: numOrNull(fd.get('home_score')),
        away_score: numOrNull(fd.get('away_score'))
      };

      if (!payload.home || !payload.away || payload.home.toLowerCase() === payload.away.toLowerCase()) {
        if (msgEl) msgEl.textContent = 'Los equipos deben ser válidos y diferentes.';
        return;
      }

      if ([
        payload.reference_home,
        payload.reference_draw,
        payload.reference_away,
        payload.max_stake_per_user_clp,
        payload.home_score,
        payload.away_score
      ].some(v => Number.isNaN(v))) {
        if (msgEl) msgEl.textContent = 'Revisa los valores numéricos ingresados.';
        return;
      }

      if (payload.max_stake_per_user_clp !== null && payload.max_stake_per_user_clp < 500) {
        if (msgEl) msgEl.textContent = 'El tope por cuenta debe ser al menos $500 CLP o dejarse vacío.';
        return;
      }

      if ((payload.home_score === null) !== (payload.away_score === null)) {
        if (msgEl) msgEl.textContent = 'Completa ambos marcadores (local y visita) o déjalos vacíos.';
        return;
      }

      const btn = form.querySelector('[type=submit]');
      const currentEditingId = editingId;
      btn.disabled = true;
      try {
        const q = currentEditingId
          ? client.from('atl_manual_fixtures').update(payload).eq('id', currentEditingId).select('id')
          : client.from('atl_manual_fixtures').insert(payload).select('id');
        const { data: savedRows, error: saveErr } = await q;
        if (saveErr) throw saveErr;

        const savedId = currentEditingId || savedRows?.[0]?.id;
        if (payload.status === 'finished' && payload.home_score != null && payload.away_score != null && savedId) {
          const { error: finishErr } = await client.rpc('atl_finish_fixture', {
            p_fixture_id: String(savedId),
            p_home_goals: payload.home_score,
            p_away_goals: payload.away_score,
            p_match_status: 'finished'
          });
          if (finishErr) throw finishErr;
        }

        clearForm();
        await loadSports(true);
        await renderPage();
        if (root.isConnected && root.querySelector('#ownFormMsg')) {
          root.querySelector('#ownFormMsg').textContent = 'Encuentro guardado.';
        }
      } catch (err) {
        if (root.isConnected && root.querySelector('#ownFormMsg')) {
          root.querySelector('#ownFormMsg').textContent = err.message || 'No se pudo guardar.';
        }
      } finally {
        if (btn.isConnected) btn.disabled = false;
      }
    };
  };

  await renderPage();
}


// ============================================================================
// BLOQUE 5: USUARIOS, BONOS, DEPÓSITOS, TICKETS Y RETIROS
// ============================================================================
async function fetchProfilesMap(userIds = []) {
  const uniqueIds = [...new Set((userIds || []).filter(Boolean).map(String))];
  const map = new Map();
  if (!uniqueIds.length) return map;
  const { data } = await client.from('profiles').select('id,display_name,country,created_at').in('id', uniqueIds);
  for (const p of (data || [])) {
    map.set(String(p.id), p);
  }
  return map;
}

function renderUserCell(userId, profilesMap, explicitName = '') {
  const uid = String(userId || '');
  const p = profilesMap?.get(uid);
  const nameText = String(explicitName || p?.display_name || '').trim();
  if (!uid) return '—';
  if (!nameText) return `<span style="font-family:ui-monospace,monospace;font-size:11.5px">${escape(uid)}</span>`;
  return `<b>${escape(nameText)}</b><small style="display:block;color:var(--muted);font-family:ui-monospace,monospace;font-size:11px;margin-top:2px;word-break:break-all">${escape(uid)}</small>`;
}

function userSearchText(userId, profilesMap, explicitName = '') {
  const uid = String(userId || '').toLowerCase();
  const nameText = String(explicitName || profilesMap?.get(uid)?.display_name || '').toLowerCase();
  return `${nameText} ${uid}`.trim();
}

function humanStatusTag(rawStatus) {
  const s = String(rawStatus || '').toLowerCase();
  const map = {
    active: ['Activo', 'live'],
    completed: ['Completado', 'live'],
    approved: ['Aprobado', 'live'],
    accredited: ['Acreditado', 'live'],
    won: ['Ganado', 'live'],
    open: ['Pendiente', 'pending'],
    pending: ['Pendiente', 'pending'],
    cashed_out: ['Cash out', ''],
    cancelled: ['Cancelado', ''],
    expired: ['Expirado', ''],
    lost: ['Perdido', ''],
    rejected: ['Rechazado', '']
  };
  const [text, cls] = map[s] || [rawStatus || '—', ''];
  return `<span class="tag ${cls}">${escape(text)}</span>`;
}

function resolveLegState(legItem, fallbackTicketStatus = '') {
  if (!legItem || typeof legItem !== 'object') {
    const fb = String(fallbackTicketStatus || '').toLowerCase();
    if (fb === 'cashed_out') return { label: 'Cash out', cls: '' };
    if (fb === 'won') return { label: 'Ganada', cls: 'live' };
    if (fb === 'lost') return { label: 'Perdida', cls: '' };
    return { label: 'Pendiente', cls: 'pending' };
  }

  if (legItem.won === true) return { label: 'Ganada', cls: 'live' };
  if (legItem.won === false) return { label: 'Perdida', cls: '' };

  const raw = [
    legItem.outcome,
    legItem.result,
    legItem.status,
    legItem.state,
    legItem.legStatus,
    legItem.leg_status,
    legItem.match_outcome,
    legItem.matchStatus,
    legItem.match_status
  ].find(v => v !== undefined && v !== null && String(v).trim() !== '');

  const code = String(raw || '').trim().toLowerCase();
  const map = {
    won: ['Ganada', 'live'],
    win: ['Ganada', 'live'],
    winner: ['Ganada', 'live'],
    ganada: ['Ganada', 'live'],
    ganado: ['Ganada', 'live'],
    lost: ['Perdida', ''],
    lose: ['Perdida', ''],
    loser: ['Perdida', ''],
    perdida: ['Perdida', ''],
    perdido: ['Perdida', ''],
    void: ['Anulada', ''],
    refund: ['Devuelta', ''],
    cancelled: ['Cancelada', ''],
    canceled: ['Cancelada', ''],
    cashed_out: ['Cash out', ''],
    cash_out: ['Cash out', ''],
    open: ['Pendiente', 'pending'],
    pending: ['Pendiente', 'pending'],
    scheduled: ['Pendiente', 'pending'],
    live: ['En juego', 'live'],
    in_play: ['En juego', 'live']
  };

  if (map[code]) {
    const [text, cls] = map[code];
    return { label: text, cls };
  }

  const fb = String(fallbackTicketStatus || '').toLowerCase();
  if (fb === 'cashed_out') return { label: 'Cash out', cls: '' };
  if (fb === 'won') return { label: 'Ganada', cls: 'live' };
  if (fb === 'lost') return { label: 'Perdida', cls: '' };

  return { label: raw ? String(raw) : 'Pendiente', cls: 'pending' };
}

function renderLegStateBadge(stateObj) {
  return `<span class="tag ${escape(stateObj.cls || '')}" style="margin-left:6px;vertical-align:middle">${escape(stateObj.label)}</span>`;
}

function getTicketLegs(rec) {
  return Array.isArray(rec?.items) ? rec.items : [];
}

function resolveTicketTotalOdd(rec) {
  const candidates = [
    rec?.calculation?.totalOdd,
    rec?.calculation?.total_odd,
    rec?.totalOdd,
    rec?.total_odd,
    rec?.odd,
    rec?.odds
  ];
  for (const c of candidates) {
    const n = Number(c);
    if (Number.isFinite(n) && n >= 1) return n.toFixed(2);
  }
  const items = getTicketLegs(rec);
  const legOdds = items.map(it => Number(it?.odd ?? it?.price ?? it?.factor)).filter(n => Number.isFinite(n) && n > 0);
  if (legOdds.length) {
    const prod = legOdds.reduce((a, b) => a * b, 1);
    if (prod >= 1) return prod.toFixed(2);
  }
  return '—';
}

function renderTicketLegsList(rec, fallbackTicketStatus = '') {
  const items = getTicketLegs(rec);
  if (!items.length) {
    return `<div style="color:var(--muted);font-size:12px">No hay selecciones guardadas en el registro de este ticket.</div>`;
  }
  return items.map(it => {
    const home = it.home || 'Local';
    const away = it.away || 'Visita';
    const pick = it.pick || it.selection || '—';
    const market = it.market || it.market_name || '';
    const rawOdd = Number(it.odd ?? it.price ?? it.factor);
    const odd = Number.isFinite(rawOdd) && rawOdd > 0 ? `@${rawOdd.toFixed(2)}` : '';
    const legState = resolveLegState(it, fallbackTicketStatus);
    return `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;padding:8px 10px;border-radius:8px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.07);font-size:12.5px">
        <div>
          <div style="font-weight:600">${escape(home)} vs ${escape(away)}</div>
          <div style="color:#45cfc9;font-size:12px;margin-top:3px">${escape(pick)}${market ? ` · <span style="color:var(--muted)">${escape(market)}</span>` : ''}</div>
        </div>
        <div style="font-weight:700;white-space:nowrap">${escape(odd)}${renderLegStateBadge(legState)}</div>
      </div>
    `;
  }).join('');
}

function renderTicketDetailPanelHtml(ticketRow) {
  if (!ticketRow) {
    return `<div style="height:100%;min-height:180px;display:flex;align-items:center;justify-content:center;text-align:center;padding:18px;border-radius:8px;border:1px dashed rgba(255,255,255,.12);color:var(--muted);font-size:12.5px">Haz clic en <b>Ver detalle</b> en cualquier ticket de la izquierda para ver aquí sus partidos y datos.</div>`;
  }
  const rec = ticketRow.record || {};
  const stCode = String(ticketRow.outcome || ticketRow.status || '').toLowerCase();
  const modeText = rec?.calculation?.mode === 'combo' ? 'Combinada' : 'Simple';
  const totalOddStr = resolveTicketTotalOdd(rec);

  return `
    <div style="padding:12px 14px;border-radius:8px;background:rgba(255,255,255,.025);border:1px solid rgba(255,255,255,.09);display:grid;gap:10px">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
        <div>
          <strong style="font-size:13.5px">#${escape(String(ticketRow.id || '').slice(0, 8).toUpperCase())}</strong>
          <span style="color:var(--muted);font-size:12px;margin-left:6px">${escape(modeText)}</span>
        </div>
        ${humanStatusTag(stCode)}
      </div>
      <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;font-size:12px;color:var(--muted)">
        <span>Apostado: <b style="color:var(--text)">${escape(fmtCLP(ticketRow.stake_clp))}</b></span>
        <span>Pago / Cash out: <b style="color:var(--text)">${escape(fmtCLP(ticketRow.payout_clp))}</b></span>
        <span>Cuota total: <b style="color:var(--text)">${escape(totalOddStr)}</b></span>
      </div>
      <div style="font-size:11.5px;color:var(--muted)">ID completo: <span style="font-family:ui-monospace,monospace;color:var(--text)">${escape(ticketRow.id || '—')}</span></div>
      <div style="display:grid;gap:7px">
        ${renderTicketLegsList(rec, stCode)}
      </div>
    </div>
  `;
}

function parseBonusTicketsList(rawTickets, ticketsById) {
  if (!Array.isArray(rawTickets)) return [];
  return rawTickets.map((t, i) => {
    let rawId = '';
    let stakeNum = NaN;
    let st = '';
    if (t && typeof t === 'object') {
      rawId = String(t.ticket_id || t.id || t.ticketId || '').trim();
      stakeNum = Number(t.stake_clp ?? t.amount_clp ?? t.used);
      st = String(t.status || t.outcome || '').trim();
    } else {
      rawId = String(t || '').trim();
    }

    const matchedTicket = rawId
      ? (ticketsById.get(rawId) || [...ticketsById.values()].find(tk => String(tk.id || '').startsWith(rawId)))
      : null;

    const finalId = String(matchedTicket?.id || rawId || '').trim();
    const finalStake = Number.isFinite(stakeNum) && stakeNum > 0
      ? stakeNum
      : (matchedTicket && Number.isFinite(Number(matchedTicket.stake_clp)) ? Number(matchedTicket.stake_clp) : NaN);
    const finalStatus = st || String(matchedTicket?.outcome || matchedTicket?.status || '').trim();

    return {
      idx: i,
      code: finalId ? `#${finalId.slice(0, 8).toUpperCase()}` : `Ticket ${i + 1}`,
      fullId: finalId,
      stake: Number.isFinite(finalStake) ? fmtCLP(finalStake) : '—',
      status: finalStatus,
      ticketRow: matchedTicket || null
    };
  });
}

function renderBonusTicketsExpandRow(rawTickets, detailId, ticketsById) {
  const list = parseBonusTicketsList(rawTickets, ticketsById);
  if (!list.length) return '';

  const sidePanelId = `${detailId}_sideDetail`;

  const rowsHtml = list.map((item, i) => {
    const hasDetail = Boolean(item.ticketRow);
    return `
      <tr>
        <td style="padding:7px 10px;border-bottom:1px solid rgba(255,255,255,.06);font-family:ui-monospace,monospace;font-size:12px;white-space:nowrap"><b>${escape(item.code)}</b></td>
        <td style="padding:7px 10px;border-bottom:1px solid rgba(255,255,255,.06);white-space:nowrap"><b>${escape(item.stake)}</b></td>
        <td style="padding:7px 10px;border-bottom:1px solid rgba(255,255,255,.06);white-space:nowrap">${item.status ? humanStatusTag(item.status) : '<span class="muted">—</span>'}</td>
        <td style="padding:7px 10px;border-bottom:1px solid rgba(255,255,255,.06);white-space:nowrap;text-align:right">
          ${hasDetail
            ? `<button type="button" class="bonus-single-ticket-btn" data-bonus-row="${escape(detailId)}" data-ticket-idx="${i}" style="background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.12);color:var(--text);border-radius:7px;padding:4px 8px;font-size:11.5px;cursor:pointer">Ver detalle</button>`
            : '<span class="muted" style="font-size:11px">Sin detalle</span>'}
        </td>
      </tr>
    `;
  }).join('');

  return `
    <tr id="${escape(detailId)}" hidden style="background:rgba(255,255,255,.02)">
      <td colspan="7">
        <div style="padding:12px;border-left:3px solid #45cfc9;border-radius:8px;background:rgba(255,255,255,.02);display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px;align-items:start">
          <div>
            <div style="font-size:12px;color:var(--muted);margin-bottom:8px">Tickets asociados al bono (${list.length})</div>
            <div style="max-height:260px;overflow:auto;border:1px solid rgba(255,255,255,.08);border-radius:8px">
              <table style="width:100%;border-collapse:collapse;font-size:12px">
                <thead>
                  <tr style="background:rgba(255,255,255,.03);color:var(--muted);font-size:11px;text-transform:uppercase">
                    <th style="padding:7px 10px;text-align:left">Ticket</th>
                    <th style="padding:7px 10px;text-align:left">Monto</th>
                    <th style="padding:7px 10px;text-align:left">Estado</th>
                    <th style="padding:7px 10px;text-align:right">Detalle</th>
                  </tr>
                </thead>
                <tbody>${rowsHtml}</tbody>
              </table>
            </div>
          </div>
          <div id="${escape(sidePanelId)}">
            ${renderTicketDetailPanelHtml(null)}
          </div>
        </div>
      </td>
    </tr>
  `;
}

function miniKpiRow(cards) {
  return `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;margin:12px 0">${cards.map(([lbl, val]) => `<div style="padding:10px 12px;border-radius:10px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.07)"><small style="display:block;color:var(--muted);font-size:11px">${escape(lbl)}</small><strong style="font-size:15px">${escape(val)}</strong></div>`).join('')}</div>`;
}

async function loadAccounts(view) {
  const request = ++requestNo;
  const target = view === 'resumen' ? 'accountOverview' : 'accountRows';
  try {
    const { data: auth, error: ae } = await client.auth.getUser();
    if (ae || auth?.user?.app_metadata?.atlantis_admin !== true) throw Error('Permiso administrativo no disponible');
    const { data: allowed, error: pe } = await client.rpc('atlantis_admin_read_enabled');
    if (pe || allowed !== true) throw Error('Permiso administrativo no habilitado.');

    if (view === 'resumen') {
      const [usersCount, approvedCount, pendingCount, pendingWithdrawals, bonRows, depRows, ticRows] = await Promise.all([
        client.from('profiles').select('id', { count: 'exact', head: true }),
        client.from('verification_status').select('user_id', { count: 'exact', head: true }).eq('identity_status', 'approved'),
        client.from('verification_status').select('user_id', { count: 'exact', head: true }).eq('identity_status', 'pending'),
        client.from('withdrawal_requests').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
        client.rpc('atl_admin_list_bonuses'),
        client.rpc('atl_admin_list_deposits'),
        client.rpc('atl_admin_list_tickets')
      ]);
      if (request !== requestNo || current !== view) return;
      const strongs = document.querySelectorAll('.metrics .metric strong');
      if (strongs[0]) strongs[0].textContent = String(usersCount.count ?? '—');
      if (strongs[1]) strongs[1].textContent = String(approvedCount.count ?? '—');
      if (strongs[2]) strongs[2].textContent = String(pendingCount.count ?? '—');
      if (strongs[3]) strongs[3].textContent = String(matches.length);
      const activeBonuses = (bonRows.data || []).filter(b => b.bonus_status === 'active').length;
      const depositsTotal = (depRows.data || []).length;
      const ticketsTotal = (ticRows.data || []).length;
      if ($(target)) {
        $(target).textContent = `Usuarios: ${usersCount.count ?? 0} · Bonos activos: ${activeBonuses} · Depósitos: ${depositsTotal} · Tickets: ${ticketsTotal} · Retiros pendientes: ${pendingWithdrawals.count ?? 0}`;
      }
      return;
    }

    const tableName = view === 'usuarios' ? 'profiles' : 'verification_status';
    const cols = view === 'usuarios' ? 'id,display_name,country,created_at' : 'user_id,identity_status,age_verified';
    const orderCol = view === 'usuarios' ? 'id' : 'user_id';
    const { data, error, count } = await client.from(tableName).select(cols, { count: 'exact' }).order(orderCol).limit(50);
    if (error) throw Error('No fue posible consultar los registros.');
    if (request !== requestNo || current !== view || !$(target)) return;

    const isUsers = view === 'usuarios';
    const headers = isUsers ? ['Nombre', 'País', 'ID'] : ['Usuario', 'Identidad', 'Edad'];
    const rows = (data || []).map(r => isUsers
      ? [r.display_name || 'Sin nombre', r.country || '—', r.id]
      : [r.user_id, r.identity_status || '—', r.age_verified ? 'Verificada' : 'Pendiente']
    );

    $(target).innerHTML = `
      <p class="account-count">${count ?? 0} registros</p>
      <div class="tablewrap">
        <table>
          <thead><tr>${headers.map(h => `<th>${escape(h)}</th>`).join('')}</tr></thead>
          <tbody>
            ${rows.map(row => `<tr>${row.map((cell, i) => `<td data-label="${escape(headers[i])}">${escape(cell)}</td>`).join('')}</tr>`).join('') || '<tr><td colspan="3">Sin registros.</td></tr>'}
          </tbody>
        </table>
      </div>
    `;
  } catch (e) {
    if (request === requestNo && current === view && $(target)) $(target).textContent = e.message;
  }
}

async function loadBonusesAdmin(root) {
  if (!root) return;
  root.textContent = 'Cargando bonos activados…';
  try {
    const [bonusesRes, ticketsRes] = await Promise.all([
      client.rpc('atl_admin_list_bonuses'),
      client.rpc('atl_admin_list_tickets')
    ]);
    if (bonusesRes.error) throw bonusesRes.error;
    if (ticketsRes.error) {
      console.warn('No se pudieron cargar tickets asociados a bonos:', ticketsRes.error);
    }
    if (!root.isConnected) return;

    const rows = Array.isArray(bonusesRes.data) ? bonusesRes.data : [];
    const ticketRows = Array.isArray(ticketsRes.data) ? ticketsRes.data : [];
    const ticketsById = new Map();
    for (const tk of ticketRows) {
      if (tk?.id) ticketsById.set(String(tk.id), tk);
    }

    const profilesMap = await fetchProfilesMap(rows.map(r => r.user_id));
    if (!root.isConnected) return;

    const activeCount = rows.filter(r => r.bonus_status === 'active').length;
    const activeBalance = rows.filter(r => r.bonus_status === 'active').reduce((acc, r) => acc + (Number(r.bonus_balance_clp) || 0), 0);

    root.innerHTML = `
      ${miniKpiRow([
        ['Bonos totales', String(rows.length)],
        ['Bonos activos', String(activeCount)],
        ['Saldo bono activo', fmtCLP(activeBalance)]
      ])}
      <div class="tools">
        <input id="bonusSearch" placeholder="Buscar usuario, código o ID…" aria-label="Buscar bono">
        <select id="bonusStatusFilter" aria-label="Estado de bono">
          <option value="">Todos los estados</option>
          <option value="active">Activo</option>
          <option value="completed">Completado</option>
          <option value="cancelled">Cancelado</option>
          <option value="expired">Expirado</option>
        </select>
      </div>
      <p id="bonusCountMsg" role="status" class="muted"></p>
      <div class="tablewrap">
        <table>
          <thead>
            <tr>
              <th>Usuario</th>
              <th>Bono / Código</th>
              <th>Estado</th>
              <th>Saldo bono</th>
              <th>Rollover</th>
              <th>Tickets</th>
              <th>Activado</th>
            </tr>
          </thead>
          <tbody id="bonusTbody"></tbody>
        </table>
      </div>
    `;

    const paint = () => {
      const q = root.querySelector('#bonusSearch').value.trim().toLowerCase();
      const st = root.querySelector('#bonusStatusFilter').value;
      const filtered = rows.filter(r => {
        const uTxt = userSearchText(r.user_id, profilesMap, r.display_name);
        const hay = `${uTxt} ${r.promo_code || ''} ${r.source_type || ''} ${r.bonus_id || ''}`.toLowerCase();
        return (!st || r.bonus_status === st) && (!q || hay.includes(q));
      });

      const parsedByRow = new Map();

      root.querySelector('#bonusCountMsg').textContent = `${filtered.length} bonos mostrados${ticketsRes.error ? ' · detalle de tickets no disponible' : ''}`;
      root.querySelector('#bonusTbody').innerHTML = filtered.map((r, idx) => {
        const done = Number(r.rollover_completed_clp || 0);
        const target = Number(r.rollover_target_clp || 0);
        const rem = r.rollover_remaining_clp != null ? Number(r.rollover_remaining_clp) : Math.max(0, target - done);
        const pct = target > 0 ? Math.min(100, Math.round((done / target) * 100)) : 0;
        const codeText = r.promo_code ? `${r.promo_code}` : (r.source_type || 'Bono');
        const detailId = `bonusTicketsRow_${idx}`;
        const parsedList = parseBonusTicketsList(r.tickets_played, ticketsById);
        parsedByRow.set(detailId, parsedList);
        const hasList = parsedList.length > 0;
        const countLabel = Array.isArray(r.tickets_played)
          ? `${parsedList.length} ${parsedList.length === 1 ? 'ticket' : 'tickets'}`
          : String(Number.isFinite(Number(r.tickets_played)) ? Number(r.tickets_played) : 0);

        const ticketsCell = hasList
          ? `<button type="button" class="bonus-tickets-toggle" data-bonus-target="${escape(detailId)}" data-count="${escape(String(parsedList.length))}">Ver tickets (${escape(String(parsedList.length))}) ▾</button>`
          : `<span class="muted">${escape(countLabel)}</span>`;

        return `
          <tr>
            <td>${renderUserCell(r.user_id, profilesMap, r.display_name)}</td>
            <td><b>${escape(codeText)}</b><small style="display:block;color:var(--muted);margin-top:2px">${escape(r.source_type || 'promo')} · Cuota mín. ${escape(r.min_simple_odd ?? '1.50')} / ${escape(r.min_combo_leg_odd ?? '1.30')}</small></td>
            <td style="white-space:nowrap">${humanStatusTag(r.bonus_status)}</td>
            <td style="white-space:nowrap"><b>${escape(fmtCLP(r.bonus_balance_clp))}</b></td>
            <td style="min-width:170px">
              <div style="display:flex;justify-content:space-between;gap:8px;font-size:12px"><b>${pct}%</b><span>${escape(fmtCLP(done))} / ${escape(fmtCLP(target))}</span></div>
              <div style="height:6px;border-radius:999px;background:rgba(255,255,255,.1);overflow:hidden;margin:5px 0"><div style="height:100%;width:${pct}%;background:#45cfc9"></div></div>
              <small style="color:var(--muted)">Restante: ${escape(fmtCLP(rem))}</small>
            </td>
            <td style="white-space:nowrap">${ticketsCell}</td>
            <td style="white-space:nowrap">${escape(displayDate(r.created_at))}</td>
          </tr>
          ${hasList ? renderBonusTicketsExpandRow(r.tickets_played, detailId, ticketsById) : ''}
        `;
      }).join('') || '<tr><td colspan="7">Sin bonos registrados.</td></tr>';

      root.querySelectorAll('.bonus-tickets-toggle').forEach(btn => {
        btn.onclick = () => {
          const detRow = root.querySelector(`#${CSS.escape(btn.dataset.bonusTarget)}`);
          if (!detRow) return;
          detRow.hidden = !detRow.hidden;
          const cnt = btn.dataset.count || '';
          btn.textContent = detRow.hidden ? `Ver tickets (${cnt}) ▾` : 'Ocultar ▴';
        };
      });

      root.querySelectorAll('.bonus-single-ticket-btn').forEach(btn => {
        btn.onclick = () => {
          const rowId = btn.dataset.bonusRow || '';
          const tIdx = Number(btn.dataset.ticketIdx);
          const list = parsedByRow.get(rowId) || [];
          const picked = list[tIdx];
          const sideBox = root.querySelector(`#${CSS.escape(`${rowId}_sideDetail`)}`);
          if (!sideBox || !picked?.ticketRow) return;
          sideBox.innerHTML = renderTicketDetailPanelHtml(picked.ticketRow);
        };
      });
    };

    root.querySelector('#bonusSearch').oninput = paint;
    root.querySelector('#bonusStatusFilter').onchange = paint;
    paint();
  } catch (e) {
    if (root.isConnected) root.textContent = e.message || 'No se pudieron cargar los bonos.';
  }
}

async function loadDepositsAdmin(root) {
  if (!root) return;
  root.textContent = 'Cargando depósitos de usuarios…';
  try {
    const { data, error } = await client.rpc('atl_admin_list_deposits');
    if (error) throw error;
    if (!root.isConnected) return;

    const rows = Array.isArray(data) ? data : [];
    const profilesMap = await fetchProfilesMap(rows.map(r => r.user_id));
    if (!root.isConnected) return;

    const approvedRows = rows.filter(r => ['approved', 'accredited'].includes(String(r.status || '').toLowerCase()));
    const totalApprovedClp = approvedRows.reduce((acc, r) => acc + (Number(r.amount_clp) || 0), 0);

    root.innerHTML = `
      ${miniKpiRow([
        ['Depósitos totales', String(rows.length)],
        ['Aprobados', String(approvedRows.length)],
        ['Monto aprobado', fmtCLP(totalApprovedClp)]
      ])}
      <div class="tools">
        <input id="depositSearch" placeholder="Buscar usuario, referencia o pago…" aria-label="Buscar depósito">
        <select id="depositStatusFilter" aria-label="Estado de depósito">
          <option value="">Todos los estados</option>
          <option value="approved">Aprobado</option>
          <option value="pending">Pendiente</option>
          <option value="rejected">Rechazado</option>
          <option value="cancelled">Cancelado</option>
        </select>
      </div>
      <p id="depositCountMsg" role="status" class="muted"></p>
      <div class="tablewrap">
        <table>
          <thead>
            <tr>
              <th>Usuario</th>
              <th>Monto</th>
              <th>Estado</th>
              <th>Referencia / Pago</th>
              <th>Fecha depósito</th>
            </tr>
          </thead>
          <tbody id="depositTbody"></tbody>
        </table>
      </div>
    `;

    const paint = () => {
      const q = root.querySelector('#depositSearch').value.trim().toLowerCase();
      const st = root.querySelector('#depositStatusFilter').value;
      const filtered = rows.filter(r => {
        const uTxt = userSearchText(r.user_id, profilesMap, r.display_name);
        const hay = `${uTxt} ${r.external_reference || ''} ${r.payment_id || ''} ${r.preference_id || ''}`.toLowerCase();
        return (!st || String(r.status || '').toLowerCase() === st) && (!q || hay.includes(q));
      });

      root.querySelector('#depositCountMsg').textContent = `${filtered.length} depósitos mostrados`;
      root.querySelector('#depositTbody').innerHTML = filtered.map(r => {
        const mainRef = r.payment_id || r.external_reference || r.preference_id || '—';
        return `
          <tr>
            <td>${renderUserCell(r.user_id, profilesMap, r.display_name)}</td>
            <td style="white-space:nowrap"><b>${escape(fmtCLP(r.amount_clp))}</b></td>
            <td style="white-space:nowrap">${humanStatusTag(r.status)}</td>
            <td style="white-space:nowrap"><b>${escape(mainRef)}</b></td>
            <td style="white-space:nowrap">${escape(displayDate(r.created_at))}</td>
          </tr>
        `;
      }).join('') || '<tr><td colspan="5">Sin depósitos registrados.</td></tr>';
    };

    root.querySelector('#depositSearch').oninput = paint;
    root.querySelector('#depositStatusFilter').onchange = paint;
    paint();
  } catch (e) {
    if (root.isConnected) root.textContent = e.message || 'No se pudieron cargar los depósitos.';
  }
}

async function loadTicketsAdmin(root) {
  if (!root) return;
  root.textContent = 'Cargando tickets de usuarios…';
  try {
    const [ticketsRes, bonusesRes, depositsRes] = await Promise.all([
      client.rpc('atl_admin_list_tickets'),
      client.rpc('atl_admin_list_bonuses'),
      client.rpc('atl_admin_list_deposits')
    ]);
    if (ticketsRes.error) throw ticketsRes.error;
    if (bonusesRes.error) console.warn('No se pudieron cargar bonos para el inspector:', bonusesRes.error);
    if (depositsRes.error) console.warn('No se pudieron cargar depósitos para el inspector:', depositsRes.error);
    if (!root.isConnected) return;

    const rows = Array.isArray(ticketsRes.data) ? ticketsRes.data : [];
    const allBonuses = Array.isArray(bonusesRes.data) ? bonusesRes.data : [];
    const allDeposits = Array.isArray(depositsRes.data) ? depositsRes.data : [];
    const userIds = [...new Set([
      ...rows.map(r => r.user_id),
      ...allBonuses.map(r => r.user_id),
      ...allDeposits.map(r => r.user_id)
    ].filter(Boolean))];
    const profilesMap = await fetchProfilesMap(userIds);
    if (!root.isConnected) return;

    const totalStake = rows.reduce((acc, r) => acc + (Number(r.stake_clp) || 0), 0);
    const totalPayout = rows.reduce((acc, r) => acc + (Number(r.payout_clp) || 0), 0);

    const summarizeShort = (rec, statusCode) => {
      const items = getTicketLegs(rec);
      const isCashOut = String(statusCode || '').toLowerCase() === 'cashed_out';
      const base = items.length
        ? `${items.length} ${items.length === 1 ? 'partido' : 'partidos'}`
        : 'Sin detalle de partidos';
      return isCashOut ? `${base} · Cerrado anticipado` : base;
    };

    const userOptionLabel = uid => {
      const p = profilesMap.get(String(uid));
      const nm = p?.display_name ? String(p.display_name).trim() : '';
      return nm ? `${nm} — ${uid}` : String(uid);
    };

    root.innerHTML = `
      ${miniKpiRow([
        ['Tickets totales', String(rows.length)],
        ['Monto apostado', fmtCLP(totalStake)],
        ['Pagos / Cash out', fmtCLP(totalPayout)]
      ])}
      <div class="tools">
        <input id="ticketSearch" placeholder="Buscar equipo, pronóstico o ID de ticket…" aria-label="Buscar ticket">
        <select id="ticketUserFilter" aria-label="Filtrar por usuario">
          <option value="">Todos los usuarios (${userIds.length})</option>
          ${userIds.map(uid => `<option value="${escape(uid)}">${escape(userOptionLabel(uid))}</option>`).join('')}
        </select>
        <select id="ticketStatusFilter" aria-label="Estado del ticket">
          <option value="">Todos los estados</option>
          <option value="open">Pendiente</option>
          <option value="won">Ganado</option>
          <option value="lost">Perdido</option>
          <option value="cashed_out">Cash out</option>
        </select>
      </div>
      <div id="userInspectorBox"></div>
      <p id="ticketCountMsg" role="status" class="muted"></p>
      <div class="tablewrap">
        <table>
          <thead>
            <tr>
              <th>Ticket</th>
              <th>Usuario</th>
              <th>Resumen</th>
              <th>Apostado</th>
              <th>Pago / Cash out</th>
              <th>Estado</th>
              <th>Fecha</th>
              <th>Detalle</th>
            </tr>
          </thead>
          <tbody id="ticketTbody"></tbody>
        </table>
      </div>
    `;

    let inspectorSeq = 0;
    const renderInspector = async uid => {
      const seq = ++inspectorSeq;
      const box = root.querySelector('#userInspectorBox');
      if (!box) return;
      if (!uid) {
        box.innerHTML = '';
        return;
      }
      box.innerHTML = `<section class="panel" style="margin:12px 0;border:1px solid rgba(82,215,209,.35)"><small>Cargando resumen de ${escape(userOptionLabel(uid))}…</small></section>`;
      const walletRes = await client.from('clp_wallets').select('balance_clp,updated_at').eq('user_id', uid).maybeSingle();
      if (seq !== inspectorSeq || !box.isConnected) return;
      const uTickets = rows.filter(r => String(r.user_id) === String(uid));
      const uBonuses = allBonuses.filter(b => String(b.user_id) === String(uid));
      const uDeposits = allDeposits.filter(d => String(d.user_id) === String(uid));
      const bal = walletRes.data?.balance_clp ?? 0;

      box.innerHTML = `
        <section class="panel" style="margin:12px 0;border:1px solid rgba(82,215,209,.4)">
          <h3 style="margin:0 0 8px">Inspector de usuario: ${escape(userOptionLabel(uid))}</h3>
          <div class="line"><span>Saldo CLP disponible</span><b>${escape(fmtCLP(bal))}</b></div>
          <div class="line"><span>Tickets registrados</span><b>${uTickets.length}</b></div>
          <div class="line"><span>Bonos</span><b>${uBonuses.length ? uBonuses.map(b => `${b.promo_code || b.source_type} (${b.bonus_status} · ${fmtCLP(b.bonus_balance_clp)})`).join(' | ') : 'Sin bonos'}</b></div>
          <div class="line"><span>Últimos depósitos</span><b>${uDeposits.length ? uDeposits.map(d => `${fmtCLP(d.amount_clp)} (${d.status} · ${displayDate(d.created_at)})`).join(' | ') : 'Sin depósitos'}</b></div>
        </section>
      `;
    };

    const paint = () => {
      const q = root.querySelector('#ticketSearch').value.trim().toLowerCase();
      const uid = root.querySelector('#ticketUserFilter').value;
      const st = root.querySelector('#ticketStatusFilter').value;

      const filtered = rows.filter(r => {
        const rec = r.record || {};
        const stCode = String(r.outcome || r.status || '').toLowerCase();
        const itemsText = getTicketLegs(rec).map(it => `${it.home || ''} ${it.away || ''} ${it.pick || ''}`).join(' ').toLowerCase();
        const hay = `${r.id || ''} ${userSearchText(r.user_id, profilesMap, r.display_name)} ${itemsText} ${r.outcome || ''} ${r.status || ''}`;
        return (!uid || String(r.user_id) === uid) &&
          (!st || stCode === st) &&
          (!q || hay.includes(q));
      });

      root.querySelector('#ticketCountMsg').textContent = `${filtered.length} tickets mostrados`;
      root.querySelector('#ticketTbody').innerHTML = filtered.map((r, idx) => {
        const rec = r.record || {};
        const stCode = String(r.outcome || r.status || '').toLowerCase();
        const modeText = rec?.calculation?.mode === 'combo' ? 'Combinada' : 'Simple';
        const payoutNote = stCode === 'open' ? 'Estimado abierto' : (stCode === 'cashed_out' ? 'Cobrado cash out' : '');
        const detailId = `ticketDetailRow_${idx}`;
        const totalOddStr = resolveTicketTotalOdd(rec);
        return `
          <tr>
            <td style="white-space:nowrap"><b>#${escape(String(r.id || '').slice(0, 8).toUpperCase())}</b><small style="display:block;color:var(--muted);font-size:11px">${escape(modeText)}</small></td>
            <td>${renderUserCell(r.user_id, profilesMap, r.display_name)}</td>
            <td>${escape(summarizeShort(rec, stCode))}</td>
            <td style="white-space:nowrap"><b>${escape(fmtCLP(r.stake_clp))}</b></td>
            <td style="white-space:nowrap"><b>${escape(fmtCLP(r.payout_clp))}</b>${payoutNote ? `<small style="display:block;color:var(--muted);font-size:11px">${escape(payoutNote)}</small>` : ''}</td>
            <td style="white-space:nowrap">${humanStatusTag(stCode)}</td>
            <td style="white-space:nowrap">${escape(displayDate(r.created_at))}</td>
            <td style="white-space:nowrap"><button type="button" class="ticket-detail-btn" data-detail-target="${escape(detailId)}">Ver detalle ▾</button></td>
          </tr>
          <tr id="${escape(detailId)}" hidden style="background:rgba(255,255,255,.02)">
            <td colspan="8">
              <div style="padding:10px 12px;border-left:3px solid #45cfc9;border-radius:8px;background:rgba(255,255,255,.02);display:grid;gap:8px">
                <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;font-size:12px;color:var(--muted)">
                  <span>ID completo: <b style="color:var(--text);font-family:ui-monospace,monospace">${escape(r.id || '')}</b></span>
                  <span>Cuota total: <b style="color:var(--text)">${escape(totalOddStr)}</b></span>
                </div>
                ${renderTicketLegsList(rec, stCode)}
              </div>
            </td>
          </tr>
        `;
      }).join('') || '<tr><td colspan="8">Sin tickets para este filtro.</td></tr>';

      root.querySelectorAll('.ticket-detail-btn').forEach(btn => {
        btn.onclick = () => {
          const detRow = root.querySelector(`#${CSS.escape(btn.dataset.detailTarget)}`);
          if (!detRow) return;
          detRow.hidden = !detRow.hidden;
          btn.textContent = detRow.hidden ? 'Ver detalle ▾' : 'Ocultar ▴';
        };
      });
    };

    root.querySelector('#ticketSearch').oninput = paint;
    root.querySelector('#ticketStatusFilter').onchange = paint;
    root.querySelector('#ticketUserFilter').onchange = e => {
      paint();
      void renderInspector(e.target.value);
    };

    paint();
  } catch (e) {
    if (root.isConnected) root.textContent = e.message || 'No se pudieron cargar los tickets.';
  }
}

async function loadIdentityReviews(root) {
  if (!root) return;
  root.textContent = 'Cargando solicitudes documentales…';
  const { data, error } = await client
    .from('atl_identity_review')
    .select('id,user_id,full_name,rut,birth_date,status,review_note')
    .order('created_at', { ascending: false })
    .limit(30);

  if (!root.isConnected) return;
  if (error || !data?.length) {
    root.textContent = error ? 'No se pudieron cargar las solicitudes.' : 'No hay solicitudes documentales.';
    return;
  }

  root.innerHTML = data.map(r => `
    <article class="panel" style="margin-bottom:12px">
      <strong>${escape(r.full_name)}</strong> · ${humanStatusTag(r.status)}
      <p style="margin:6px 0">RUT: ${escape(r.rut)} · Nacimiento: ${escape(r.birth_date)} · Cuenta: ${escape(r.user_id)}</p>
      ${r.review_note ? `<small>${escape(r.review_note)}</small>` : ''}
    </article>
  `).join('');
}

async function loadWithdrawals(root) {
  if (!root) return;
  root.textContent = 'Consultando solicitudes de retiro…';
  try {
    const { data, error } = await client
      .from('withdrawal_requests')
      .select('id,user_id,amount_clp,holder_name,rut,bank,account_type,account_number,status,reject_reason,created_at')
      .order('created_at', { ascending: false })
      .limit(100);

    if (error) throw error;
    if (!root.isConnected) return;

    const rows = data || [];
    root.innerHTML = rows.length
      ? rows.map(r => `
          <article class="panel" style="margin-bottom:12px">
            <div style="display:flex;justify-content:space-between;gap:10px;align-items:center">
              <strong>${escape(fmtCLP(r.amount_clp))}</strong>
              ${humanStatusTag(r.status)}
            </div>
            <p style="margin:8px 0 4px"><b>Titular:</b> ${escape(r.holder_name)} · <b>RUT:</b> ${escape(r.rut)}</p>
            <p style="margin:0 0 4px"><b>Banco:</b> ${escape(r.bank)} · <b>Tipo:</b> ${escape(r.account_type)} · <b>Cuenta:</b> ${escape(r.account_number)}</p>
            <small style="display:block;color:var(--muted)">Usuario: ${escape(r.user_id)} · ${escape(displayDate(r.created_at))}</small>
            ${r.reject_reason ? `<p style="color:#ff9fae;margin-top:6px">Motivo: ${escape(r.reject_reason)}</p>` : ''}
            ${(r.status === 'pending' || r.status === 'approved') ? `
              <div style="margin-top:10px;display:grid;gap:8px">
                <input type="text" data-reason-for="${escape(r.id)}" placeholder="Motivo (solo si rechazas)" maxlength="300">
                <div class="tools" style="margin:0">
                  ${r.status === 'pending' ? `<button type="button" data-wd-action="approved" data-wd-id="${escape(r.id)}">Aprobar</button>` : ''}
                  <button type="button" data-wd-action="completed" data-wd-id="${escape(r.id)}">Completado</button>
                  <button type="button" data-wd-action="rejected" data-wd-id="${escape(r.id)}">Rechazar y devolver</button>
                </div>
              </div>
            ` : ''}
          </article>
        `).join('')
      : '<p>No hay solicitudes de retiro.</p>';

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
        const cardBtns = [...(btn.closest('article')?.querySelectorAll('[data-wd-action]') || [btn])];
        cardBtns.forEach(b => { b.disabled = true; });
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
          cardBtns.forEach(b => { if (b.isConnected) b.disabled = false; });
        }
      };
    });
  } catch (e) {
    if (root.isConnected) root.textContent = e.message || 'No se pudieron cargar los retiros.';
  }
}


// ============================================================================
// BLOQUE 6: EVENTOS GLOBALES DE UI E INICIALIZACIÓN
// ============================================================================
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
  const btn = $('refresh');
  if (btn.disabled) return;
  btn.disabled = true;
  try {
    await loadSports(true);
    render();
  } finally {
    if (btn.isConnected) btn.disabled = false;
  }
};

window.addEventListener('hashchange', visit);
await loadSports(true);
subscribeAdminRealtime();
visit();