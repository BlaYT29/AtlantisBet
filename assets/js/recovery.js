import {client} from './supabase-client.js?v=170';
const $=id=>document.getElementById(id);
const form=$('resetForm'), status=$('status'), back=$('back'), heading=$('heading');
const params=new URLSearchParams(location.search);
const code=params.get('code');
let recoveryUser=null;
function message(text,error=false){status.textContent=text;status.toggleAttribute('data-error',error);}
function clearURL(){history.replaceState(null,'',location.pathname);}
function invalid(){form.hidden=true;back.hidden=false;heading.textContent='Enlace no disponible';message('Este enlace caducó, ya se utilizó o no corresponde a este navegador. Solicita uno nuevo y ábrelo en el mismo navegador y perfil donde lo solicitaste.',true);}
async function initialize(){
 if(!code||params.has('error')||params.has('error_code')){clearURL();invalid();return;}
 try{
  const {data,error}=await client.auth.exchangeCodeForSession(code);
  clearURL();
  if(error||!data?.session?.user){invalid();return;}
  recoveryUser=data.session.user.id;
  form.hidden=false;message('El enlace es válido. Escribe tu nueva contraseña para continuar.');$('password').focus();
 }catch{clearURL();invalid();}
}
form.addEventListener('submit',async e=>{
 e.preventDefault();if(!recoveryUser)return;
 const pass=$('password').value;
 if(pass.length<10||pass!==$('confirm').value){message('Usa al menos 10 caracteres y comprueba que las contraseñas coincidan.',true);return;}
 const btn=form.querySelector('[type=submit]');btn.disabled=true;
 try{
  const {data:sessionData,error:sessionError}=await client.auth.getUser();
  if(sessionError||sessionData?.user?.id!==recoveryUser){invalid();return;}
  const {error}=await client.auth.updateUser({password:pass});if(error)throw error;
  form.reset();form.hidden=true;recoveryUser=null;heading.textContent='Contraseña actualizada';
  const {error:logoutError}=await client.auth.signOut({scope:'global'});
  message(logoutError?'Tu contraseña se actualizó, pero no pudimos cerrar todas las sesiones. Cierra sesión manualmente.':'Tu contraseña se actualizó correctamente. Ya puedes iniciar sesión con tu nueva contraseña.');back.hidden=false;
 }catch(err){message(err.message||'No pudimos actualizar la contraseña. Vuelve a intentarlo.',true);}finally{btn.disabled=false;}
});
document.querySelectorAll('[data-eye]').forEach(b=>b.onclick=()=>{const input=$(b.dataset.eye),show=input.type==='password';input.type=show?'text':'password';b.setAttribute('aria-pressed',String(show));b.setAttribute('aria-label',show?'Ocultar contraseña':'Mostrar contraseña');});
initialize();
