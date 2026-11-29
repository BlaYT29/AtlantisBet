import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/+esm';
export const client = createClient('https://urjzemriqsvtrvrlzwnb.supabase.co', 'sb_publishable_o6cjz0O1X4seK4VDD0sBpw_gyAS2Oe5', {auth:{flowType:'pkce',persistSession:true,autoRefreshToken:true,detectSessionInUrl:!location.pathname.endsWith('/recuperar.html')}});
