/* EduSPARK Christmas Adventure: Customize (pictures + music) and About.
   Created by CedTEKHub.
   Everything a teacher uploads is stored on this device only (IndexedDB). */
(() => {
'use strict';

/* ---------- Site settings: edit these ---------- */
const SITE = {
  creator: 'CedTEKHub',
  contact: '',            // e.g. 'hello@example.com' or a web address. Leave empty to hide.
  version: '2026.12',
  // Default level names for every visitor. Teachers can still rename them on their own device.
  // Example: gradeNames: ['Kindergarten', 'Grade 1', 'Grade 2'], gradeWord: 'Grade'
  gradeNames: null,
  gradeWord: null
};
if (SITE.gradeNames || SITE.gradeWord) { window.SITE_GRADES = { names: SITE.gradeNames || [], word: SITE.gradeWord }; loadGradeNames(); grade(g); }

/* ---------- small helpers ---------- */
const $q = (sel, el = document) => el.querySelector(sel);
const esc = t => String(t).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nice = k => k.split('/').pop().replace(/^\d+-/, '').replace(/-/g, ' ');
const fmtBytes = n => n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
const NAMES = [...cards].map(c => c.querySelector('span').textContent);

/* ---------- storage ---------- */
let dbp;
function db() {
  return dbp ||= new Promise((res, rej) => {
    const r = indexedDB.open('xmas-custom', 1);
    r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('images'); d.createObjectStore('music', { keyPath: 'id' }); };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function store(name, mode = 'readonly') { return (await db()).transaction(name, mode).objectStore(name); }
const req = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
async function persist() { try { await navigator.storage?.persist?.(); } catch {} }

/* ---------- picture overrides ---------- */
const ORIG = { ...A };
const ORIG_REEL = reelData.map(g => g.map(a => a.slice()));
const ovr = new Map();   // original path -> blob URL
const rev = new Map();   // blob URL -> original path
const CSS_PATHS = {
  'assets/misc/56cdbeead8.webp': u => `main{background-image:linear-gradient(90deg,#00143b15,#00143566 35%,#00143588),url("${u}")!important}body:before,#splash:before{background-image:url("${u}")!important}`,
  'assets/misc/ee1a693a14.webp': u => `.reading{background-image:url("${u}")!important}`
};
const VARS = ['red','green','ivory','project-mode','exit-project-mode','fullscreen','exit-fullscreen','show-controls','settings','next','back'];
const cur = p => ovr.get(p) || p;
const origOf = u => rev.get(u) || u;

function applyAll() {
  for (const k in ORIG) A[k] = cur(ORIG[k]);
  ORIG_REEL.forEach((g, a) => g.forEach((row, b) => row.forEach((p, c) => { reelData[a][b][c] = cur(p); })));
  for (const im of document.images) {
    if (im.closest('#cz')) continue;
    const src = im.getAttribute('src'); if (!src) continue;
    const want = cur(origOf(src));
    if (want !== src) im.setAttribute('src', want);
  }
  for (const el of document.querySelectorAll('[style*="url("]')) {
    if (el.closest('#cz')) continue;
    const st = el.getAttribute('style');
    const nx = st.replace(/url\((["']?)([^"')]+)\1\)/g, (m, q, u) => { const w = cur(origOf(u)); return w === u ? m : 'url(' + q + w + q + ')'; });
    if (nx !== st) el.setAttribute('style', nx);
  }
  for (const k of VARS) stage.style.setProperty('--' + k, 'url("' + A[(['red','green','ivory'].includes(k) ? 'dash25/blank/' : 'controls/') + k] + '")');
  let css = '';
  for (const p in CSS_PATHS) if (ovr.has(p)) css += CSS_PATHS[p](ovr.get(p));
  let tag = $q('#cz-ovr'); if (!tag) { tag = document.createElement('style'); tag.id = 'cz-ovr'; document.head.append(tag); }
  tag.textContent = css;
}
function setOverride(p, blob) {
  const old = ovr.get(p); if (old) setTimeout(() => URL.revokeObjectURL(old), 15000);   // keep rev entry so on-screen copies can be swapped back
  if (blob) { const u = URL.createObjectURL(blob); ovr.set(p, u); rev.set(u, p); } else ovr.delete(p);
}
async function loadOverrides() {
  try {
    const st = await store('images');
    const [keys, vals] = await Promise.all([req(st.getAllKeys()), req(st.getAll())]);
    keys.forEach((p, i) => setOverride(p, vals[i]));
    if (keys.length) applyAll();
  } catch (e) { console.warn('Custom pictures unavailable', e); }
}

async function prepareImage(file) {
  if (file.type === 'image/gif' || file.size <= 2.5 * 1048576) return file;   // keep animations and small files as-is
  try {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, 2048 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    return await new Promise(r => c.toBlob(b => r(b || file), 'image/webp', .9));
  } catch { return file; }
}
async function replaceImage(p, file) {
  if (!file || !/^image\//.test(file.type)) { toast('Please choose a picture file (PNG, JPG, WebP or GIF).'); return; }
  const blob = await prepareImage(file);
  await persist();
  await req((await store('images', 'readwrite')).put(blob, p));
  setOverride(p, blob); applyAll();
  toast('Picture replaced on this device.');
}
async function resetImage(p) {
  await req((await store('images', 'readwrite')).delete(p));
  setOverride(p, null); applyAll();
}
async function resetAllImages() {
  await req((await store('images', 'readwrite')).clear());
  for (const p of [...ovr.keys()]) setOverride(p, null);
  applyAll();
}

/* ---------- picture catalogue ---------- */
const range = n => Array.from({ length: n }, (_, i) => i);
const byPrefix = pre => Object.keys(ORIG).filter(k => k.startsWith(pre + '/')).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).map(k => ({ p: ORIG[k], n: nice(k) }));
const GROUPS = [
  ['Home screen', () => [{ p: 'assets/misc/2f3d9d09f6.webp', n: 'Main logo' }, { p: 'assets/misc/56cdbeead8.webp', n: 'Home background' }, { p: ORIG['brand27/cover'], n: 'Cover picture' }]],
  ['Activity tiles & game titles', () => byPrefix('logo').map((x, i) => ({ ...x, n: NAMES[i] || x.n }))],
  ['Game backgrounds', () => range(12).map(i => ({ p: ORIG['a' + i], n: NAMES[i] }))],
  ['Grade 3 action pictures', () => range(8).map(j => ({ p: ORIG['a' + (12 + j)], n: words[2][j] }))],
  ['Preview slides', () => ORIG_REEL.flatMap((g, a) => g.flatMap((row, b) => row.map((p, c) => ({ p, n: 'Level ' + (a + 1) + ' (' + gradeText(a + 1) + ') • ' + NAMES[b] + ' • ' + (c + 1) }))))],
  ...[['discovery','Christmas Discovery'],['missing','The Missing Presents'],['spotlight','Christmas Spotlight'],['tree15','Decorate the Tree'],['sack','Santa’s Mystery Sack'],['bakery','Christmas Bakery'],['snow18','Snowball Showdown'],['memory','Christmas Memory Lane'],['delivery','Sleigh Delivery']].map(([pre, t]) => [t, () => byPrefix(pre)]),
  ['Christmas Storytime', () => [{ p: 'assets/misc/ee1a693a14.webp', n: 'Story book' }, ...byPrefix('story21')]],
  ...[['studio','Christmas Card Studio'],['finale','The Christmas Finale'],['feedback','Feedback animations'],['tiles26','Teaching gallery: activity pictures'],['brand27','Brand pictures'],['dash25','Teacher dashboard'],['controls','Buttons & icons'],['ui','Interface'],['decor','Teaching gallery: decorations'],['village','Teaching gallery: village'],['friends','Teaching gallery: friends']].map(([pre, t]) => [t, () => byPrefix(pre)])
];

/* ---------- music ---------- */
const EXT_TYPES = { mp3: 'audio/mpeg', m4a: 'audio/mp4', mp4: 'audio/mp4', aac: 'audio/aac', ogg: 'audio/ogg', oga: 'audio/ogg', opus: 'audio/ogg; codecs=opus', wav: 'audio/wav', flac: 'audio/flac', webm: 'audio/webm', weba: 'audio/webm', caf: 'audio/x-caf', aiff: 'audio/aiff', aif: 'audio/aiff' };
const ACCEPT = 'audio/*,' + Object.keys(EXT_TYPES).map(e => '.' + e).join(',');
const audio = new Audio(); audio.preload = 'auto';
let songs = [];          // {id,name,type,src,local}
let order = [], pos = 0, unlocked = false, errors = 0;
let M = { on: false, vol: .45, shuffle: true, duck: true };
try { Object.assign(M, JSON.parse(localStorage.xmasMusic || '{}')); } catch {}
const saveM = () => { try { localStorage.xmasMusic = JSON.stringify(M); } catch {} };
const typeOf = f => f.type || EXT_TYPES[(f.name.split('.').pop() || '').toLowerCase()] || '';
const canPlay = t => !t || audio.canPlayType(t) !== '';
const label = t => (Object.entries(EXT_TYPES).find(([, v]) => v === t)?.[0] || (t.split('/')[1] || 'audio')).toUpperCase();

async function loadSongs() {
  for (const s of songs) if (s.local) URL.revokeObjectURL(s.src);
  songs = [];
  try {
    const all = await req((await store('music')).getAll());
    all.sort((a, b) => a.added - b.added).forEach(m => songs.push({ id: m.id, name: m.name, type: m.type, src: URL.createObjectURL(m.blob), local: true, size: m.blob.size }));
  } catch {}
  try {
    const r = await fetch('music/playlist.json', { cache: 'no-cache' });
    if (r.ok) (await r.json()).forEach((m, i) => m && m.src && songs.push({ id: 'site-' + i, name: m.title || nice(m.src), type: EXT_TYPES[m.src.split('.').pop().toLowerCase()] || '', src: m.src, local: false }));
  } catch {}
  reorder(); refreshMusicUI();
  if (panel && tab === 'music') renderMusic();
}
function reorder() {
  order = range(songs.length); if (M.shuffle) order.sort(() => Math.random() - .5);
  pos = Math.min(pos, Math.max(0, order.length - 1));
}
function volume() { audio.volume = Math.max(0, Math.min(1, M.vol * (M.duck && !game.hidden ? .35 : 1))); }
function load(i) { const s = songs[order[i]]; if (!s) return false; if (audio.src !== new URL(s.src, location.href).href) audio.src = s.src; return true; }
async function play() {
  if (!songs.length) return;
  if (!audio.src || audio.ended) load(pos);
  volume();
  try { await audio.play(); errors = 0; } catch (e) { if (e.name !== 'NotAllowedError') next(); }
  refreshMusicUI();
}
function pause() { audio.pause(); refreshMusicUI(); }
function next() { if (!songs.length) return; pos = (pos + 1) % order.length; if (pos === 0 && M.shuffle) reorder(); load(pos); if (M.on) play(); refreshMusicUI(); }
function playSong(id) { const i = songs.findIndex(s => s.id === id); if (i < 0) return; pos = order.indexOf(i); load(pos); M.on = true; saveM(); play(); }
audio.addEventListener('ended', next);
audio.addEventListener('error', () => { if (++errors < songs.length) next(); else { errors = 0; pause(); } });
audio.addEventListener('play', refreshMusicUI); audio.addEventListener('pause', refreshMusicUI);
function setOn(v) { M.on = v; saveM(); v ? play() : pause(); }
const unlock = () => { if (unlocked) return; unlocked = true; if (M.on && audio.paused) play(); };
addEventListener('pointerdown', unlock, { capture: true }); addEventListener('keydown', unlock, { capture: true });
new MutationObserver(volume).observe(game, { attributes: true, attributeFilter: ['hidden'] });

async function addSongs(files) {
  let added = 0, skipped = [];
  await persist();
  for (const f of files) {
    const t = typeOf(f);
    if (!/^audio\//.test(t) && !/\.(mp3|m4a|aac|ogg|oga|opus|wav|flac|webm|weba|caf|aiff?)$/i.test(f.name)) { skipped.push(f.name + ' (not an audio file)'); continue; }
    if (!canPlay(t)) { skipped.push(f.name + ' (this browser can’t play ' + label(t) + ')'); continue; }
    await req((await store('music', 'readwrite')).put({ id: 'm' + Date.now() + Math.random().toString(36).slice(2, 7), name: f.name.replace(/\.[^.]+$/, ''), type: t, blob: f, added: Date.now() }));
    added++;
  }
  await loadSongs();
  toast((added ? added + ' song' + (added > 1 ? 's' : '') + ' added.' : 'No songs added.') + (skipped.length ? ' Skipped: ' + skipped.join(', ') : ''), skipped.length ? 8000 : 4000);
}
async function removeSong(id) {
  const playing = songs[order[pos]]?.id === id;
  await req((await store('music', 'readwrite')).delete(id));
  if (playing) { audio.pause(); audio.removeAttribute('src'); }
  await loadSongs(); if (playing && M.on) play();
}

/* ---------- export / import ---------- */
const toDataURL = b => new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); });
async function exportPack(withMusic) {
  const st = await store('images');
  const [keys, vals] = await Promise.all([req(st.getAllKeys()), req(st.getAll())]);
  const pack = { type: 'eduspark-christmas-pack', version: 1, created: new Date().toISOString(), images: {}, music: [] };
  try { const gn = JSON.parse(localStorage.xmasGrades || 'null'); if (gn) pack.grades = gn; } catch {}
  for (let i = 0; i < keys.length; i++) pack.images[keys[i]] = await toDataURL(vals[i]);
  if (withMusic) for (const m of await req((await store('music')).getAll())) pack.music.push({ name: m.name, type: m.type, data: await toDataURL(m.blob) });
  if (!keys.length && !pack.music.length && !pack.grades) { toast('Nothing to export yet: replace a picture or add a song first.'); return; }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(pack)], { type: 'application/json' }));
  a.download = 'Christmas-Adventure-theme-pack.json'; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
async function importPack(file) {
  try {
    const pack = JSON.parse(await file.text());
    if (pack.type !== 'eduspark-christmas-pack') throw new Error('not a pack');
    await persist();
    let n = 0, m = 0;
    for (const [p, d] of Object.entries(pack.images || {})) { if (!(p in CSS_PATHS) && !Object.values(ORIG).includes(p) && !ORIG_REEL.flat(2).includes(p) && p !== 'assets/misc/2f3d9d09f6.webp') continue; const b = await (await fetch(d)).blob(); await req((await store('images', 'readwrite')).put(b, p)); setOverride(p, b); n++; }
    for (const s of pack.music || []) { const b = await (await fetch(s.data)).blob(); await req((await store('music', 'readwrite')).put({ id: 'm' + Date.now() + Math.random().toString(36).slice(2, 7), name: s.name, type: s.type, blob: b, added: Date.now() })); m++; }
    if (pack.grades && Array.isArray(pack.grades.names)) saveGrades(pack.grades.names.map(String), String(pack.grades.word || 'Grade'));
    applyAll(); await loadSongs(); renderPictures();
    toast('Imported ' + n + ' picture' + (n === 1 ? '' : 's') + ' and ' + m + ' song' + (m === 1 ? '' : 's') + '.');
  } catch { toast('That file isn’t a Christmas Adventure theme pack.'); }
}

/* ---------- UI ---------- */
function toast(text, ms = 4000) {
  let t = $q('#cz-toast'); if (!t) { t = document.createElement('div'); t.id = 'cz-toast'; t.setAttribute('role', 'status'); document.body.append(t); }
  t.textContent = text; t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), ms);
}
let panel, tab = 'pictures', group = 0, query = '';
function modal(html, cls) {
  closeModal();
  panel = document.createElement('div'); panel.id = 'cz'; panel.className = cls || '';
  panel.innerHTML = '<div class="cz-card" role="dialog" aria-modal="true">' + html + '</div>';
  panel.addEventListener('click', e => { if (e.target === panel) closeModal(); });
  document.body.append(panel);
  for (const x of [stage]) x.inert = true;
  panel.querySelector('button,input,select')?.focus();
}
function closeModal() { if (!panel) return; panel.remove(); panel = null; stage.inert = false; }
addEventListener('keydown', e => { if (panel && e.key === 'Escape') { e.stopImmediatePropagation(); e.preventDefault(); closeModal(); } }, true);

function openCustomize(which) {
  tab = which || tab;
  modal(`<header class="cz-head"><h2>Customize Christmas Adventure</h2><button class="cz-x" aria-label="Close">×</button></header>
  <nav class="cz-tabs" role="tablist"><button role="tab" data-tab="pictures">Pictures</button><button role="tab" data-tab="music">Background music</button><button role="tab" data-tab="grades">Grade names</button></nav>
  <section class="cz-body" id="cz-body"></section>`);
  panel.querySelector('.cz-x').onclick = closeModal;
  panel.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; drawTab(); });
  drawTab();
}
function drawTab() {
  panel.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === tab));
  tab === 'music' ? renderMusic() : tab === 'grades' ? renderGrades() : renderPictures();
}
function renderPictures() {
  const body = panel && $q('#cz-body', panel); if (!body || tab !== 'pictures') return;
  body.dataset.view = 'pictures';
  const items = query ? GROUPS.flatMap(([t, f]) => f().map(x => ({ ...x, n: x.n, g: t }))).filter(x => (x.n + ' ' + x.g + ' ' + x.p).toLowerCase().includes(query.toLowerCase())) : GROUPS[group][1]();
  body.innerHTML = `<div class="cz-bar">
    <select id="cz-group" aria-label="Picture group">${GROUPS.map(([t], i) => `<option value="${i}"${i === group ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>
    <input id="cz-search" type="search" placeholder="Search all pictures…" value="${esc(query)}" aria-label="Search pictures">
    <span class="cz-sp"></span>
    <button id="cz-export">Export theme pack</button><button id="cz-import">Import theme pack</button><button id="cz-resetall" class="cz-danger">Reset all pictures</button>
  </div>
  <p class="cz-note">Tap <b>Replace</b> to swap any picture with your own (PNG, JPG, WebP or GIF). For a neat fit, use the same shape as the original. Changes are saved on <b>this device</b>. Use <b>Export theme pack</b> to copy them to other devices. To change a picture for <b>everyone</b>, upload a file with the same name to that path in your GitHub repository.</p>
  <div class="cz-grid">${items.map(x => { const c = ovr.has(x.p); return `<figure class="cz-item${c ? ' custom' : ''}" data-p="${esc(x.p)}">
    <div class="cz-th"><img loading="lazy" alt="" src="${esc(cur(x.p))}"></div>
    <figcaption><b>${esc(x.n)}</b><small class="cz-dim">${c ? 'Your picture' : 'Original'}</small><small class="cz-path" title="File path in the repository">${esc(x.p)}</small></figcaption>
    <div class="cz-acts"><button data-act="rep">Replace</button>${c ? '<button data-act="reset">Reset</button>' : ''}</div></figure>`; }).join('') || '<p class="cz-note">No pictures match.</p>'}</div>`;
  $q('#cz-group', body).onchange = e => { group = +e.target.value; query = ''; renderPictures(); };
  const sr = $q('#cz-search', body); sr.oninput = () => { query = sr.value; clearTimeout(sr._t); sr._t = setTimeout(() => { renderPictures(); const n = $q('#cz-search', panel); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 250); };
  $q('#cz-export', body).onclick = () => exportPack(songs.some(s => s.local) && confirm('Include your uploaded songs in the theme pack? (The file will be bigger.)'));
  $q('#cz-import', body).onclick = () => pick('.json,application/json', false, f => importPack(f[0]));
  $q('#cz-resetall', body).onclick = async () => { if (ovr.size && confirm('Put back all the original pictures on this device?')) { await resetAllImages(); renderPictures(); toast('Original pictures restored.'); } };
  body.querySelectorAll('.cz-item').forEach(fig => {
    const p = fig.dataset.p, im = $q('img', fig), dim = $q('.cz-dim', fig);
    im.onload = () => { dim.textContent = (ovr.has(p) ? 'Your picture' : 'Original') + ' • ' + im.naturalWidth + '×' + im.naturalHeight; };
    fig.querySelector('[data-act="rep"]').onclick = () => pick('image/*', false, async f => { await replaceImage(p, f[0]); renderPictures(); });
    const r = fig.querySelector('[data-act="reset"]'); if (r) r.onclick = async () => { await resetImage(p); renderPictures(); };
  });
}
function saveGrades(names, word) {
  try { if (names) localStorage.xmasGrades = JSON.stringify({ names, word }); else localStorage.removeItem('xmasGrades'); } catch {}
  loadGradeNames(); grade(g);
  if (!game.hidden) { toolbar(); if (i < 0 && !$q('#sheet')) dashboard(); }
}
function renderGrades() {
  const body = panel && $q('#cz-body', panel); if (!body) return;
  body.dataset.view = 'grades';
  const PRESETS = [
    ['Grade 1', 'Grade 2', 'Grade 3', 'Grade'], ['Kindergarten', 'Grade 1', 'Grade 2', 'Grade'], ['Grade 4', 'Grade 5', 'Grade 6', 'Grade'],
    ['Year 1', 'Year 2', 'Year 3', 'Year'], ['Level 1', 'Level 2', 'Level 3', 'Level'], ['Beginner', 'Intermediate', 'Advanced', 'Level'], ['Easy', 'Medium', 'Hard', 'Level']
  ];
  const LV = ['Christmas words: bell, star, tree, present…', 'Winter words: armchair, basket, snowman, sleigh…', 'Christmas actions: decorate the tree, bake cookies…'];
  body.innerHTML = `<p class="cz-note">Rename the three levels to suit your classes, for example <b>Kindergarten</b>, <b>Year 2</b> or <b>Beginner</b>. The new names appear everywhere: the home screen, game title bar, Teacher Dashboard, preview titles, finish screen and certificates. Stars and progress stay with each level. Saved on <b>this device</b> (and included in exported theme packs).</p>
  <form id="cz-gform" class="cz-gform">
    ${[0, 1, 2].map(j => `<label class="cz-glevel"><span class="cz-gl">Level ${j + 1}</span><input name="n${j}" maxlength="24" value="${esc(gradeNames[j])}" required><small>${LV[j]}</small></label>`).join('')}
    <label class="cz-glevel"><span class="cz-gl">Heading word</span><input name="word" maxlength="16" value="${esc(gradeWord)}" required><small>Used in “Choose your ${esc(gradeWord.toLowerCase())}” and the Teacher Dashboard.</small></label>
    <div class="cz-bar"><button type="submit" class="cz-gold">Save names</button><button type="button" id="cz-gdefault">Back to Grade 1–3</button></div>
  </form>
  <h3 class="cz-h3">Quick presets</h3>
  <div class="cz-presets">${PRESETS.map((p, k) => `<button type="button" data-k="${k}">${esc(p.slice(0, 3).join(' • '))}</button>`).join('')}</div>`;
  const f = $q('#cz-gform', body);
  f.onsubmit = e => { e.preventDefault(); const names = [0, 1, 2].map(j => f['n' + j].value.trim()); if (names.some(n => !n)) return; saveGrades(names, f.word.value.trim() || 'Grade'); toast('Level names saved.'); renderGrades(); };
  $q('#cz-gdefault', body).onclick = () => { saveGrades(null); toast('Back to Grade 1, 2 and 3.'); renderGrades(); };
  body.querySelectorAll('.cz-presets button').forEach(b => b.onclick = () => { const p = PRESETS[+b.dataset.k]; [0, 1, 2].forEach(j => f['n' + j].value = p[j]); f.word.value = p[3]; f['n0'].focus(); });
}
function pick(accept, multiple, cb) {
  const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.multiple = multiple;
  i.onchange = () => i.files.length && cb([...i.files]); i.click();
}
function refreshMusicUI() {
  const playing = !audio.paused && !!audio.src;
  document.querySelectorAll('.cz-music-toggle').forEach(b => { b.setAttribute('aria-pressed', playing); b.title = playing ? 'Pause music' : 'Play music'; b.hidden = !songs.length; });
  const hb = $q('#music-btn'); if (hb) hb.setAttribute('aria-pressed', playing);
  const ml = $q('#cz-mlabel'); if (ml) ml.textContent = songs.length ? (playing ? 'Music on' : 'Music off') : 'Music';
  if (panel && tab === 'music') renderMusic(true);
}
function renderMusic(soft) {
  const body = panel && $q('#cz-body', panel); if (!body) return;
  const now = songs[order[pos]], playing = !audio.paused && !!audio.src;
  if (soft && body.dataset.view === 'music') {
    body.querySelectorAll('.cz-song').forEach(li => li.classList.toggle('now', playing && li.dataset.id === now?.id));
    const pb = $q('#cz-play', body); if (pb) pb.textContent = playing ? '❚❚ Pause' : '▶ Play';
    return;
  }
  body.dataset.view = 'music';
  body.innerHTML = `<div class="cz-bar">
    <button id="cz-add" class="cz-gold">＋ Add songs</button>
    <button id="cz-play">${playing ? '❚❚ Pause' : '▶ Play'}</button><button id="cz-next">⏭ Next</button>
    <label class="cz-vol">Volume <input id="cz-volume" type="range" min="0" max="1" step="0.05" value="${M.vol}"></label>
    <label class="cz-chk"><input id="cz-shuffle" type="checkbox"${M.shuffle ? ' checked' : ''}> Shuffle</label>
    <label class="cz-chk"><input id="cz-duck" type="checkbox"${M.duck ? ' checked' : ''}> Quieter during games</label>
  </div>
  <p class="cz-note">Add Christmas songs to play in the background. Works with MP3, M4A/AAC, OGG/Opus, WAV, FLAC and WebM (FLAC and OGG need a recent browser; MP3 works everywhere). Songs are saved on <b>this device</b>, so they keep playing offline. To give every device the same songs, put them in the <b>music</b> folder of your GitHub repository and list them in <b>music/playlist.json</b>. Only use songs you have the right to play.</p>
  <ol class="cz-songs">${songs.map(s => `<li class="cz-song${playing && s.id === now?.id ? ' now' : ''}" data-id="${esc(s.id)}"><button class="cz-pl" aria-label="Play ${esc(s.name)}">▶</button><span class="cz-sn">${esc(s.name)}</span><small>${label(s.type)}${s.size ? ' • ' + fmtBytes(s.size) : ''}${s.local ? '' : ' • everyone'}</small>${s.local ? '<button class="cz-rm" aria-label="Remove ' + esc(s.name) + '">Remove</button>' : ''}</li>`).join('') || '<li class="cz-empty">No songs yet. Tap “Add songs” to choose music files.</li>'}</ol>`;
  $q('#cz-add', body).onclick = () => pick(ACCEPT, true, addSongs);
  $q('#cz-play', body).onclick = () => setOn(audio.paused);
  $q('#cz-next', body).onclick = () => { M.on = true; saveM(); next(); };
  $q('#cz-volume', body).oninput = e => { M.vol = +e.target.value; saveM(); volume(); };
  $q('#cz-shuffle', body).onchange = e => { M.shuffle = e.target.checked; saveM(); reorder(); };
  $q('#cz-duck', body).onchange = e => { M.duck = e.target.checked; saveM(); volume(); };
  body.querySelectorAll('.cz-song').forEach(li => { li.querySelector('.cz-pl').onclick = () => playSong(li.dataset.id); const r = li.querySelector('.cz-rm'); if (r) r.onclick = () => removeSong(li.dataset.id); });
}

function openAbout() {
  modal(`<header class="cz-head"><h2>About Christmas Adventure</h2><button class="cz-x" aria-label="Close">×</button></header>
  <section class="cz-body cz-about">
    <img src="${esc(cur('assets/misc/2f3d9d09f6.webp'))}" alt="" class="cz-logo">
    <p class="cz-big">Created by <b>${esc(SITE.creator)}</b></p>
    <p>Twelve Christmas learning games for Grades 1–3, made for classroom smartboards, tablets and computers.</p>
    <h3>Privacy</h3>
    <p>No sign-ups, no ads and no tracking. Progress, stars, pictures and music you add are saved only on this device, and never sent anywhere. Clearing your browser data removes them.</p>
    ${SITE.contact ? `<h3>Contact</h3><p>${/^https?:/.test(SITE.contact) ? `<a href="${esc(SITE.contact)}" target="_blank" rel="noopener">${esc(SITE.contact)}</a>` : /@/.test(SITE.contact) ? `<a href="mailto:${esc(SITE.contact)}">${esc(SITE.contact)}</a>` : esc(SITE.contact)}</p>` : ''}
    <h3>For teachers</h3>
    <p class="cz-links"><a href="teacher-guide.html" target="_blank" rel="noopener">Printable teacher guide</a><button id="cz-open-cust">Customize pictures &amp; music</button></p>
    <h3>Credits</h3>
    <p class="cz-small">Font: Comic Neue, © The Comic Neue Project Authors, used under the SIL Open Font License 1.1 (see OFL.txt). Version ${esc(SITE.version)}.</p>
  </section>`, 'about');
  panel.querySelector('.cz-x').onclick = closeModal;
  $q('#cz-open-cust', panel).onclick = () => openCustomize('pictures');
}

/* ---------- hooks into the game ---------- */
window.openCustomize = openCustomize;
window.openAbout = openAbout;
const T = toolbar;
toolbar = function (...a) {
  const r = T.apply(this, a);
  const right = document.querySelector('#bar>.row:last-child');
  if (right && !right.querySelector('.cz-music-toggle')) {
    const b = document.createElement('button'); b.className = 'ic cz-music-toggle cz-round'; b.innerHTML = '<span aria-hidden="true">♪</span>'; b.setAttribute('aria-label', 'Background music');
    b.onclick = () => setOn(audio.paused); right.prepend(b); refreshMusicUI();
  }
  return r;
};
const homeTools = $q('#credit');
if (homeTools) {
  $q('#music-btn', homeTools).onclick = () => songs.length ? setOn(audio.paused) : openCustomize('music');
  $q('#about-btn', homeTools).onclick = openAbout;
}

window.__custReady = loadOverrides();
loadSongs().then(() => { if (M.on && unlocked) play(); });
})();
