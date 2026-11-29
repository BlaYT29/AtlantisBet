// Modelo exclusivo de una maqueta local. No usa cuentas, tickets, bancos ni proveedores.
export const initial=()=>({orders:[],requests:[]});
export function totals(s){const credits=s.orders.filter(x=>x.status==='accredited').reduce((a,x)=>a+x.amount,0);const reserved=s.requests.filter(x=>x.status==='pending'||x.status==='approved').reduce((a,x)=>a+x.amount,0);const withdrawn=s.requests.filter(x=>x.status==='completed').reduce((a,x)=>a+x.amount,0);return {credits,reserved,withdrawn,available:credits-reserved-withdrawn};}
function amountOK(n){if(!Number.isSafeInteger(n)||n<1000||n>50000)throw Error('Ingresa un importe entero entre $1.000 y $50.000.');}
function unique(s,id){if([...s.orders,...s.requests].some(x=>x.id===id))throw Error('Identificador de ejemplo duplicado.');}
export function transition(state,event){const s=structuredClone(state);const {type,id,amount,status}=event;const at=event.at||new Date().toISOString();
 if(type==='create'){amountOK(amount);unique(s,id);s.orders.unshift({id,amount,status:'created',at,updated:at});}
 else if(type==='payment'){const row=s.orders.find(x=>x.id===id);if(!row||!['accredited','pending','rejected'].includes(status))throw Error('Operación de ejemplo inválida.');if(row.status===status)return s;if(!['created','pending'].includes(row.status))throw Error('La orden ya tiene un resultado definitivo.');row.status=status;row.updated=at;}
 else if(type==='request'){amountOK(amount);unique(s,id);if(amount>totals(s).available)throw Error('Saldo de ejemplo insuficiente.');s.requests.unshift({id,amount,status:'pending',at,updated:at});}
 else if(type==='review'){const row=s.requests.find(x=>x.id===id);if(!row)throw Error('Solicitud no encontrada.');if(row.status===status)return s;const allowed={pending:['approved','rejected'],approved:['completed','rejected']};if(!allowed[row.status]?.includes(status))throw Error('Cambio de estado no permitido.');row.status=status;row.updated=at;if(status==='rejected')row.reason=String(event.reason||'Rechazo de prueba').trim().slice(0,300);}
 else throw Error('Acción desconocida.');return s;
}
