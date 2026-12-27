const gallery = (list, alt) => {
  const u = (list || []).filter(x => safe(x));
  if (!u.length) return '';
  return `<div class="shot">${img(u[0], alt)}</div>` + (u.length > 1 ? `<div class="thumbs">${u.map((x, i) =>
    `<button type="button" data-src="${safe(x)}" aria-label="Show photo ${i + 1}"><img src="${safe(x)}" alt=""></button>`).join('')}</div>` : '');
};
document.addEventListener('click', e => {
  const b = e.target.closest('.thumbs button');
  if (b) b.closest('.item').querySelector('.shot img').src = b.dataset.src;
});
const month = d => d ? new Date(d + 'T00:00').toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }) : '';
const item = h => `<article class="item">${h}</article>`;
const img = (u, alt) => safe(u) ? `<img loading="lazy" src="${safe(u)}" alt="${esc(alt)}">` : '';

async function get(table, order, asc = false) {
  const { data, error } = await sb.from(table).select('*').order(order, { ascending: asc });
  if (error) throw error;
  return data;
}
function fill(id, rows, render) {
  $(`#${id}-body`).innerHTML = rows.length ? rows.map(render).join('') : '<p class="mute">Nothing added yet.</p>';
}

async function load() {
  const [[p], [s], skills, projects, jobs, edu, certs] = await Promise.all([
    get('profile', 'id'), get('site_settings', 'id'), get('skills', 'created_at', true),
    get('projects', 'completed_on'), get('internships', 'start_date'), get('education', 'year'), get('certifications', 'issued_on')]);

  if (s?.site_title) document.title = s.site_title;
  if (s?.meta_description) $('meta[name=description]').content = s.meta_description;
  for (const k of ['name', 'title', 'intro']) $('#' + k).textContent = p[k] || '';
  if (safe(p.photo_url)) { $('#photo').src = p.photo_url; $('#photo').style.filter = `brightness(${Number(p.photo_brightness ?? 100)}%) contrast(${Number(p.photo_contrast ?? 100)}%) saturate(${Number(p.photo_saturation ?? 100)}%)`; $('#photo').hidden = false; } else $('#photo').hidden = true;
  if (safe(p.resume_url)) {
    $('#resume').href = p.resume_url;
    $('#resume').target = '_blank';
    $('#resume').hidden = false;
  }
  const socials = (p.email ? `<a class="btn" href="mailto:${esc(p.email)}">${esc(p.email)}</a>` : '') +
    link(p.linkedin, 'LinkedIn', 'btn') + link(p.github, 'GitHub', 'btn');
  document.querySelectorAll('.socials').forEach(e => e.innerHTML = socials);

  const row = (label, value, href) => !value ? '' : href
    ? `<a class="detail" href="${esc(href)}"${href.startsWith('http') ? ' target="_blank" rel="noopener"' : ''}><b>${label}</b>${esc(value)}</a>`
    : `<div class="detail"><b>${label}</b>${esc(value)}</div>`;
  const web = u => /^https?:\/\//i.test(u || '') ? u : '';
  const short = u => (u || '').replace(/^https?:\/\/(www\.)?/i, '');
  $('#details').innerHTML = row('Mobile', p.phone, p.phone && 'tel:' + p.phone.replace(/[^+\d]/g, '')) +
    row('Gmail', p.email, p.email && 'mailto:' + p.email) + row('Location', p.location) +
    row('LinkedIn', short(web(p.linkedin)), web(p.linkedin)) + row('GitHub', short(web(p.github)), web(p.github));

  const about = [['Introduction', p.about], ['Education', p.education_summary], ['Career objective', p.objective],
    ['Professional interests', p.interests], ['Current goals', p.goals]].filter(a => a[1]);
  fill('about', about, ([h, t]) => item(`<h3>${h}</h3><p>${esc(t)}</p>`));

  const groups = Object.entries(skills.reduce((g, k) => ((g[k.category] ||= []).push(k), g), {}));
  fill('skills', groups, ([c, list]) => item(`<h3>${esc(c)}</h3><div class="chips">` + list.map(k => `<span>${esc(k.name)}</span>`).join('') + '</div>'));

  fill('projects', projects, x => item(`${gallery(x.images, x.title)}<h3>${esc(x.title)}</h3>
    <p class="mute">${esc([x.category, month(x.completed_on)].filter(Boolean).join(', '))}</p><p>${esc(x.description)}</p>
    <p class="mute">${esc(x.technologies)}</p><div class="row">${link(x.github_url, 'GitHub')}${link(x.live_url, 'Live demo')}</div>`));

  fill('experience', jobs, x => item(`<h3>${esc(x.role)}, ${esc(x.company)}</h3>
    <p class="mute">${esc([month(x.start_date), month(x.end_date) || 'Present'].filter(Boolean).join(' to '))} ${esc(x.duration)}</p>
    <p>${esc(x.description)}</p><div class="row">${link(x.certificate_url, 'Certificate')}${link(x.website, 'Company website')}</div>`));

  fill('education', edu, x => item(`<h3>${esc(x.degree)}</h3><p>${esc(x.college)}</p><p class="mute">${esc(x.year)}</p><p>${esc(x.details)}</p>`));

  fill('certifications', certs, x => item(`<h3>${esc(x.name)}</h3><p class="mute">${esc([x.issuer, month(x.issued_on)].filter(Boolean).join(', '))}</p>
    <div class="row">${link(x.file_url, 'View certificate')}${link(x.credential_url, 'Verify credential')}</div>`));
}
load().catch(e => { console.error(e); $('#intro').textContent = 'The portfolio could not load. Please refresh the page.'; });

$('#form').onsubmit = async e => {
  e.preventDefault();
  const form = e.target, button = form.querySelector('button');
  const row = Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, v.trim()]));
  button.disabled = true; $('#status').textContent = 'Sending…';
  const { error } = await sb.from('contact_messages').insert(row);
  $('#status').textContent = error ? 'Message not sent. Check each field and try again.' : 'Message sent. Thank you.';
    
  if (!error) fetch('https://api.web3forms.com/submit', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ access_key: 'af4f165f-2ce8-4507-8226-5c819f2e687c', subject: 'New portfolio message', ...row })
  }).catch(console.error);
  
  if (!error) form.reset();
  button.disabled = false;
};


document.addEventListener('click', e => {
  const pic = e.target.closest('.shot img');
  if (!pic) return;

  const d = document.createElement('dialog');
  d.className = 'zoom';

  d.innerHTML = '<img alt="Project photo"><button class="btn">Close</button>';

  d.querySelector('img').src = pic.src;

  d.onclick = () => d.close();
  d.onclose = () => d.remove();

  document.body.append(d);
  d.showModal();
});