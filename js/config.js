// Project URL and publishable (anon) key only. Never put the secret/service_role key here.
const sb = supabase.createClient('https://ahhrjhcfddostvlemkxi.supabase.co', 'sb_publishable_va9Aj80tbviZgyZyKP2Z7w_tMsrvZAj');
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const safe = u => /^https?:\/\//i.test(u || '') ? esc(u) : '';
const link = (u, t, c = '') => safe(u) ? `<a class="${c}" href="${safe(u)}" target="_blank" rel="noopener">${t}</a>` : '';
