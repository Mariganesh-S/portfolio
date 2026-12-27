// Field syntax: name:type   (* = required)
const F = s => s.split(' ').map(f => { const [n, t = 'text'] = f.split(':'); return { n: n.replace('*', ''), t, req: n.includes('*') }; });
const SECTIONS = {
  photo:    { label: 'Profile Photo', table: 'profile', one: true, f: F('photo_url:image photo_brightness:range photo_contrast:range photo_saturation:range') },
  about:    { label: 'About Me', table: 'profile', one: true, f: F('name* title intro:area about:area education_summary:area objective:area interests:area goals:area') },
  contact:  { label: 'Contact Information', table: 'profile', one: true, f: F('phone:tel email:email location linkedin:url github:url') },
  resume:   { label: 'Resume', table: 'profile', one: true, f: F('resume_url:pdf') },
  settings: { label: 'SEO Settings', table: 'site_settings', one: true, f: F('site_title meta_description:area') },
  projects: { label: 'Projects', table: 'projects', f: F('title* description:area images:images technologies github_url:url live_url:url category completed_on:date published:checkbox') },
  skills:   { label: 'Skills', table: 'skills', f: F('name* category* published:checkbox') },
  internships: { label: 'Internships', table: 'internships', f: F('company* role* duration start_date:date end_date:date description:area certificate_url:file website:url published:checkbox') },
  education: { label: 'Education', table: 'education', f: F('degree* college* year:number details:area published:checkbox') },
  certifications: { label: 'Certifications', table: 'certifications', f: F('name* issuer issued_on:date file_url:file credential_url:url published:checkbox') },
  messages: { label: 'Contact Messages', table: 'contact_messages', readonly: true }
};
const ACCEPT = { image: 'image/jpeg,image/png,image/webp', pdf: 'application/pdf', file: 'image/jpeg,image/png,image/webp,application/pdf' };
const nice = n => n.replace(/_url$/, '').replace(/_/g, ' ').replace(/^./, c => c.toUpperCase());
const say = t => $('#status').textContent = t;
const must = ({ data, error }) => { if (error) throw error; return data; };
const run = fn => async (...a) => { try { await fn(...a); } catch (e) { say('Error: ' + e.message); } };

const show = run(async key => {
  say('Loading…');
  if (!key) {
    const names = ['projects', 'internships', 'certifications', 'skills'];
    const counts = await Promise.all(names.map(async t => {
      const r = await sb.from(t).select('*', { count: 'exact', head: true }); must(r); return r.count;
    }));
    $('#view').innerHTML = '<h2>Overview</h2><div class="grid">' + names.map((n, i) => `<div class="item"><h2>${counts[i]}</h2>Total ${n}</div>`).join('') + '</div>';
    return say('');
  }
  const s = SECTIONS[key];
  let q = sb.from(s.table).select('*');
  if (!s.one) q = q.order('created_at', { ascending: false });
  const rows = must(await q);
  $('#view').innerHTML = `<h2>${s.label}</h2>` + (s.one || s.readonly ? '' : '<button class="btn solid" data-add>Add</button>') +
    (rows.length ? rows.map(r => `<div class="list"><div>${s.readonly
      ? `<b>${esc(r.name)}</b> <a href="mailto:${esc(r.email)}">${esc(r.email)}</a><p>${esc(r.message)}</p><small>${new Date(r.created_at).toLocaleString()}</small>`
      : `<b>${esc(s.one ? s.label : r.title || r.name || r.company || r.degree)}</b>${r.published === false ? ' (hidden)' : ''}${key === 'photo' && r.photo_url ? `<img class="thumb" src="${esc(r.photo_url)}" alt="Current photo">` : ''}`}</div>
      <div>${s.readonly ? '' : `<button class="btn" data-edit="${r.id}">Edit</button>`} ${s.one ? '' : `<button class="btn" data-del="${r.id}">Delete</button>`}</div></div>`).join('')
      : '<p>Nothing here yet.</p>');
  $('#view').onclick = run(async e => {
    const { add, edit: id, del } = e.target.dataset;
    if (add !== undefined) openForm(key, {});
    if (id) openForm(key, rows.find(r => r.id == id));
    if (del && confirm('Delete this permanently?')) {
      const row = rows.find(r => r.id == del);
      must(await sb.from(s.table).delete().eq('id', del).select().single());
      await removeFiles(s.f?.filter(f => ACCEPT[f.t] || f.t === 'images').flatMap(f => row[f.n] || []) || []);
      await show(key); say('Deleted.');
    }
  });
  say('');
});

function openForm(key, row) {
  const s = SECTIONS[key];
  $('#edit').innerHTML = `<h3>${s.label}</h3>` + s.f.map(({ n, t, req }) => {
    const v = esc(row[n] ?? (n === 'category' && key === 'skills' ? 'Technical Skills' : '')), r = req ? 'required' : '';
    if (t === 'range') return `<label>${nice(n.replace('photo_', ''))} <output>${esc(row[n] ?? 100)}</output>%<input type="range" name="${n}" min="${n === 'photo_saturation' ? 0 : 50}" max="150" value="${esc(row[n] ?? 100)}"></label>`;
    if (t === 'images') return `<p>Project photos (up to 8)</p><div class="row">${(row[n] || []).map((u, i) =>
      `<label><img class="thumb" src="${esc(u)}" alt="Photo ${i + 1}"><br><input type="checkbox" name="drop" value="${i}">Remove</label>`).join('')}</div>
      <label>Add photos (select several at once)<input type="file" name="file_${n}" accept="${ACCEPT.image}" multiple></label>`;
    if (t === 'area') return `<label>${nice(n)}<textarea name="${n}" rows="3" ${r}>${v}</textarea></label>`;
    if (t === 'checkbox') return `<label><input type="checkbox" name="${n}" ${row[n] !== false ? 'checked' : ''}>Published</label>`;
    if (ACCEPT[t]) return `<label>${nice(n)} link<input type="url" name="${n}" value="${v}"></label>
      <label>Or upload a new file (max 5 MB)<input type="file" name="file_${n}" accept="${ACCEPT[t]}"></label>
      <label><input type="checkbox" name="remove_${n}">Remove current file</label>`;
    const limits = n === 'level' ? 'min="0" max="100"' : n === 'year' ? 'min="1950" max="2100"' : '';
    return `<label>${nice(n)}<input type="${t}" name="${n}" value="${v}" ${limits} ${r}></label>`;
  }).join('') + '<p id="formStatus" role="status"></p><button class="btn solid">Save</button> <button type="button" class="btn" id="cancel">Cancel</button>';
  $('#cancel').onclick = () => $('#dlg').close();
  $('#edit').onsubmit = e => save(e, key, row);
  $('#edit').oninput = null;
  if (key === 'photo') photoPreview(row);
  $('#dlg').showModal();
}

// Shrink large images to WebP before upload
async function shrink(file) {
  if (!file.type.startsWith('image/')) return file;
  const bmp = await createImageBitmap(file), k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const c = Object.assign(document.createElement('canvas'), { width: bmp.width * k, height: bmp.height * k });
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise(res => c.toBlob(res, 'image/webp', .85));
}
async function upload(file) {
  const blob = await shrink(file);
  if (blob.size > 5242880) throw new Error('File is larger than 5 MB.');
  const name = blob.type === 'application/pdf'
  ? '/' + file.name.replace(/[^\w.-]+/g, '_')
  : '.' + blob.type.split('/')[1];

const path = crypto.randomUUID() + name;
  must(await sb.storage.from('media').upload(path, blob, { contentType: blob.type, cacheControl: '31536000' }));
  return sb.storage.from('media').getPublicUrl(path).data.publicUrl;
}
async function removeFiles(urls) {
  const paths = urls.map(u => u?.split('/object/public/media/')[1]).filter(Boolean);
  if (paths.length) must(await sb.storage.from('media').remove(paths));
}

async function save(e, key, row) {
  e.preventDefault();
  const s = SECTIONS[key], form = e.target.elements, button = e.target.querySelector('.solid');
  const data = {}, old = [], fresh = [];
  button.disabled = true; $('#formStatus').textContent = 'Saving…';
  try {
    for (const { n, t, req } of s.f) {
      if (t === 'checkbox') { data[n] = form[n].checked; continue; }
      if (t === 'images') {
        const dropped = [...e.target.querySelectorAll('[name=drop]:checked')].map(c => Number(c.value));
        const have = row[n] || [], keep = have.filter((_, i) => !dropped.includes(i)), files = [...form['file_' + n].files];
        if (keep.length + files.length > 8) throw new Error('A project can have up to 8 photos.');
        for (const file of files) { const u = await upload(file); fresh.push(u); keep.push(u); }
        old.push(...have.filter((_, i) => dropped.includes(i)));
        data[n] = keep; continue;
      }
      let v = form[n].value.trim();
      if (req && !v) throw new Error(nice(n) + ' is required.');
      if (t === 'url' && v && !/^https?:\/\//i.test(v)) throw new Error(nice(n) + ' must start with https://');
      if (ACCEPT[t]) {
        const file = form['file_' + n].files[0];
        if (file) { v = await upload(file); fresh.push(v); }
        else if (form['remove_' + n].checked) v = '';
        if (row[n] && row[n] !== v) old.push(row[n]);
      }
      data[n] = v === '' ? null : t === 'number' || t === 'range' ? Number(v) : v;
    }
    const table = sb.from(s.table);
    must(await (row.id ? table.update(data).eq('id', row.id) : table.insert(data)).select().single());
  } catch (err) {
    await removeFiles(fresh).catch(console.error);
    $('#formStatus').textContent = err.message; button.disabled = false; return;
  }
  $('#dlg').close();
  await removeFiles(old).catch(console.error);
  await show(key); say('Saved.');
}

run(async () => {
  const { data: { user } } = await sb.auth.getUser();
  const ok = user && must(await sb.rpc('is_admin'));
  if (!ok) { await sb.auth.signOut(); return location.replace('admin-login.html'); }
  $('#app').hidden = false;
  $('#menu').innerHTML = '<button data-k="">Overview</button>' + Object.entries(SECTIONS).map(([k, s]) => `<button data-k="${k}">${s.label}</button>`).join('') +
    '<button id="out">Sign out</button><a class="corner" href="index.html">Website</a>';
  $('#menu').onclick = async e => {
    if (e.target.id === 'out') { await sb.auth.signOut(); location.replace('admin-login.html'); }
    else if (e.target.dataset.k !== undefined) show(e.target.dataset.k);
  };
  show('');
})();

// Live preview for the photo colour sliders
function photoPreview(row) {
  const form = $('#edit');
  form.querySelector('h3').insertAdjacentHTML('afterend', '<img class="thumb" id="pv" alt="Photo preview"><br><button type="button" class="btn" id="orig">Original colours</button><br>');
  if (row.photo_url) $('#pv').src = row.photo_url;
  const paint = () => {
    const v = n => form.elements['photo_' + n].value;
    $('#pv').style.filter = `brightness(${v('brightness')}%) contrast(${v('contrast')}%) saturate(${v('saturation')}%)`;
    form.querySelectorAll('input[type=range]').forEach(i => i.closest('label').querySelector('output').textContent = i.value);
  };
  form.oninput = e => {
    if (e.target.type === 'file' && e.target.files[0]) {
      const r = new FileReader(); r.onload = () => $('#pv').src = r.result; r.readAsDataURL(e.target.files[0]);
    }
    paint();
  };
  $('#orig').onclick = () => { form.querySelectorAll('input[type=range]').forEach(i => i.value = 100); paint(); };
  paint();
}
