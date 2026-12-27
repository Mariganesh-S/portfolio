// Project categories, More details and photo zoom. Load after public.js or admin.js.
(() => {
  const fetchNames = async () => {
    const { data, error } = await sb.from('categories').select('name').order('name');
    if (error) { console.error('Run supabase/categories.sql:', error.message); return []; }
    return data.map(c => c.name);
  };

  if (typeof SECTIONS !== 'undefined') {            // admin page
    const fields = SECTIONS.projects.f;
    fields.splice(fields.findIndex(f => f.n === 'completed_on'), 0, { n: 'start_on', t: 'date', req: false });
    SECTIONS.resume.f.push({ n: 'resume_fullstack_url', t: 'pdf', req: false },
      { n: 'show_resume_da', t: 'checkbox', req: false }, { n: 'show_resume_fs', t: 'checkbox', req: false });
    SECTIONS.categories = { label: 'Project Categories', table: 'categories', f: F('name*') };
    const menu = document.querySelector('#menu [data-k="projects"]');
    if (menu) menu.insertAdjacentHTML('afterend', '<button data-k="categories">Project Categories</button>');
    const original = openForm;
    openForm = (key, row) => {
      original(key, row);
      for (const [name, text] of [['show_resume_da', 'Show Data Analyst resume button'], ['show_resume_fs', 'Show Full Stack resume button']]) {
        const box = document.querySelector(`#edit [name=${name}]`);
        if (box) box.nextSibling.textContent = text;
      }
      const input = key === 'projects' && document.querySelector('#edit [name=category]');
      if (!input) return;
      const select = document.createElement('select');
      select.name = 'category';
      const current = row.category || 'None';
      for (const c of new Set(['None', current])) select.add(new Option(c, c));
      select.value = current;
      input.replaceWith(select);
      fetchNames().then(names => names.filter(n => n !== current).forEach(n => select.add(new Option(n, n))));
    };
  }

  document.head.insertAdjacentHTML('beforeend', `<style>
    .clamp{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
    .more{background:none;border:0;color:inherit;font:inherit;text-decoration:underline;cursor:pointer;margin:.3rem 0}
    .dark .btn.solid{background:#fff;color:#000;border-color:#fff}
    .shot img{cursor:zoom-in}
    dialog.zoom{width:fit-content;max-width:96vw;max-height:96vh;padding:0;border:0;background:transparent;text-align:center}
    dialog.zoom::backdrop{background:#0009;backdrop-filter:blur(6px)}
    .zoom .view{overflow:auto;max-width:94vw;max-height:82vh;margin-bottom:10px;background:transparent}
    .zoom .view img{display:block;width:min(1100px,94vw);height:auto;max-height:82vh;object-fit:contain;margin:auto;cursor:zoom-in}
    .zoom .view img.big{width:220vw;max-width:none;max-height:none;cursor:zoom-out}
    .zoom .btn{background:#fff;color:#000;border-color:#000}.zoom .btn:hover{background:#000;color:#fff;border-color:#fff}
    #resume{display:none!important}</style>`);

  const body = document.querySelector('#projects-body');
  let names = [], dates = [];
  const decorate = () => {
    const cards = [...body.querySelectorAll('.item:not([data-cat])')];
    if (!cards.length) return;
    for (const card of cards) {
      const meta = card.querySelector('h3 + p'), desc = card.querySelector('h3 + p + p');
      card.dataset.cat = [...names].sort((a, b) => b.length - a.length).find(c => meta.textContent === c || meta.textContent.startsWith(c + ',')) || '';
      const title = card.querySelector('h3').textContent;
      const p = dates.find(d => d.title === title) || {};
      meta.textContent = [card.dataset.cat,
        p.start_on && 'Started ' + month(p.start_on),
        p.completed_on && 'Completed ' + month(p.completed_on)].filter(Boolean).join(' · ');
      if (desc && desc.textContent.length > 140) {
        desc.classList.add('clamp');
        desc.insertAdjacentHTML('afterend', '<button type="button" class="more">More details</button>');
      }
    }
    document.querySelectorAll('[data-filter],[data-group]').forEach(b => b.parentElement?.remove());
    const used = names.filter(c => [...body.querySelectorAll('.item')].some(card => card.dataset.cat === c));
    if (!used.length) return;
    const bar = document.createElement('div');
    bar.className = 'row';
    bar.style.margin = '0 0 1.5rem';
    for (const c of ['', ...used]) {
      const b = Object.assign(document.createElement('button'), { type: 'button', className: c ? 'btn' : 'btn solid', textContent: c || 'All' });
      b.dataset.group = c;
      bar.append(b);
    }
    body.before(bar);
  };
  if (body) Promise.all([fetchNames(), sb.from('projects').select('title,start_on,completed_on')]).then(([list, res]) => {
    if (res.error) console.error('Run supabase/update3.sql:', res.error.message);
    names = list; dates = res.data || []; new MutationObserver(decorate).observe(body, { childList: true }); decorate(); });

  const showResumes = async () => {
    const { data } = await sb.from('profile').select('*');
    const p = data?.[0] || {};
    const list = [['Data Analyst resume', p.resume_url, p.show_resume_da], ['Full Stack resume', p.resume_fullstack_url, p.show_resume_fs]];
    document.querySelectorAll('.rsm').forEach(a => a.remove());
    const shown = list.filter(r => r[2] !== false && safe(r[1]));
    document.querySelector('#resume').insertAdjacentHTML('afterend',
      shown.map(([label, url]) => link(url, shown.length === 1 ? 'View resume' : label, 'btn rsm')).join(''));
  };
  if (body) { showResumes(); new MutationObserver(showResumes).observe(body, { childList: true }); }

  // Capture phase, so older click handlers do not run twice
  document.addEventListener('click', e => {
    const tab = e.target.closest('[data-group]'), more = e.target.closest('.more'), pic = e.target.closest('.shot img');
    if (!tab && !more && !pic) return;
    e.stopPropagation();
    if (tab) {
      const want = tab.dataset.group;
      body.querySelectorAll('.item').forEach(c => c.hidden = !!want && c.dataset.cat !== want);
      tab.parentElement.querySelectorAll('button').forEach(b => b.classList.toggle('solid', b === tab));
    } else if (more) {
      const open = !more.previousElementSibling.classList.toggle('clamp');
      more.textContent = open ? 'Show less' : 'More details';
    } else {
      const d = document.createElement('dialog');
      d.className = 'zoom';
      d.innerHTML = '<div class="view"><img alt="Project photo"></div><button class="btn">Close</button>';
      const photo = d.querySelector('img');
      photo.src = pic.src;
      photo.onclick = () => photo.classList.toggle('big');
      d.onclick = ev => { if (ev.target === d || ev.target.tagName === 'BUTTON') d.close(); };
      d.onclose = () => d.remove();
      document.body.append(d);
      d.showModal();
    }
  }, true);
})();

// Contact details managed from the admin page
(() => {
  if (typeof SECTIONS !== 'undefined') {
    delete SECTIONS.contact;
    SECTIONS.contacts = { label: 'Contact Details', table: 'contacts', f: F('name* value* published:checkbox') };
    document.querySelector('#menu [data-k="contact"]')?.remove();
    document.querySelector('#menu [data-k="projects"]')?.insertAdjacentHTML('beforebegin', '<button data-k="contacts">Contact Details</button>');
    const original = openForm;
    openForm = (key, row) => {
      original(key, row);
      if (key !== 'contacts') return;
      const form = document.querySelector('#edit');
      form.querySelector('[name=name]').placeholder = 'Gmail, Mobile, WhatsApp…';
      form.querySelector('[name=value]').placeholder = 'Email, number, place or https:// link';
      form.querySelector('[name=published]').nextSibling.textContent = 'Show on website';
    };
  }
  const box = document.querySelector('#details');
  if (!box) return;
  const phone = /Android|iPhone|iPad/i.test(navigator.userAgent);
  const hrefFor = v => /^https?:\/\//i.test(v) ? v
    : /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v) ? (phone ? 'mailto:' + v : 'https://mail.google.com/mail/?view=cm&to=' + encodeURIComponent(v))
    : /^\+?[\d\s-]{7,}$/.test(v) ? 'tel:' + v.replace(/[^+\d]/g, '') : '';
  const tag = (c, cls, inner) => {
    const h = hrefFor(c.value);
    return h ? `<a class="${cls}" href="${esc(h)}"${h.startsWith('http') ? ' target="_blank" rel="noopener"' : ''}>${inner}</a>`
      : `<div class="${cls}">${inner}</div>`;
  };
  const render = async () => {
    const { data, error } = await sb.from('contacts').select('*').order('created_at');
    if (error) return console.error('Run supabase/contacts.sql:', error.message);
    const list = data.filter(c => c.published !== false);
    box.innerHTML = list.map(c => tag(c, 'detail cx', `<b>${esc(c.name)}</b>${esc(c.value.replace(/^https?:\/\/(www\.)?/i, ''))}`)).join('');
    document.querySelectorAll('.socials').forEach(e => e.innerHTML = list.filter(c => /@|^https?:/i.test(c.value))
      .map(c => tag(c, 'btn', esc(c.value.includes('@') ? c.value : c.name))).join(''));
  };
  new MutationObserver(() => { if (box.innerHTML && !box.querySelector('.cx')) render(); }).observe(box, { childList: true });
  render();
})();
