const gate = document.getElementById('adminGate');
const msg = document.getElementById('gateStatus');
const retry = document.getElementById('gateRetry');
const sidebar = document.getElementById('sidebar');
const shell = document.querySelector('.shell');
let client, loaded = false, busy = false, authorized = false;
let generation = 0, lastCheck = 0, activeUser = null;

function locked(message) {
  authorized = false;
  activeUser = null;
  document.body.classList.add('locked');
  gate.hidden = false;
  sidebar.hidden = true;
  shell.hidden = true;
  msg.textContent = message;
}
async function check() {
  if (busy) return;
  busy = true;
  const started = generation;
  retry.disabled = true;
  if (!authorized) locked('Comprobando sesión y permisos…');
  try {
    if (!client) {
      ({client} = await import('../../assets/js/supabase-client.js?v=180'));
      client.auth.onAuthStateChange((event, session) => {
        if (event === 'SIGNED_OUT' || (authorized && session?.user?.id && session.user.id !== activeUser)) {
          generation++;
          locked('Sesión cerrada o modificada. Comprueba nuevamente el acceso.');
        }
      });
    }
    const {data, error} = await client.auth.getUser();
    if (started !== generation) return;
    if (error || !data?.user) {
      locked('No se pudo validar la sesión. Inicia sesión o comprueba nuevamente.');
      return;
    }
    if (data.user.app_metadata?.atlantis_admin !== true) {
      locked('Acceso denegado. Esta cuenta no tiene permiso administrativo.');
      return;
    }
    const {data: allowed, error: permissionError} = await client.rpc('atlantis_admin_read_enabled');
    if (started !== generation) return;
    if (permissionError || allowed !== true) {
      locked('No se pudo validar el permiso administrativo en la base de datos.');
      return;
    }
    if (!loaded) { await import('./admin.js?v=770'); loaded = true; }
    if (started !== generation) return;
    activeUser = data.user.id;
    authorized = true;
    lastCheck = Date.now();
    sidebar.hidden = false;
    shell.hidden = false;
    gate.hidden = true;
    document.body.classList.remove('locked');
  } catch {
    if (started === generation) locked('No fue posible comprobar los permisos. Intenta nuevamente.');
  } finally { busy = false; retry.disabled = false; }
}
retry.onclick = check;
window.addEventListener('focus', () => {
  if (!authorized || Date.now() - lastCheck >= 60000) void check();
});
check();
