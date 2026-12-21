// Supabase Edge Function bernama: kirim-alert
import { createClient } from 'jsr:@supabase/supabase-js@2';
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};
const balas = (isi: unknown, status = 200) =>
  new Response(JSON.stringify(isi), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
  });
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return balas({ error: 'Belum login' }, 401);

  // Email hanya dikirim ke alamat milik pengguna yang sedang login
  const { data: p } = await sb.from('profiles').select('email_kontak').eq('id', user.id).maybeSingle();
  if (!p?.email_kontak) return balas({ error: 'Email kontak belum diisi' }, 400);

  const { daftar } = await req.json();
  if (!Array.isArray(daftar) || !daftar.length) return balas({ error: 'Daftar kosong' }, 400);

  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${Deno.env.get('RESEND_API_KEY')}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: 'PANTAUIN <onboarding@resend.dev>',
      to: p.email_kontak,
      subject: 'PANTAUIN: peringatan risiko akademik',
      text: daftar.slice(0, 20).map((x) => '- ' + String(x).slice(0, 300)).join('\n'),
    }),
  });
  return r.ok ? balas({ ok: true }) : balas({ error: await r.text() }, 502);
});
