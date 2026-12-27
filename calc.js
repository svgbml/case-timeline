'use strict';
// The reasoning about time, without anything from the screen, so that test.js can run it.
// All times are the wall clock of the case, in milliseconds as if it were UTC. Nothing is converted between time zones.
const SEC = 1000, MIN = 60 * SEC, HOUR = 60 * MIN, DAY = 24 * HOUR;
const WHEN = ['at', 'between', 'until', 'from', 'period']; // how the time of an event is known
const STATUS = ['fact', 'stated', 'assumed'];
const TYPES = ['camera', 'phone', 'log', 'witness', 'exam', 'document', 'other'];

const Calc = {
  WHEN, STATUS, TYPES,
  needsEnd: (when) => when === 'between' || when === 'period',

  // '2026-03-12' + '22:14' stands for the whole minute 22:14:00 up to and including 22:14:59; without a time for the whole day.
  parseTime(date, time = '') {
    const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(date).trim()), dutch = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(String(date).trim());
    if (!iso && !dutch) return null;
    const [y, m, day] = (iso ? iso.slice(1) : dutch.slice(1).reverse()).map(Number);
    const base = Date.UTC(y, m - 1, day), back = new Date(base);
    if (y < 1000 || back.getUTCMonth() !== m - 1 || back.getUTCDate() !== day) return null;
    time = String(time).trim();
    if (!time) return { from: base, to: base + DAY - SEC };
    const c = /^(\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?$/.exec(time);
    if (!c || c[1] > 23 || c[2] > 59 || (c[3] ?? 0) > 59) return null;
    const from = base + c[1] * HOUR + c[2] * MIN + (c[3] ?? 0) * SEC;
    return { from, to: c[3] === undefined ? from + MIN - SEC : from };
  },
  // '7:20' is 7 minutes 20 seconds, '1:00:00' an hour, '5' five minutes. Empty is 0. Anything else is null.
  parseSpan(s) {
    s = String(s ?? '').trim();
    if (!s) return 0;
    if (!/^\d{1,5}(:\d{1,2}){0,2}$/.test(s)) return null;
    const p = s.split(':').map(Number);
    if (p.slice(1).some((n) => n > 59)) return null;
    return p.length === 3 ? p[0] * HOUR + p[1] * MIN + p[2] * SEC : p[0] * MIN + (p[1] ?? 0) * SEC;
  },
  spanText(ms) {
    const s = Math.round(Math.abs(ms) / SEC), two = (n) => String(n).padStart(2, '0');
    const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
    return h ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`;
  },

  // Returns the reason an event cannot be used, or null.
  problem(e) {
    if (!String(e.title).trim()) return 'errTitle';
    const a = Calc.parseTime(e.date, e.time), b = Calc.needsEnd(e.when) ? Calc.parseTime(e.date2, e.time2) : null;
    if (!a) return 'errStart';
    if (Calc.needsEnd(e.when) && !b) return 'errEnd';
    if (b && b.to < a.from) return 'errOrder';
    return Calc.parseSpan(e.margin) === null ? 'errMargin' : null;
  },

  // When the event can have started (s0..s1) and ended (e0..e1), with the clock of its source corrected.
  // A moment starts and ends together, so both ranges are the same. clock: false leaves out how well the clock is known.
  bounds(e, source, { clock = true } = {}) {
    const a = Calc.parseTime(e.date, e.time), b = Calc.needsEnd(e.when) ? Calc.parseTime(e.date2, e.time2) : a;
    const shift = source ? Calc.offset(source) : 0;
    const m = Calc.parseSpan(e.margin) + (clock && source ? Calc.parseSpan(source.margin) : 0);
    const lo = (t) => t.from - shift - m, hi = (t) => t.to - shift + m;
    if (e.when === 'period') return { s0: lo(a), s1: hi(a), e0: lo(b), e1: hi(b), moment: false };
    const from = e.when === 'until' ? -Infinity : lo(a), to = e.when === 'from' ? Infinity : hi(b);
    return { s0: from, s1: to, e0: from, e1: to, moment: true };
  },
  // How far the clock is ahead of the real time; negative when it is behind.
  offset: (source) => (Calc.parseSpan(source.offset) ?? 0) * (source.behind ? -1 : 1),

  // 'before', 'after' or 'during' (they certainly overlap), seen from a; null when the order cannot be known.
  // Two events of one source share its clock error, so that error cannot change their order.
  relation(a, b, sources) {
    const src = (e) => sources.find((s) => s.id === e.source), opt = { clock: !a.source || a.source !== b.source };
    const x = Calc.bounds(a, src(a), opt), y = Calc.bounds(b, src(b), opt);
    if (x.e1 < y.s0) return 'before';
    if (y.e1 < x.s0) return 'after';
    return x.s1 <= y.e0 && y.s1 <= x.e0 ? 'during' : null;
  },
  sorted(events, sources) {
    const key = (e) => { const b = Calc.bounds(e, sources.find((s) => s.id === e.source)); return [Number.isFinite(b.s0) ? b.s0 : b.e1, Number.isFinite(b.e1) ? b.e1 : b.s0]; };
    return events.map((e) => [key(e), e]).sort(([a], [b]) => a[0] - b[0] || a[1] - b[1]).map(([, e]) => e);
  },
  names: (who) => [...new Set(String(who).split(',').map((s) => s.trim()).filter(Boolean))],

  // The same person at two different places at a time that certainly overlaps.
  conflicts(events, sources) {
    const out = [], same = (x, y) => x.toLowerCase() === y.toLowerCase();
    events.forEach((a, i) => events.slice(i + 1).forEach((b) => {
      if (!a.where.trim() || !b.where.trim() || same(a.where.trim(), b.where.trim())) return;
      const who = Calc.names(a.who).find((n) => Calc.names(b.who).some((m) => same(n, m)));
      if (who && Calc.relation(a, b, sources) === 'during') out.push({ who, a, b });
    }));
    return out;
  },

  // ---------- files ----------
  // Rebuilds a case from a file, so that nothing unexpected gets into the program. Returns null if it is no case file.
  readCase(text) {
    let raw;
    try { raw = JSON.parse(text); } catch { return null; }
    if (raw?.format !== 'case-timeline' || !Array.isArray(raw.events) || !Array.isArray(raw.sources)) return null;
    const str = (v, n = 300) => (typeof v === 'string' ? v : '').slice(0, n), pick = (v, list) => (list.includes(v) ? v : list[0]);
    const ids = new Map();
    const sources = raw.sources.map((s, i) => {
      const id = `s${i + 1}`;
      ids.set(s?.id, id);
      const span = (v) => (Calc.parseSpan(str(v)) === null ? '' : str(v));
      return { id, name: str(s?.name) || id, type: TYPES.includes(s?.type) ? s.type : 'other', offset: span(s?.offset), behind: s?.behind === true, margin: span(s?.margin), note: str(s?.note, 5000) };
    });
    const events = raw.events.map((e) => ({ id: '', title: str(e?.title), when: pick(e?.when, WHEN), date: str(e?.date), time: str(e?.time), date2: str(e?.date2), time2: str(e?.time2),
      margin: str(e?.margin), status: STATUS.includes(e?.status) ? e.status : 'assumed', who: str(e?.who), where: str(e?.where), source: ids.get(e?.source) ?? '', note: str(e?.note, 5000) }));
    const good = events.filter((e) => !Calc.problem(e)).map((e, i) => ({ ...e, id: `e${i + 1}` }));
    return { title: str(raw.title), sources, events: good, skipped: events.length - good.length };
  },
  writeCase: ({ title, sources, events }) => JSON.stringify({ format: 'case-timeline', version: 1, title, sources, events }, null, 1),

  // A table with the column names of toTable, in either language. Unknown sources are added.
  fromTable(rows, texts) {
    const [head = [], ...body] = rows, clean = (s) => String(s).trim().toLowerCase();
    const find = (key, value) => texts.some((T) => clean(T[key]) === clean(value));
    const cols = COLUMNS.map((c) => head.findIndex((h) => find('col_' + c, h)));
    if (cols[0] < 0 || cols[1] < 0) return null;
    const names = [], events = [];
    let skipped = 0;
    for (const r of body) {
      const v = Object.fromEntries(COLUMNS.map((c, i) => [c, (r[cols[i]] ?? '').trim().replace(/^'(?=[=+\-@])/, '')]));
      if (v.source && !names.includes(v.source)) names.push(v.source);
      const e = { title: v.title, date: v.date, time: v.time, date2: v.date2, time2: v.time2, margin: v.margin, who: v.who, where: v.where, note: v.note, sourceName: v.source,
        when: WHEN.find((w) => find('when_' + w, v.when)) ?? (v.date2 ? 'between' : 'at'), status: STATUS.find((s) => find('status_' + s, v.status)) ?? 'assumed' };
      for (const [d, t] of [['date', 'time'], ['date2', 'time2']]) {
        const p = Calc.parseTime(e[d], e[t]);
        if (p) e[d] = new Date(p.from).toISOString().slice(0, 10);
      }
      if (!Calc.problem(e)) events.push(e); else skipped++;
    }
    return { events, names, skipped };
  },
  toTable({ events, sources }, T, format) {
    const src = (e) => sources.find((s) => s.id === e.source);
    return [[...COLUMNS.map((c) => T['col_' + c]), T.col_corrected], ...Calc.sorted(events, sources).map((e) => [
      e.title, e.date, e.time, Calc.needsEnd(e.when) ? e.date2 : '', Calc.needsEnd(e.when) ? e.time2 : '', T['when_' + e.when], e.margin, T['status_' + e.status], e.who, e.where, src(e)?.name ?? '', e.note, format(e)])];
  },

  // ---------- times as text ----------
  day: (t, loc) => new Date(t).toLocaleDateString(loc, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }),
  clock: (t, seconds) => new Date(t).toISOString().slice(11, seconds ? 19 : 16),
  // The stretch from..to, both included: '12 mrt 2026 22:10 – 22:30'. Seconds only appear when they matter.
  range(from, to, loc, base = null) {
    const d0 = Calc.day(from, loc), d1 = Calc.day(to, loc);
    if (from % DAY === 0 && (to + SEC) % DAY === 0) return d0 === d1 ? d0 : `${d0} – ${d1}`;
    const seconds = from % MIN !== 0 || (to + SEC) % MIN !== 0;
    const a = Calc.clock(from, seconds), b = Calc.clock(to, seconds);
    return (d0 === base ? '' : d0 + ' ') + a + (d0 !== d1 ? ` – ${d1} ${b}` : a === b ? '' : ` – ${b}`);
  },
  describe(b, T, loc) {
    const fill = (key, x, y) => T[key].replace('{a}', x).replace('{b}', y);
    if (b.s0 === -Infinity) return fill('untilText', `${Calc.day(b.e1, loc)} ${Calc.clock(b.e1, (b.e1 + SEC) % MIN !== 0)}`);
    if (b.e1 === Infinity) return fill('fromText', `${Calc.day(b.s0, loc)} ${Calc.clock(b.s0, b.s0 % MIN !== 0)}`);
    if (b.moment) return Calc.range(b.s0, b.e1, loc);
    const unit = (x, y) => [0, MIN - SEC, DAY - SEC].includes(y - x);
    return fill(unit(b.s0, b.s1) && unit(b.e0, b.e1) ? 'periodText' : 'periodLoose', Calc.range(b.s0, b.s1, loc), Calc.range(b.e0, b.e1, loc, Calc.day(b.s1, loc)));
  },

  // ---------- the time axis ----------
  // Turns time into 0..1. Long empty stretches can be shortened, so that a busy hour stays readable next to an event days earlier.
  axis(ranges, shorten = true) {
    const sorted = ranges.filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b)).sort((a, b) => a[0] - b[0]);
    if (!sorted.length) return null;
    const blocks = [];
    for (const [a, b] of sorted) { const last = blocks.at(-1); if (last && a <= last[1]) last[1] = Math.max(last[1], b); else blocks.push([a, b]); }
    const gaps = blocks.slice(1).map((b, i) => ({ i, size: b[0] - blocks[i][1] })).sort((a, b) => b.size - a.size);
    const total = blocks.at(-1)[1] - blocks[0][0];
    // Cut at most half of the gaps: those much larger than all others, at the point where the sizes drop most.
    let cut = 0, best = 6, rest = total;
    if (shorten) gaps.slice(0, Math.floor(gaps.length / 2)).forEach((g, k) => {
      rest -= g.size;
      const drop = g.size / Math.max(gaps[k + 1].size, SEC);
      if (drop >= best && g.size >= rest * 0.25) { cut = k + 1; best = drop; }
    });
    const cuts = new Set(gaps.slice(0, cut).map((g) => g.i));
    const kept = total - gaps.slice(0, cut).reduce((a, g) => a + g.size, 0);
    const pad = Math.max(kept * 0.03, MIN);
    const segs = [];
    blocks.forEach(([a, b], i) => { if (i && !cuts.has(i - 1)) segs.at(-1).t1 = b + pad; else segs.push({ t0: a - pad, t1: b + pad }); });
    const long = segs.reduce((a, s) => a + s.t1 - s.t0, 0), gapU = segs.length > 1 ? Math.min(0.04, 0.3 / (segs.length - 1)) : 0, scale = (1 - gapU * (segs.length - 1)) / long;
    let u = 0;
    for (const s of segs) { s.u0 = u; u += (s.t1 - s.t0) * scale; s.u1 = u; u += gapU; }
    segs.at(-1).u1 = 1;
    return { segs, toU(t) {
      if (t <= segs[0].t0) return 0;
      for (const [i, s] of segs.entries()) {
        if (t <= s.t1) return t >= s.t0 ? s.u0 + (t - s.t0) / (s.t1 - s.t0) * (s.u1 - s.u0) : segs[i - 1].u1 + (t - segs[i - 1].t1) / (s.t0 - segs[i - 1].t1) * (s.u0 - segs[i - 1].u1);
      }
      return 1;
    } };
  },
  // Round times between a and b, at most about n of them.
  ticks(a, b, n) {
    const want = (b - a) / Math.max(n, 1);
    const step = [SEC, 5 * SEC, 10 * SEC, 15 * SEC, 30 * SEC, MIN, 2 * MIN, 5 * MIN, 10 * MIN, 15 * MIN, 30 * MIN, HOUR, 2 * HOUR, 3 * HOUR, 6 * HOUR, 12 * HOUR, DAY, 2 * DAY, 7 * DAY, 14 * DAY].find((s) => s >= want);
    const out = [];
    if (step) { for (let t = Math.ceil(a / step) * step; t <= b; t += step) out.push(t); return { step, ticks: out }; }
    const months = [1, 3, 6, 12, 24, 60, 120, 240, 600, 1200].find((m) => m * 30 * DAY >= want) ?? 12000, d = new Date(a);
    for (let m = Math.ceil((d.getUTCFullYear() * 12 + d.getUTCMonth()) / months) * months; ; m += months) {
      const t = Date.UTC(Math.floor(m / 12), m % 12);
      if (t > b) break;
      if (t >= a) out.push(t);
    }
    return { step: months * 30 * DAY, ticks: out };
  },
};
const COLUMNS = ['title', 'date', 'time', 'date2', 'time2', 'when', 'margin', 'status', 'who', 'where', 'source', 'note'];
Object.assign(globalThis, { Calc, SEC, MIN, HOUR, DAY });
