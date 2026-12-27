// node --test    (only invented data)
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const TOOL = require('./tool.js');
for (const f of ['kit-text', 'kit', 'calc', 'figure', 'example', 'text']) require(`./${f}.js`);
const read = (f) => fs.readFileSync(`${__dirname}/${f}`, 'utf8');

const D = '2026-03-12', at = (h) => Date.parse(`${D}T${h}Z`);
const ev = (o) => ({ id: 'e1', title: 'x', when: 'at', date: D, time: '', date2: D, time2: '', margin: '', status: 'fact', who: '', where: '', source: '', note: '', ...o });
const cam = { id: 'cam', name: 'Cam', type: 'camera', offset: '7:20', behind: false, margin: '2', note: '' };
const measure = (s, size) => s.length * size * 0.52;

test('a time stands for the whole minute or day that was written down', () => {
  assert.deepEqual(Calc.parseTime(D, '22:14'), { from: at('22:14:00'), to: at('22:14:59') });
  assert.deepEqual(Calc.parseTime('12-3-2026', '22:14:10'), { from: at('22:14:10'), to: at('22:14:10') });
  assert.deepEqual(Calc.parseTime(D), { from: at('00:00:00'), to: at('23:59:59') });
  for (const [d, h] of [['2026-02-30', ''], ['', '22:14'], [D, '24:00'], [D, '9'], [D, '22:60']]) assert.equal(Calc.parseTime(d, h), null, `${d} ${h}`);
  assert.deepEqual(['', '5', '7:20', '1:00:00', '-3', '7:70', 'x'].map(Calc.parseSpan), [0, 300000, 440000, 3600000, null, null, null]);
});

test('clocks that run ahead or behind are corrected, and margins widen the range', () => {
  const b = Calc.bounds(ev({ time: '22:14:10', margin: '1' }), cam);
  assert.deepEqual([b.s0, b.e1], [at('22:03:50'), at('22:09:50')]); // 22:06:50, 1 + 2 minutes either way
  assert.equal(Calc.bounds(ev({ time: '21:31:40' }), { ...cam, offset: '1:00:00', behind: true, margin: '' }).s0, at('22:31:40'));
  const p = Calc.bounds(ev({ when: 'period', time: '21:45', time2: '22:45', margin: '10' }));
  assert.deepEqual([p.s0, p.s1, p.e0, p.e1], ['21:35:00', '21:55:59', '22:35:00', '22:55:59'].map(at));
  assert.equal(Calc.bounds(ev({ when: 'until', time: '23:05' })).s0, -Infinity);
  assert.equal(Calc.bounds(ev({ when: 'from', time: '23:05' })).e1, Infinity);
});

test('an order is only given when it is certain', () => {
  const rel = (a, b, s = [cam]) => Calc.relation(ev(a), ev(b), s);
  assert.equal(rel({ time: '22:14' }, { time: '22:15' }), 'before');
  assert.equal(rel({ time: '22:14' }, { time: '22:14' }), null); // the same minute says nothing about the order
  assert.equal(rel({ time: '22:14:05' }, { time: '22:14:05' }), 'during');
  assert.equal(rel({ time: '22:14', margin: '1' }, { time: '22:15' }), null);
  assert.equal(rel({ when: 'until', time: '22:00' }, { time: '23:00' }), 'before');
  assert.equal(rel({ when: 'from', time: '22:00' }, { time: '23:00' }), null);
  assert.equal(rel({ when: 'period', time: '21:45', time2: '22:45' }, { when: 'between', time: '22:00', time2: '22:20' }), 'during');
  // One minute apart on the same camera: the 2 minute margin of its clock is shared, so the order is certain. With another source it is not.
  assert.equal(rel({ time: '22:14', source: 'cam' }, { time: '22:15', source: 'cam' }), 'before');
  assert.equal(rel({ time: '22:14', source: 'cam' }, { time: '22:07' }), null);
});

test('example: the corrected clock changes the order, and the two places at once are found', () => {
  for (const l of ['nl', 'en']) {
    const c = Calc.readCase(Example[l]), raw = Calc.readCase(Example[l]);
    assert.equal(c.events.length, 9);
    assert.equal(c.skipped, 0);
    const [door, alarm] = [c.events[3], c.events[4]];
    assert.equal(Calc.relation(door, alarm, c.sources), 'before');
    assert.equal(Calc.relation(door, alarm, raw.sources.map((s) => ({ ...s, offset: '', margin: '' }))), 'after');
    assert.deepEqual(Calc.conflicts(c.events, c.sources).map((x) => [x.a.title, x.b.title]), [[c.events[1].title, door.title], [c.events[1].title, c.events[5].title]]);
  }
});

test('two places at once needs the same person, other places and a certain overlap', () => {
  const home = { when: 'period', time: '21:00', time2: '23:00', who: 'A, B', where: 'Home' }, n = (o) => Calc.conflicts([ev(home), ev({ id: 'e2', time: '22:00', who: 'b', where: 'Shop', ...o })], []).length;
  assert.deepEqual([n({}), n({ who: 'C' }), n({ where: 'home' }), n({ where: '' }), n({ time: '22:59', margin: '5' }), n({ time: '23:30' })], [1, 0, 0, 0, 0, 0]);
});

test('case file: the same after saving, and strange content is refused or skipped', () => {
  const c = Calc.readCase(Example.nl), again = Calc.readCase(Calc.writeCase(c));
  assert.deepEqual(again, c);
  assert.equal(Calc.readCase('{"a":1}'), null);
  assert.equal(Calc.readCase('not json'), null);
  const odd = Calc.readCase(JSON.stringify({ format: 'case-timeline', sources: [null, { id: 'q', offset: 'x', type: 'zz' }], events: [null, 5, { title: 'ok', date: D, source: 'q', when: '__proto__', status: 9 }] }));
  assert.equal(odd.skipped, 2);
  assert.deepEqual([odd.events[0].source, odd.events[0].when, odd.events[0].status, odd.sources[1].offset], ['s2', 'at', 'assumed', '']);
});

test('table: what is exported in one language can be read back in the other', () => {
  const c = Calc.readCase(Example.nl);
  for (const l of ['nl', 'en']) {
    const back = Calc.fromTable(Kit.parseCsv(Kit.toCsv(Calc.toTable(c, TEXT[l], () => 'x'), l)), [TEXT.nl, TEXT.en]);
    assert.equal(back.skipped, 0);
    const plain = (e) => ['title', 'time', 'when', 'margin', 'status', 'who', 'where', 'note'].map((k) => e[k]).join('|');
    assert.deepEqual(back.events.map(plain), Calc.sorted(c.events, c.sources).map(plain));
  }
  const own = Calc.fromTable(Kit.parseCsv('Event,Date,Time\nCall,12-03-2026,22:14\nBad,,\n'), [TEXT.nl, TEXT.en]);
  assert.deepEqual([own.events.length, own.skipped, own.events[0].date, own.events[0].status], [1, 1, D, 'assumed']);
  assert.equal(Calc.fromTable([['a', 'b'], ['1', '2']], [TEXT.nl]), null);
});

test('axis: times stay in order and only exceptionally long gaps are shortened', () => {
  const H = 3600000, point = (h) => [h * H, h * H];
  const far = Calc.axis([0, 1, 2, 3, 100].map(point));
  assert.equal(far.segs.length, 2);
  const us = [0, 1, 2, 3, 50, 100].map((h) => far.toU(h * H));
  assert.ok(us.every((u, i) => u >= 0 && u <= 1 && (!i || u > us[i - 1])));
  assert.equal(Calc.axis([0, 1, 2, 3, 100].map(point), false).segs.length, 1);
  assert.equal(Calc.axis([0, 24, 48, 72].map(point)).segs.length, 1);
  assert.equal(Calc.axis([]), null);
  for (const span of [10e3, 6e5, 9e7, 4e9, 2e12]) { const { ticks } = Calc.ticks(1.7e12, 1.7e12 + span, 8); assert.ok(ticks.length >= 1 && ticks.length <= 10, `${span}: ${ticks.length}`); }
});

test('times as text', () => {
  const say = (o, s) => Calc.describe(Calc.bounds(ev(o), s), TEXT.en, 'en-GB').replace(/\u202f/g, ' ');
  assert.equal(say({ time: '22:14' }), '12 Mar 2026 22:14');
  assert.equal(say({ time: '22:14:10' }), '12 Mar 2026 22:14:10');
  assert.equal(say({}), '12 Mar 2026');
  assert.equal(say({ time: '22:14', margin: '5' }), '12 Mar 2026 22:09 – 22:19');
  assert.equal(say({ time: '22:14' }, { ...cam, margin: '' }), '12 Mar 2026 22:06:40 – 22:07:39');
  assert.equal(say({ when: 'until', time: '23:05' }), 'no later than 12 Mar 2026 23:05');
  assert.equal(say({ when: 'period', time: '21:45', time2: '22:45' }), '12 Mar 2026 21:45 until 22:45');
  assert.equal(say({ when: 'period', time: '21:45', time2: '22:45', margin: '10' }), 'start 12 Mar 2026 21:35 – 21:55, end 22:35 – 22:55');
  assert.equal(say({ when: 'between', time: '23:50', date2: '2026-03-13', time2: '00:10' }), '12 Mar 2026 23:50 – 13 Mar 2026 00:10');
});

test('figure: every event is drawn, and text from a file cannot become code', () => {
  const c = Calc.readCase(Example.en), o = { ...c, loc: 'en-GB', T: TEXT.en, colors: Figure.light, measure, width: 1000, shorten: true };
  for (const group of ['who', 'where', 'source', 'none']) for (const width of [360, 1000]) {
    const { svg, height } = Figure.draw({ ...o, group, width, title: '' });
    assert.equal(new Set([...svg.matchAll(/data-id="(\w+)"/g)].map((m) => m[1])).size, 9);
    assert.ok(height > 100 && !/NaN|undefined|Infinity|__H__/.test(svg));
  }
  const nasty = Figure.draw({ ...o, group: 'who', title: '<script>', events: [ev({ title: '"><img src=x onerror=alert(1)>', who: '<b>' })], sources: [] }).svg;
  assert.doesNotMatch(nasty, /<script|<img|<b>/);
  assert.equal(Figure.draw({ ...o, events: [], group: 'who' }), null);
});

// ---------- the same in every tool: keep these ----------

test('tables: separators, quotes and numbers', () => {
  assert.deepEqual(Kit.parseCsv('\uFEFFa;b\r\n"x;1";"say ""hi"""\r\n\r\n'), [['a', 'b'], ['x;1', 'say "hi"']]);
  assert.deepEqual(Kit.parseCsv('a,b\n1,\n'), [['a', 'b'], ['1', '']]);
  assert.deepEqual(['12,4', '1.234,5', '1,234.5', '1.234.567', '-0.5', '1e-3', 'A1', '', '1,2,3'].map(Kit.number), [12.4, 1234.5, 1234.5, 1234567, -0.5, 0.001, null, null, null]);
  assert.equal(Kit.toCsv([['a;b', 1.5, '=1+1', '-3', null]], 'nl'), `\uFEFF"a;b";1,5;'=1+1;-3;\r\n`);
  assert.ok(Kit.isNewer('1.10.0', '1.9.3') && !Kit.isNewer('1.0.0', '1.0.0') && !Kit.isNewer('0.9.9', '1.0.0'));
});

test('Dutch and English have the same texts, and every text that is used exists', () => {
  const gaps = (s) => [...JSON.stringify(s).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
  for (const T of [TEXT, KIT_TEXT]) {
    assert.deepEqual(Object.keys(T.nl).sort(), Object.keys(T.en).sort());
    for (const k of Object.keys(T.nl)) {
      assert.deepEqual(gaps(T.nl[k]), gaps(T.en[k]), k);
      assert.equal(Array.isArray(T.nl[k]) && T.nl[k].length, Array.isArray(T.en[k]) && T.en[k].length, k);
    }
  }
  const source = read('index.html') + read('app.js') + read('kit.js');
  for (const [, k] of source.matchAll(/(?:data-t="|\bt\(')(\w+)["']/g)) if (!k.endsWith('_')) assert.ok(k in TEXT.nl || k in KIT_TEXT.nl, k);
});

test('every element that the code asks for is on the page', () => {
  const html = read('index.html');
  for (const [, id] of (read('app.js') + read('kit.js')).matchAll(/\$\('([\w-]+)'\)/g)) assert.ok(html.includes(`id="${id}"`), id);
});

test('the build is one file that loads nothing from elsewhere', () => {
  execFileSync(process.execPath, [`${__dirname}/build.js`]);
  const html = read(`dist/${TOOL.file}`);
  assert.match(html, /Content-Security-Policy" content="default-src 'none'/);
  assert.doesNotMatch(html, /<script[^>]+src=|<link[^>]+href="(?!data:)|@import/);
});
