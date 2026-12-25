/* ---------- ribbon: one metric over time, point or drag to read each value. Same file in every Time Blocking app ----------
   Idea: React Bits ActivityRibbon (reactbits.dev), David Haz, MIT + Commons Clause. Plain JS, needs ribbon.css.
   ribbon({ id, label, data: [{ l: '06:00–06:30', t: '06:00', v: 12 }], ... }) returns HTML; nothing to start, the chosen point survives a redraw.
     l full label, t short axis label (optional), v number or null for a gap. Points must be in order and evenly spaced.
     unit   text after the number
     ref    { n: 'Baseline', v: [..] } second grey line; the chip then compares with it instead of the previous point
     good   1 = higher is better, 0 = lower is better, leave out = neutral
     min    lowest value of the scale (default 0, or below it when there are negative values); 'auto' = zoom in on the data
     diff   1 = chip shows the difference itself, not a percentage (use when the values are percentages or scores); a function writes it, e.g. v => v + ' points'
     loc    number language, default 'en'      vs  word before the comparison, default 'vs'
     fmt    number to text      short  number to axis text      height  px      prev  word for the previous point */
const RB = new Map();
const rbEsc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rbNice = v => { if (!(v > 0)) return 1; const o = 10 ** Math.floor(Math.log10(v)); return [1, 1.2, 1.6, 2, 2.4, 3, 4, 5, 6, 8, 10].find(s => s * o >= v * .9999) * o; };
/* smooth line that never overshoots its points; gaps (null) split it. at(f) = height of the line at fraction f, null inside a gap */
const rbLine = (vals, lo, hi, zero = 100) => {
  const y = vals.map(v => v == null ? null : 100 - (v - lo) / (hi - lo) * 100), n = y.length - 1, st = 1000 / Math.max(1, n), p = v => +v.toFixed(2), has = i => y[i] != null; let d = '', area = '';
  const g = y.map((v, i) => { if (v == null) return 0; const a = has(i - 1) ? v - y[i - 1] : null, b = has(i + 1) ? y[i + 1] - v : null; return a == null ? b ?? 0 : b == null ? a : a * b > 0 ? 2 * a * b / (a + b) : 0; });
  for (let i = 0; i <= n; i++) { if (!has(i)) continue; const s = i; let r = `M${p(i * st)} ${p(y[i])}`; while (has(i + 1)) { i++; r += `C${p((i - 2 / 3) * st)} ${p(y[i - 1] + g[i - 1] / 3)} ${p((i - 1 / 3) * st)} ${p(y[i] - g[i] / 3)} ${p(i * st)} ${p(y[i])}`; } if (!n) r += 'H1000'; else if (s === i) r += 'h.01'; d += r; area += `${r}V${p(zero)}H${p(s * st)}Z`; }
  return { d, area, at: f => { if (n < 1) return y[0]; const i = Math.min(Math.floor(f * n + 1e-9), n - 1), u = f * n - i; if (u < 1e-6) return y[i]; if (u > 1 - 1e-6) return y[i + 1]; if (!has(i) || !has(i + 1)) return null; return y[i] + (y[i + 1] - y[i]) * u * u * (3 - 2 * u) + u * (1 - u) * ((1 - u) * g[i] - u * g[i + 1]); } };
};
const rbTxt = (o, v) => v == null ? '–' : o.fmt(v);
const rbNum = (a, b) => { const same = b && a.length === b.t.length; return [...a].map((c, i) => `<b class="${b && !(same && b.t[i] === c) ? b.up ? 'rb-u' : 'rb-d' : ''}">${rbEsc(c)}</b>`).join(''); };
const rbChip = (o, i) => {
  const a = o.data[i].v, b = o.ref ? o.ref.v[i] : o.data[i - 1]?.v; if (a == null || b == null) return '';
  const df = a - b, pc = b && !o.diff ? df / Math.abs(b) * 100 : null, same = pc == null ? o.fmt(a) === o.fmt(b) : Math.abs(pc) < .05, who = o.ref ? `${o.fmt(b)} ${o.ref.n}` : `${o.fmt(b)} ${o.prev || 'before'}`;
  return `<b class="${same || o.good == null ? '' : (df > 0) === !!o.good ? 'rb-up' : 'rb-dn'}">${same ? '=' : `${df > 0 ? '▲' : '▼'} ${pc == null || Math.abs(pc) >= 1000 ? (typeof o.diff === 'function' ? o.diff : o.fmt)(Math.abs(df)) : Math.abs(pc).toLocaleString(o.loc, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '%'}`}</b><span>${rbEsc(o.vs || 'vs')} ${rbEsc(who)}</span>`;
};
const rbSay = (o, i) => `${o.data[i].l}, ${rbTxt(o, o.data[i].v)} ${o.unit || ''}${o.ref ? `, ${o.ref.n} ${rbTxt(o, o.ref.v[i])}` : ''}`;
function ribbon(o) {
  const n = o.data.length; if (!o.data.some(p => p.v != null)) return '';
  o.loc ||= 'en';
  o.fmt ||= v => v.toLocaleString(o.loc, { maximumFractionDigits: 1 });
  o.short ||= v => new Intl.NumberFormat(o.loc, { notation: 'compact', maximumFractionDigits: 1 }).format(v);
  const all = [...o.data.map(p => p.v), ...(o.ref ? o.ref.v : [])].filter(v => v != null), mn = Math.min(...all), mx = Math.max(...all);
  const auto = o.min === 'auto', pad = (mx - mn) * .15 || Math.abs(mx) * .05 || 1, min = auto ? null : o.min;
  const lo = auto ? (mn >= 0 ? Math.max(0, mn - pad) : mn - pad) : min != null ? Math.min(min, mn) : mn < 0 ? -rbNice(-mn) : 0, hi = auto ? mx + pad : mx > lo ? (lo < 0 && min == null ? (mx > 0 ? rbNice(mx) : 0) : lo + rbNice(mx - lo)) : lo + 1;
  const zero = 100 - (Math.max(lo, Math.min(hi, 0)) - lo) / (hi - lo) * 100;
  const old = RB.get(o.id), i = Math.min(old ? old.i : n - 1, n - 1), f = n > 1 ? i / (n - 1) : .5;
  const w = { o, i, f, L: rbLine(o.data.map(p => p.v), lo, hi, zero), R: o.ref && rbLine(o.ref.v, lo, hi) }; RB.set(o.id, w);
  const grid = [hi, (hi + lo) / 2, lo], k = Math.min(6, n - 1);
  const ticks = [...new Set(Array.from({ length: k + 1 }, (_, j) => Math.round(j / (k || 1) * (n - 1))))], mid = ticks[ticks.length >> 1];
  requestAnimationFrame(() => rbPlace(o.id));
  return `<div class="rb" data-rb="${rbEsc(o.id)}"${o.height ? ` style="--rb-h:${+o.height}px"` : ''}><div class="rb-h" aria-hidden="true"><div class="rb-v"><span class="rb-n"><span data-w="${rbEsc(o.data.map(p => rbTxt(o, p.v)).reduce((a, b) => b.length > a.length ? b : a))}"></span><span>${rbNum(rbTxt(o, o.data[i].v))}</span></span><span class="muted">${rbEsc(o.unit)}</span></div><span class="rb-c">${rbChip(o, i)}</span></div>
  <div class="rb-b"><div class="rb-p" role="slider" tabindex="0" aria-label="${rbEsc(o.label)}" aria-valuemin="0" aria-valuemax="${n - 1}" aria-valuenow="${i}" aria-valuetext="${rbEsc(rbSay(o, i))}" style="--x:${f * 100}%;--y:${w.L.at(f) ?? 0}%;--r:${w.R ? w.R.at(f) ?? 0 : 0}%">
    ${[0, 50, 100].map(t => `<span class="rb-g" style="top:${t}%"></span>`).join('')}${lo < 0 && hi > 0 ? `<span class="rb-g z" style="top:${zero}%"></span>` : ''}
    <svg viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="rbg-${rbEsc(o.id)}" x1="0" x2="0" y1="0" y2="100" gradientUnits="userSpaceOnUse"><stop stop-color="var(--ink)" stop-opacity=".35"/><stop offset="1" stop-color="var(--ink)" stop-opacity=".02"/></linearGradient></defs>
      ${w.R ? `<path class="rf" d="${w.R.d}"/>` : ''}<path class="off" d="${w.L.d}"/><g><path d="${w.L.area}" fill="url(#rbg-${rbEsc(o.id)})"/><path class="on" d="${w.L.d}"/></g></svg>
    <span class="rb-l"></span>${w.R ? '<span class="rb-o r"></span>' : ''}<span class="rb-o"></span>
    ${ticks.map(j => `<span class="rb-t ${[0, mid, n - 1].includes(j) ? '' : 'x'}" data-f="${n > 1 ? j / (n - 1) : .5}" style="left:${n > 1 ? j / (n - 1) * 100 : 50}%;transform:translateX(-${n > 1 ? j / (n - 1) * 100 : 50}%)" aria-hidden="true">${rbEsc(o.data[j].t || o.data[j].l)}</span>`).join('')}<span class="rb-s" aria-hidden="true">${rbEsc(o.data[i].l)}</span>
  </div><div class="rb-y" aria-hidden="true">${grid.map(v => `<span>${rbEsc(o.short(v))}</span>`).join('')}</div></div></div>`;
}
const rbEl = id => [...document.querySelectorAll('.rb')].find(e => e.dataset.rb === id)?.querySelector('.rb-p');
/* line, dot and time label at fraction w.f; axis labels step aside for the time label */
function rbPlace(id) {
  const w = RB.get(id), p = rbEl(id); if (!w || !p) return;
  p.style.setProperty('--x', w.f * 100 + '%'); [['--y', w.L, '.rb-o:not(.r)'], ['--r', w.R, '.rb-o.r']].forEach(([k, L, q]) => { if (!L) return; const y = L.at(w.f); p.querySelector(q).hidden = y == null; if (y != null) p.style.setProperty(k, y + '%'); });
  const W = p.clientWidth, s = p.querySelector('.rb-s'), sw = s.offsetWidth, x = Math.max(0, Math.min(W - sw, W * w.f - sw / 2)); s.style.transform = `translateX(${x}px)`;
  p.querySelectorAll('.rb-t').forEach(t => { const a = t.dataset.f * (W - t.offsetWidth); t.style.opacity = a < x + sw + 6 && a + t.offsetWidth > x - 6 ? 0 : 1; });
}
function rbPick(id, i) {
  const w = RB.get(id), p = rbEl(id); if (!w || !p) return; const o = w.o, n = o.data.length; i = Math.max(0, Math.min(n - 1, Math.round(i))); if (i === w.i) return;
  const root = p.closest('.rb'), was = rbTxt(o, o.data[w.i].v), up = i > w.i; w.i = i;
  root.querySelector('.rb-n').lastElementChild.innerHTML = rbNum(rbTxt(o, o.data[i].v), { t: was, up }); root.querySelector('.rb-c').innerHTML = rbChip(o, i); p.querySelector('.rb-s').textContent = o.data[i].l;
  p.setAttribute('aria-valuenow', i); p.setAttribute('aria-valuetext', rbSay(o, i));
  const from = w.f, to = i / (n - 1), t0 = performance.now(), run = w.run = (w.run || 0) + 1, ms = matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : Math.min(260, 80 + Math.abs(to - from) * 350);
  const step = now => { if (w.run !== run) return; const t = ms ? Math.max(0, Math.min(1, (now - t0) / ms)) : 1; w.f = to + (from - to) * (1 - t) ** 3; rbPlace(id); if (t < 1) requestAnimationFrame(step); };
  step(t0);
}
const rbAt = (p, e) => { const b = p.getBoundingClientRect(), id = p.closest('.rb').dataset.rb; if (b.width) rbPick(id, (e.clientX - b.left) / b.width * (RB.get(id).o.data.length - 1)); };
document.addEventListener('pointermove', e => { const p = e.target.closest?.('.rb-p'); if (p && (e.pointerType === 'mouse' || p.hasPointerCapture?.(e.pointerId))) rbAt(p, e); });
document.addEventListener('pointerdown', e => { const p = e.target.closest?.('.rb-p'); if (!p || !e.isPrimary || e.button) return; p.setPointerCapture?.(e.pointerId); p.dataset.pt = ''; p.focus({ preventScroll: true }); rbAt(p, e); });
document.addEventListener('keydown', e => { const p = e.target.closest?.('.rb-p'); if (!p || e.altKey || e.ctrlKey || e.metaKey) return; const id = p.closest('.rb').dataset.rb, w = RB.get(id), n = w.o.data.length, pg = Math.max(1, Math.floor(n / 10));
  const to = { ArrowLeft: w.i - 1, ArrowDown: w.i - 1, ArrowRight: w.i + 1, ArrowUp: w.i + 1, Home: 0, End: n - 1, PageUp: w.i + pg, PageDown: w.i - pg }[e.key]; if (to == null) return; e.preventDefault(); delete p.dataset.pt; rbPick(id, to); });
addEventListener('resize', () => document.querySelectorAll('.rb').forEach(e => rbPlace(e.dataset.rb)));
