'use strict';
// The screen. kit.js supplies $, el, t, download, readText, onFiles, seal and the updates.
let data = null, picked = null, message = null, view = [0, 1], group = 'who', changed = false, editing = null, editingSource = null;
const undone = []; // earlier versions of the case, newest last
const loc = () => (lang === 'nl' ? 'nl-NL' : 'en-GB');
const src = (e) => data.sources.find((s) => s.id === e.source);
const when = (e) => Calc.describe(Calc.bounds(e, src(e)), TEXT[lang], loc());
const newId = (letter, list) => letter + (Math.max(0, ...list.map((x) => Number(x.id.slice(1)))) + 1);
const button = (label, onclick, className = 'link') => el('button', { type: 'button', className, onclick }, label);

// Every change goes through here, so that it can be undone and typed data never meets an open connection.
function change(edit) {
  seal();
  undone.push(JSON.stringify(data));
  if (undone.length > 100) undone.shift();
  edit(data);
  changed = true;
  message = null;
  render();
}
function begin(c) {
  data = { title: c.title, sources: c.sources, events: c.events };
  undone.length = 0;
  picked = null;
  view = [0, 1];
  changed = false;
}

// ---------- drawing ----------
const pen = document.createElement('canvas').getContext('2d');
const measure = (s, size) => { pen.font = `${size}px ${Figure.FONT}`; return pen.measureText(s).width * 1.03; };
const dark = () => { const a = document.documentElement.dataset.theme; return a ? a === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; };
const draw = (more, c = data) => Figure.draw({ ...c, group, shorten: $('shorten').checked, view, T: TEXT[lang], loc: loc(), measure, bad: new Set(Calc.conflicts(c.events, c.sources).flatMap((c) => [c.a.id, c.b.id])), ...more });
function renderFigure() {
  const colors = dark() ? Figure.dark : Figure.light;
  if (!data) { // the start screen shows the invented example
    const c = Calc.readCase(Example[lang]);
    $('demo').innerHTML = draw({ title: c.title, width: Math.max(320, Math.floor($('demo').clientWidth)), colors }, c).svg;
    return;
  }
  const box = $('figure'), held = box.contains(document.activeElement) && document.activeElement.dataset?.id;
  const out = draw({ title: '', width: Math.max(320, Math.floor(box.clientWidth)), picked, colors });
  if (out) box.innerHTML = out.svg; else box.replaceChildren(el('p', { className: 'dim' }, t('noEvents')));
  if (held) [...box.querySelectorAll('.ev')].find((g) => g.dataset.id === held)?.focus();
  $('fit').disabled = $('zoomOut').disabled = view[1] - view[0] >= 1;
}
function render() {
  $('start').hidden = !!data;
  $('work').hidden = !data;
  $('clear').disabled = !data;
  $('status').textContent = message ? t(...message) : '';
  const options = (sel, list, prefix) => { const v = sel.value; sel.replaceChildren(...list.map((x) => el('option', { value: x }, t(prefix + x)))); if (v) sel.value = v; };
  options($('group'), ['who', 'where', 'source', 'none'], 'group_');
  $('group').value = group;
  options($('eventForm').elements.when, Calc.WHEN, 'when_');
  options($('eventForm').elements.status, Calc.STATUS, 'status_');
  options($('sourceForm').elements.type, Calc.TYPES, 'type_');
  options($('sourceForm').elements.behind, ['ahead', 'behind'], '');
  for (const id of ['zoomIn', 'zoomOut']) { $(id).title = t(id); $(id).ariaLabel = t(id); }
  $('figure').ariaLabel = t('figure');
  if (!data) return renderFigure();
  const { events, sources } = data;
  $('title').value = data.title;
  $('title').placeholder = $('title').ariaLabel = t('title');
  $('undo').disabled = !undone.length;
  for (const id of ['png', 'svg', 'csv']) $(id).disabled = !events.length;
  if (!events.some((e) => e.id === picked)) picked = null;
  renderFigure();

  $('rows').replaceChildren(...Calc.sorted(events, sources).map((e) => {
    const tr = el('tr', { onclick: () => pick(e.id) }, el('td', {}, when(e)), el('td', {}, button(e.title, () => {})), el('td', {}, e.who), el('td', {}, e.where), el('td', {}, src(e)?.name ?? ''), el('td', {}, el('span', { className: `mark ${e.status}` }, t('status_' + e.status))));
    tr.setAttribute('aria-selected', e.id === picked);
    return tr;
  }));

  const e = events.find((x) => x.id === picked);
  if (!e) $('detail').replaceChildren(el('p', { className: 'dim' }, t('pickOne')));
  else {
    const facts = [['col_status', t('status_' + e.status)], ['col_source', src(e)?.name], ['recorded', src(e) && Calc.offset(src(e)) ? Calc.describe(Calc.bounds(e, null), TEXT[lang], loc()) : ''], ['col_who', e.who], ['col_where', e.where], ['col_note', e.note]].filter(([, v]) => v);
    const groups = { before: [], after: [], during: [], unknown: [] };
    for (const o of Calc.sorted(events, sources)) if (o !== e) groups[Calc.relation(o, e, sources) ?? 'unknown'].push(o);
    $('detail').replaceChildren(el('h2', {}, e.title), el('p', { className: 'when' }, when(e)),
      el('dl', {}, ...facts.flatMap(([k, v]) => [el('dt', {}, t(k)), el('dd', {}, v)])),
      el('div', { className: 'row' }, button(t('edit'), () => openEvent(e), ''), button(t('remove'), () => change((d) => { d.events = d.events.filter((x) => x.id !== e.id); }), '')),
      ...Object.entries(groups).filter(([, list]) => list.length).flatMap(([k, list]) => [el('h3', {}, t(k)), el('ul', {}, ...list.map((o) => el('li', {}, button(o.title, () => pick(o.id)))))]));
  }

  const conflicts = Calc.conflicts(events, sources), loose = events.filter((x) => !src(x));
  $('checks').replaceChildren(...conflicts.map((c) => el('li', {}, el('span', { className: 'bad' }, '! '), t('conflict', { who: c.who, a: c.a.title, b: c.b.title }))),
    ...(conflicts.length ? [] : [el('li', {}, t('noConflict'))]), ...(loose.length ? [el('li', {}, t('noSource', { list: loose.map((x) => x.title).join('; ') }))] : []));
  $('sources').replaceChildren(...(sources.length ? sources.map((s) => {
    const off = Calc.offset(s), m = Calc.parseSpan(s.margin);
    const clock = [off ? t(off > 0 ? 'clockAhead' : 'clockBehind', { x: Calc.spanText(off) }) : t('clockGood'), m && t('clockMargin', { x: Calc.spanText(m) })].filter(Boolean).join(' ');
    return el('li', {}, button(s.name, () => openSource(s)), el('br'), el('span', { className: 'dim' }, `${t('type_' + s.type)}, ${clock}, ${t('usedBy', { n: events.filter((x) => x.source === s.id).length })}`));
  }) : [el('li', { className: 'dim' }, t('noSources'))]));
}
function pick(id) { picked = picked === id ? null : id; render(); }

// ---------- moving through time ----------
function look(a, size) { size = Math.min(1, Math.max(size, 1e-6)); a = Math.min(Math.max(a, 0), 1 - size); view = [a, a + size]; renderFigure(); }
const zoom = (f, at = 0.5) => { const size = view[1] - view[0]; look(view[0] + at * size * (1 - f), size * f); };
$('zoomIn').onclick = () => zoom(0.5);
$('zoomOut').onclick = () => zoom(2);
$('fit').onclick = () => look(0, 1);
$('group').onchange = () => { group = $('group').value; renderFigure(); };
$('shorten').onchange = () => { view = [0, 1]; renderFigure(); };
$('figure').addEventListener('wheel', (e) => {
  if (!e.ctrlKey && !e.metaKey) return;
  e.preventDefault();
  const r = $('figure').getBoundingClientRect();
  zoom(e.deltaY > 0 ? 1.25 : 0.8, (e.clientX - r.left) / r.width);
}, { passive: false });
let drag = null;
$('figure').onpointerdown = (e) => { drag = { x: e.clientX, from: view[0], moved: false }; };
addEventListener('pointermove', (e) => {
  if (!drag || (!drag.moved && Math.abs(e.clientX - drag.x) < 5)) return;
  drag.moved = true;
  $('figure').classList.add('drag');
  look(drag.from - (e.clientX - drag.x) / $('figure').clientWidth * (view[1] - view[0]), view[1] - view[0]);
});
addEventListener('pointercancel', () => { drag = null; $('figure').classList.remove('drag'); });
addEventListener('pointerup', (e) => {
  if (!drag) return;
  const { moved } = drag;
  drag = null;
  $('figure').classList.remove('drag');
  if (moved) return;
  const id = e.target.closest?.('.ev')?.dataset.id;
  if (id) pick(id);
});
$('figure').onkeydown = (e) => {
  const id = e.target.closest('.ev')?.dataset.id, size = view[1] - view[0];
  if (id && (e.key === 'Enter' || e.key === ' ')) pick(id);
  else if (e.key === 'ArrowLeft') look(view[0] - size / 8, size);
  else if (e.key === 'ArrowRight') look(view[0] + size / 8, size);
  else if (e.key === '+' || e.key === '=') zoom(0.5);
  else if (e.key === '-') zoom(2);
  else return;
  e.preventDefault();
};

// ---------- one event ----------
const EVENT = ['title', 'source', 'when', 'date', 'time', 'date2', 'time2', 'margin', 'status', 'who', 'where', 'note'];
function fillSources(value) {
  const sel = $('eventForm').elements.source;
  sel.replaceChildren(el('option', { value: '' }, t('noSourceYet')), ...data.sources.map((s) => el('option', { value: s.id }, s.name)), el('option', { value: 'new' }, t('newSource')));
  sel.value = value;
}
const showEnd = () => { $('end').hidden = !Calc.needsEnd($('eventForm').elements.when.value); };
function openEvent(e) {
  editing = e;
  const f = $('eventForm').elements, last = data.events.at(-1);
  const v = e ?? { title: '', source: last?.source ?? '', when: 'at', date: last?.date ?? '', time: '', date2: '', time2: '', margin: '', status: 'fact', who: '', where: '', note: '' };
  fillSources(v.source);
  // The date field of the browser only takes 2026-03-12.
  for (const k of EVENT) if (k !== 'source') f[k].value = k.startsWith('date') && Calc.parseTime(v[k]) ? new Date(Calc.parseTime(v[k]).from).toISOString().slice(0, 10) : v[k];
  const list = (id, values) => $(id).replaceChildren(...[...new Set(values)].filter(Boolean).map((value) => el('option', { value })));
  list('whoList', data.events.flatMap((x) => Calc.names(x.who)));
  list('whereList', data.events.map((x) => x.where));
  $('eventHead').textContent = t(e ? 'editEvent' : 'addEvent');
  $('eventError').textContent = '';
  showEnd();
  $('eventBox').showModal();
  f.title.focus();
}
$('addEvent').onclick = () => openEvent(null);
$('eventCancel').onclick = () => $('eventBox').close();
$('eventForm').elements.when.onchange = () => { const f = $('eventForm').elements; if (!f.date2.value) f.date2.value = f.date.value; showEnd(); };
$('eventForm').elements.source.onchange = (e) => { if (e.target.value === 'new') { e.target.value = ''; openSource(null); } };
$('eventForm').onsubmit = (ev) => {
  ev.preventDefault();
  const f = $('eventForm').elements, e = Object.fromEntries(EVENT.map((k) => [k, f[k].value.trim()]));
  if (!Calc.needsEnd(e.when)) e.date2 = e.time2 = '';
  const why = Calc.problem(e);
  $('eventError').textContent = why ? t(why) : '';
  if (why) return f[{ errTitle: 'title', errStart: f.date.value ? 'time' : 'date', errEnd: 'time2', errOrder: 'time2', errMargin: 'margin' }[why]].focus();
  $('eventBox').close();
  const id = editing?.id ?? newId('e', data.events);
  picked = id;
  change((d) => { if (editing) Object.assign(d.events.find((x) => x.id === id), e); else d.events.push({ ...e, id }); });
};

// ---------- one source ----------
const readSource = () => { const f = $('sourceForm').elements; return { name: f.name.value.trim(), type: f.type.value, offset: f.offset.value.trim(), behind: f.behind.value === 'behind', margin: f.margin.value.trim(), note: f.note.value.trim() }; };
function preview() {
  const s = readSource(), m = Calc.parseSpan(s.margin);
  const x = Calc.clock(Date.UTC(2026, 0, 2, 22, 14) - Calc.offset(s), true);
  $('clockPreview').textContent = Calc.parseSpan(s.offset) === null || m === null ? '' : t(m ? 'previewMargin' : 'preview', { x, m: Calc.spanText(m) });
}
function openSource(s) {
  editingSource = s;
  const f = $('sourceForm').elements, v = s ?? { name: '', type: 'camera', offset: '', behind: false, margin: '', note: '' };
  for (const k of ['name', 'type', 'offset', 'margin', 'note']) f[k].value = v[k];
  f.behind.value = v.behind ? 'behind' : 'ahead';
  $('sourceHead').textContent = t(s ? 'editSource' : 'addSource');
  $('sourceError').textContent = '';
  $('sourceRemove').hidden = !s;
  preview();
  $('sourceBox').showModal();
  f.name.focus();
}
$('addSource').onclick = () => openSource(null);
$('sourceCancel').onclick = () => $('sourceBox').close();
$('sourceForm').oninput = preview;
$('sourceRemove').onclick = () => { $('sourceBox').close(); change((d) => { d.sources = d.sources.filter((s) => s.id !== editingSource.id); for (const e of d.events) if (e.source === editingSource.id) e.source = ''; }); };
$('sourceForm').onsubmit = (ev) => {
  ev.preventDefault();
  const s = readSource(), why = !s.name ? 'errName' : Calc.parseSpan(s.offset) === null ? 'errOffset' : Calc.parseSpan(s.margin) === null ? 'errMargin' : null;
  $('sourceError').textContent = why ? t(why) : '';
  if (why) return $('sourceForm').elements[{ errName: 'name', errOffset: 'offset', errMargin: 'margin' }[why]].focus();
  $('sourceBox').close();
  const id = editingSource?.id ?? newId('s', data.sources);
  change((d) => { if (editingSource) Object.assign(d.sources.find((x) => x.id === id), s); else d.sources.push({ ...s, id }); });
  if ($('eventBox').open) fillSources(id);
};

// ---------- files ----------
const fileName = (ending) => `${(data.title || t('caseFile')).replace(/[^\p{L}\p{N}_-]+/gu, ' ').trim().slice(0, 80) || t('caseFile')}.${ending}`;
function put(ending, content, type) { const name = fileName(ending); download(name, content, type); $('export').open = false; message = ['saved', { name }]; $('status').textContent = t(...message); }
$('saveCase').onclick = () => { put('json', Calc.writeCase(data), 'application/json'); changed = false; };
$('csv').onclick = () => put('csv', Kit.toCsv(Calc.toTable(data, TEXT[lang], when), lang));
const picture = () => draw({ title: data.title || t('untitled'), width: 1000, picked: null, colors: Figure.light });
$('svg').onclick = () => put('svg', picture().svg, 'image/svg+xml');
$('png').onclick = async () => {
  const { svg, height } = picture(), url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })), img = new Image();
  img.src = url;
  await img.decode();
  const scale = Math.min(3, 16000 / height), canvas = el('canvas', { width: 1000 * scale, height: Math.round(height * scale) });
  canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
  URL.revokeObjectURL(url);
  canvas.toBlob((b) => put('png', b, 'image/png'));
};
async function open(files) {
  for (const file of files) {
    const text = await readText(file), c = Calc.readCase(text), name = file.name;
    if (c) {
      if (changed && !confirm(t('replace'))) continue;
      begin(c);
      message = c.skipped ? ['openedSkipped', { name, n: c.skipped }] : ['opened', { name }];
    } else {
      const table = Calc.fromTable(Kit.parseCsv(text), [TEXT.nl, TEXT.en]);
      if (!table) message = ['bad', { name }];
      else {
        if (!data) begin({ title: '', sources: [], events: [] });
        change((d) => {
          for (const n of table.names) if (!d.sources.some((s) => s.name === n)) d.sources.push({ id: newId('s', d.sources), name: n, type: 'other', offset: '', behind: false, margin: '', note: '' });
          for (const { sourceName, ...e } of table.events) d.events.push({ ...e, id: newId('e', d.events), source: d.sources.find((s) => s.name === sourceName)?.id ?? '' });
        });
        message = [table.skipped ? 'importedSkipped' : 'imported', { name, n: table.events.length, m: table.skipped }];
      }
    }
    render();
  }
}
onFiles(open);
$('new').onclick = () => { seal(); begin({ title: '', sources: [], events: [] }); message = null; render(); $('title').focus(); };
$('example').onclick = () => { begin(Calc.readCase(Example[lang])); message = null; render(); };
$('title').onchange = () => change((d) => { d.title = $('title').value.trim(); });
$('undo').onclick = () => { data = JSON.parse(undone.pop()); changed = true; message = null; render(); };
addEventListener('beforeunload', (e) => { if (changed) e.preventDefault(); });
addEventListener('click', (e) => { if (!$('export').contains(e.target)) $('export').open = false; });
addEventListener('resize', renderFigure);
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', renderFigure);
$('theme').addEventListener('change', renderFigure);
start();
