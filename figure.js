'use strict';
// Draws the timeline as one SVG text. The screen, the exported figure and the tests all use this.
const Figure = {
  FONT: '"Segoe UI",system-ui,Helvetica,Arial,sans-serif',
  light: { bg: '#ffffff', ink: '#111417', dim: '#565e66', rule: '#d3d8dc', fact: '#1668a8', stated: '#b4540a', assumed: '#6b737b', pick: '#ffd21f', bad: '#c0182b' },
  dark: { bg: '#1b1d20', ink: '#eef0f2', dim: '#a9b1b8', rule: '#3a4046', fact: '#4a9be0', stated: '#d9772f', assumed: '#9aa3ab', pick: '#ffd21f', bad: '#ff7a85' },
  esc: (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, ''),

  // The stretch an event needs on the axis.
  extent: (b) => [Number.isFinite(b.s0) ? b.s0 : b.e1, Number.isFinite(b.e1) ? b.e1 : b.s0],
  lanes(events, group, sources, none) {
    if (group === 'none') return [{ name: '', events }];
    const map = new Map();
    for (const e of events) {
      const src = sources.find((s) => s.id === e.source)?.name;
      const keys = group === 'who' ? Calc.names(e.who) : [group === 'where' ? e.where.trim() : src].filter(Boolean);
      for (const k of keys.length ? keys : ['']) { const id = k.toLowerCase(); if (!map.has(id)) map.set(id, { name: k, events: [] }); map.get(id).events.push(e); }
    }
    const last = map.get('');
    map.delete('');
    return [...map.values(), ...(last ? [{ ...last, name: none }] : [])];
  },

  // o: events, sources, group, shorten, view [0..1, 0..1], width, picked (id), bad (Set of ids), T (texts), loc, colors, measure(text, size), title
  draw(o) {
    const { esc } = Figure, c = o.colors, T = o.T, [v0, v1] = o.view ?? [0, 1];
    const srcOf = (e) => o.sources.find((s) => s.id === e.source);
    const items = new Map(Calc.sorted(o.events, o.sources).map((e) => [e, Calc.bounds(e, srcOf(e))]));
    const axis = Calc.axis([...items.values()].map(Figure.extent), o.shorten);
    if (!axis) return null;
    const narrow = o.width < 700, left = narrow || o.group === 'none' ? 14 : 156, right = o.width - 16, W = right - left;
    const x = (t) => left + (axis.toU(t) - v0) / (v1 - v0) * W;
    const cut = (s, max, size) => { if (o.measure(s, size) <= max) return s; let n = s.length; while (n > 1 && o.measure(s.slice(0, n) + '…', size) > max) n--; return s.slice(0, n).trimEnd() + '…'; };
    const text = (px, y, s, more = '') => `<text x="${px.toFixed(1)}" y="${y.toFixed(1)}" ${more}>${esc(s)}</text>`;
    const out = [], top = o.title ? 34 : 6;
    let grid = '', y = top + 58;

    // The ruler: black and white blocks, as on the scale that is photographed next to a trace.
    let ruler = '', lastDay = '', dayEnd = -99, labelEnd = -99;
    axis.segs.forEach((s, i) => {
      const a = Math.max(x(s.t0), left), b = Math.min(x(s.t1), right);
      if (i && a > left && a < right + 1) {
        const g0 = Math.max(x(axis.segs[i - 1].t1), left), mid = (g0 + a) / 2;
        grid += `<path d="M${mid.toFixed(1)} ${top + 34}V__H__" stroke="${c.dim}" stroke-width="1.5" stroke-dasharray="2 5"/>`;
        ruler += `<path d="M${(mid - 5).toFixed(1)} ${top + 50}l4 -14M${(mid + 1).toFixed(1)} ${top + 50}l4 -14" stroke="${c.ink}" stroke-width="1.5"/>`;
      }
      if (b - a < 2) return;
      const pxPerMs = (x(s.t1) - x(s.t0)) / (s.t1 - s.t0), from = s.t0 + (a - x(s.t0)) / pxPerMs, to = s.t1 - (x(s.t1) - b) / pxPerMs;
      const { step, ticks } = Calc.ticks(from, to, (b - a) / 74);
      const edges = [a, ...ticks.map(x), b], odd = ticks.length ? Math.round(ticks[0] / step) % 2 : 0;
      edges.slice(1).forEach((e, k) => { if ((k + odd) % 2) ruler += `<rect x="${edges[k].toFixed(1)}" y="${top + 38}" width="${Math.max(e - edges[k], 0).toFixed(1)}" height="9" fill="${c.ink}"/>`; });
      ruler += `<rect x="${a.toFixed(1)}" y="${top + 38}" width="${(b - a).toFixed(1)}" height="9" fill="none" stroke="${c.ink}" stroke-width="1.2"/>`;
      (ticks.length ? ticks : [from]).forEach((t, k) => {
        const px = x(t), days = step >= DAY, day = step >= 300 * DAY ? String(new Date(t).getUTCFullYear()) : Calc.day(t, o.loc), label = days ? day : Calc.clock(t, step < MIN || !ticks.length), w = o.measure(label, 12);
        if (ticks.length) grid += `<path d="M${px.toFixed(1)} ${top + 47}V__H__" stroke="${c.rule}"/>`;
        const lx = Math.min(Math.max(px - w / 2, left), right - w);
        if (lx > labelEnd + 8) { ruler += text(lx, top + 31, label, `font-size="12" fill="${c.dim}"`); labelEnd = lx + w; }
        if (!days && (day !== lastDay || !k)) {
          const dw = o.measure(day, 12) + 4, dx = Math.min(Math.max(px - w / 2, left), right - dw);
          if (dx > dayEnd + 8) { ruler += text(dx, top + 14, day, `font-size="12" font-weight="600" fill="${c.ink}"`); dayEnd = dx + dw; }
          lastDay = day;
        }
      });
    });

    for (const lane of Figure.lanes([...items.keys()], o.group, o.sources, T.laneNone)) {
      const rows = [], y0 = y;
      if (narrow && lane.name) y += 22;
      for (const e of lane.events) {
        const b = items.get(e), [t0, t1] = Figure.extent(b);
        let a = x(t0), z = x(t1);
        const openL = b.s0 === -Infinity, openR = b.e1 === Infinity;
        if (openL) a -= 56;
        if (openR) z += 56;
        if (z < left || a > right) continue;
        const bad = o.bad?.has(e.id), label = cut(e.title, Math.min(300, W - 24), 13), w = o.measure(label, 13) + (bad ? 16 : 0);
        const ca = Math.max(a, left), cz = Math.min(z, right), lx = Math.max(left, Math.min(ca - 5, right - w));
        const span = [Math.min(lx, ca - 6), Math.max(lx + w, cz + 6)];
        let r = rows.findIndex((end) => end + 12 < span[0]);
        if (r < 0) r = rows.push(0) - 1;
        rows[r] = span[1];
        out.push({ e, b, a: ca, z: cz, lx, w, label, bad, openL, openR, y: y + r * 40 });
      }
      y += Math.max(rows.length, 1) * 40 + 10;
      if (lane.name) out.push({ lane: narrow ? text(left, y0 + 15, cut(lane.name, W, 13), `font-size="13" font-weight="600" fill="${c.ink}"`)
        : lane.name && text(14, y0 + 17, cut(lane.name, left - 30, 13), `font-size="13" font-weight="600" fill="${c.ink}"`) });
      grid += `<path d="M0 ${y - 4}H${o.width}" stroke="${c.rule}"/>`;
      y += 4;
    }

    const bar = ({ e, b, a, z, openL, openR, y: ty }) => {
      const c = e.id === o.picked ? { ...Figure.light, bg: Figure.light.pick } : o.colors; // the selected event lies on yellow, also in the dark
      const m = ty + 27, k = c[e.status], dash = e.status === 'assumed' ? ' stroke-dasharray="3 3"' : '', fill = e.status === 'fact' ? k : c.bg;
      const px = (t) => Math.min(Math.max(x(t), left), right), solid = (p, q) => `<rect x="${p.toFixed(1)}" y="${m - 5}" width="${Math.max(q - p, 3).toFixed(1)}" height="10" rx="1.5" fill="${fill}" stroke="${k}" stroke-width="2"${dash}/>`;
      const maybe = (p, q) => `<rect x="${p.toFixed(1)}" y="${m - 5}" width="${Math.max(q - p, 0).toFixed(1)}" height="10" fill="${k}" fill-opacity=".22"/><path d="M${p.toFixed(1)} ${m - 7}v14M${q.toFixed(1)} ${m - 7}v14" stroke="${k}" stroke-width="2"/><path d="M${p.toFixed(1)} ${m}H${q.toFixed(1)}" stroke="${k}" stroke-width="1.5"${dash}/>`;
      if (openL) return `<path d="M${z.toFixed(1)} ${m - 7}v14" stroke="${k}" stroke-width="2.5"/><path d="M${z.toFixed(1)} ${m}H${a.toFixed(1)}m6 -5l-6 5l6 5" fill="none" stroke="${k}" stroke-width="2"${dash}/>`;
      if (openR) return `<path d="M${a.toFixed(1)} ${m - 7}v14" stroke="${k}" stroke-width="2.5"/><path d="M${a.toFixed(1)} ${m}H${z.toFixed(1)}m-6 -5l6 5l-6 5" fill="none" stroke="${k}" stroke-width="2"${dash}/>`;
      if (b.moment) return z - a < 9 ? `<circle cx="${((a + z) / 2).toFixed(1)}" cy="${m}" r="5" fill="${fill}" stroke="${k}" stroke-width="2"${dash}/>` : maybe(a, z);
      if (b.s1 >= b.e0) return maybe(a, z);
      const p = px(b.s1), q = px(b.e0);
      return (p - a > 3 ? maybe(a, p) : '') + (z - q > 3 ? maybe(q, z) : '') + solid(p - a > 3 ? p : a, z - q > 3 ? q : z);
    };
    const height = y + 28;
    let picked = '';
    const pick = out.find((i) => i.e && i.e.id === o.picked);
    if (pick) {
      const a = pick.openL ? left : pick.a, z = pick.openR ? right : pick.z;
      picked = `<rect x="${(a - 1).toFixed(1)}" y="${top + 47}" width="${Math.max(z - a + 2, 3).toFixed(1)}" height="${y - top - 51}" fill="${c.pick}" fill-opacity=".28"/>`;
    }
    const marks = out.map((i) => i.lane ?? (() => {
      const on = i.e.id === o.picked, when = Calc.describe(i.b, T, o.loc);
      return `<g class="ev" data-id="${esc(i.e.id)}"${o.title ? '' : ` tabindex="0" role="button" aria-pressed="${on}" aria-label="${esc(`${i.e.title}, ${when}, ${T['status_' + i.e.status]}`)}"`}><title>${esc(`${i.e.title}\n${when}`)}</title>`
        + `<rect class="hit" x="${(Math.min(i.lx, i.a) - 6).toFixed(1)}" y="${i.y}" width="${(Math.max(i.lx + i.w, i.z) - Math.min(i.lx, i.a) + 12).toFixed(1)}" height="38" fill="${on ? c.pick : c.bg}" fill-opacity="${on ? 1 : 0}"/>`
        + bar(i) + (i.bad ? text(i.lx, i.y + 15, '!', `font-size="15" font-weight="700" fill="${on ? '#a00018' : c.bad}"`) : '')
        + text(i.lx + (i.bad ? 16 : 0), i.y + 15, i.label, on ? 'font-size="13" fill="#111417"' : `font-size="13" fill="${c.ink}" stroke="${c.bg}" stroke-width="4" stroke-linejoin="round" paint-order="stroke"`) + '</g>';
    })()).join('');

    // Legend
    let lx = 14, ly = height - 10, legend = '';
    const add = (mark, w, label) => { const lw = o.measure(label, 12) + w + 24; if (lx + lw > o.width && lx > 14) { lx = 14; ly += 20; } legend += mark(lx, ly - 4) + text(lx + w + 6, ly, label, `font-size="12" fill="${c.dim}"`); lx += lw; };
    for (const s of Calc.STATUS) add((px, m) => `<circle cx="${px + 6}" cy="${m}" r="5" fill="${s === 'fact' ? c[s] : c.bg}" stroke="${c[s]}" stroke-width="2"${s === 'assumed' ? ' stroke-dasharray="3 3"' : ''}/>`, 12, T['status_' + s]);
    add((px, m) => `<rect x="${px}" y="${m - 5}" width="30" height="10" fill="${c.dim}" fill-opacity=".22"/><path d="M${px} ${m - 7}v14M${px + 30} ${m - 7}v14M${px} ${m}h30" stroke="${c.dim}" stroke-width="1.5"/>`, 30, T.legendRange);
    add((px, m) => `<rect x="${px}" y="${m - 5}" width="30" height="10" fill="${c.dim}"/>`, 30, T.legendPeriod);
    if (axis.segs.length > 1) add((px, m) => `<path d="M${px} ${m + 6}l4 -13M${px + 6} ${m + 6}l4 -13" stroke="${c.ink}" stroke-width="1.5"/>`, 12, T.legendBreak);
    if (o.bad?.size) add((px, m) => text(px, m + 5, '!', `font-size="15" font-weight="700" fill="${c.bad}"`), 5, T.legendBad);
    if (o.title && o.sources.some((s) => Calc.offset(s) || Calc.parseSpan(s.margin))) add(() => '', 0, T.legendClock);
    const H = ly + 12;
    return { height: H, svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${o.width}" height="${H}" viewBox="0 0 ${o.width} ${H}" font-family="${esc(Figure.FONT)}"><rect width="${o.width}" height="${H}" fill="${c.bg}"/>`
      + (o.title ? text(14, 24, cut(o.title, o.width - 28, 18), `font-size="18" font-weight="600" fill="${c.ink}"`) : '') + grid.replaceAll('__H__', y - 4) + picked + ruler + marks + legend + '</svg>' };
  },
};
globalThis.Figure = Figure;
