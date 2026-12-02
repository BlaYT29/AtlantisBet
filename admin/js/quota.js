import {client} from '../../assets/js/supabase-client.js?v=180';

const tz = 'America/Santiago';
const timers = new WeakMap();
const running = new WeakSet();
const fmt = v => new Date(v).toLocaleString('es-CL', {timeZone: tz});

export async function showQuota(root) {
  if (!root || running.has(root)) return;
  running.add(root);

  if (!timers.has(root)) {
    const t = setInterval(() => {
      if (!root.isConnected) {
        clearInterval(t);
        timers.delete(root);
        return;
      }
      if (!document.hidden && root.getClientRects().length) void showQuota(root);
    }, 30000);
    timers.set(root, t);
  }

  if (!root.childNodes.length) root.textContent = 'Consultando estado local…';

  try {
    const nowIso = new Date().toISOString();
    const [totalFeed, upcomingFeed, oddsCount] = await Promise.all([
      client.from('atl_sports_feed').select('fixture_id', {count: 'exact', head: true}),
      client.from('atl_sports_feed').select('fixture_id', {count: 'exact', head: true}).gt('fixture_date', nowIso),
      client.from('atl_sports_odds').select('fixture_id', {count: 'exact', head: true}),
    ]);

    if (totalFeed.error || upcomingFeed.error || oddsCount.error) {
      throw Error('No se pudo consultar el estado de datos en Supabase.');
    }
    if (!root.isConnected) return;

    const values = [
      ['Modo de datos', 'Propio / Supabase'],
      ['API-Football', 'Desactivada'],
      ['Encuentros en feed', String(totalFeed.count ?? 0)],
      ['Encuentros próximos', String(upcomingFeed.count ?? 0)],
      ['Cuotas 1X2 guardadas', String(oddsCount.count ?? 0)],
      ['Última lectura', fmt(Date.now())],
    ];

    const grid = document.createElement('div');
    grid.className = 'quota-grid';
    for (const [label, value] of values) {
      const item = document.createElement('div');
      const a = document.createElement('small');
      const b = document.createElement('strong');
      a.textContent = label;
      b.textContent = value;
      item.append(a, b);
      grid.append(item);
    }

    const note = document.createElement('p');
    note.textContent = `Hora Chile: ${fmt(Date.now())} · Lectura automática cada 30 s desde Supabase sin consultar API-Football.`;
    root.replaceChildren(grid, note);
  } catch (e) {
    if (root.isConnected) root.textContent = e.message;
  } finally {
    running.delete(root);
  }
}