export function syncPlan(now = Date.now()) {
  const day = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Santiago',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(now));
  const days = [day, new Date(Date.parse(day + 'T00:00:00Z') + 86400000).toISOString().slice(0, 10)];
  return [
    ...days.map(date => ({ action: 'date', date })),
    ...days.flatMap(date => [1, 2, 3].map(page => ({ action: 'odds-sample', date, page }))),
  ];
}

export async function runSync({ refresh, coverage, onStep = () => {} }) {
  const report = { api: [], sportscore: null, odds: null };

  onStep('SportScore · lectura del catálogo');
  try {
    report.sportscore = await refresh();
  } catch {
    report.sportscore = { error: 'No disponible' };
  }

  onStep('The Odds API · diagnóstico de cobertura');
  try {
    report.odds = await coverage();
  } catch (e) {
    report.odds = { error: e.message };
  }

  return report;
}