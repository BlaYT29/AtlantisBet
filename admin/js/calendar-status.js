import {client} from '../../assets/js/supabase-client.js?v=180';

const tz = 'America/Santiago';

export function chileDate(value = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(value);
}

export function weekDates(today) {
  return Array.from({length: 7}, (_, i) =>
    new Date(Date.parse(today + 'T00:00:00Z') + i * 86400000).toISOString().slice(0, 10)
  );
}

export function calendarRows(dates, fixtures) {
  const counts = new Map();
  for (const f of fixtures) {
    const d = chileDate(new Date(f.fixture_date));
    counts.set(d, (counts.get(d) || 0) + 1);
  }
  return dates.map(date => {
    const count = counts.get(date) || 0;
    return {
      date,
      count,
      state: count > 0 ? 'Cargado en Supabase' : 'Sin partidos cargados',
    };
  });
}

export async function showCalendar(root) {
  if (!root) return;
  root.textContent = 'Leyendo partidos guardados…';
  try {
    const dates = weekDates(chileDate());
    const min = new Date(Date.parse(dates[0] + 'T00:00:00Z') - 86400000).toISOString();
    const max = new Date(Date.parse(dates[6] + 'T00:00:00Z') + 2 * 86400000).toISOString();

    const {data: fixtures, error} = await client
      .from('atl_sports_feed')
      .select('fixture_id,fixture_date')
      .gte('fixture_date', min)
      .lt('fixture_date', max)
      .order('fixture_date')
      .limit(1000);

    if (error) throw Error('No fue posible leer el calendario guardado.');

    const rows = calendarRows(dates, fixtures || []);
    root.replaceChildren();

    for (const row of rows) {
      const card = document.createElement('div');
      card.className='calendar40-day';

      const title = document.createElement('strong');
      title.textContent = new Date(row.date + 'T12:00:00Z').toLocaleDateString('es-CL', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        timeZone: tz,
      });

      const count = document.createElement('b');
      count.textContent = row.count + ' partidos';

      const status = document.createElement('small');
      status.textContent = row.state;
      status.dataset.state = row.count > 0 ? 'ok' : 'none';

      card.append(title, count, status);
      root.append(card);
    }

    if ((fixtures || []).length === 1000) {
      const warning = document.createElement('p');
      warning.textContent = 'Vista limitada a 1.000 registros.';
      root.append(warning);
    }
  } catch (e) {
    root.textContent = e.message;
  }
}