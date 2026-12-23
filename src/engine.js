/* ===== Akar engine: reads a workbook, guesses its columns, and works out where a gap comes from. No page code here. ===== */
const isN = v => typeof v === 'number' && isFinite(v), mean = a => a.reduce((x, y) => x + y, 0) / a.length;

/* ---------- Excel (.xlsx) reader: zip + XML, nothing else needed ---------- */
const LIM = { file: 12e6, text: 80e6, rows: 20000, cols: 200 };
const readZip = async u8 => {
  const d = new DataView(u8.buffer, u8.byteOffset, u8.byteLength); let e = u8.length - 22; while (e >= 0 && d.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw Error('That file is damaged or is not an Excel workbook');
  const F = {}; let p = d.getUint32(e + 16, true), left = LIM.text;
  for (let i = d.getUint16(e + 10, true); i--;) { const nl = d.getUint16(p + 28, true); F[new TextDecoder().decode(u8.subarray(p + 46, p + 46 + nl))] = { m: d.getUint16(p + 10, true), n: d.getUint32(p + 20, true), o: d.getUint32(p + 42, true) }; p += 46 + nl + d.getUint16(p + 30, true) + d.getUint16(p + 32, true); }
  return async name => {
    const f = F[name]; if (!f) return ''; const s = f.o + 30 + d.getUint16(f.o + 26, true) + d.getUint16(f.o + 28, true), raw = u8.subarray(s, s + f.n); if (f.m === 0) return new TextDecoder().decode(raw);
    const ds = new DecompressionStream('deflate-raw'), w = ds.writable.getWriter(); w.write(raw).catch(() => { }); w.close().catch(() => { }); const rd = ds.readable.getReader(), dec = new TextDecoder(); let out = '';
    for (; ;) { const { done, value } = await rd.read(); if (done) break; if ((left -= value.length) < 0) { rd.cancel().catch(() => { }); throw Error('That workbook is too large to open here'); } out += dec.decode(value, { stream: true }); } return out + dec.decode();
  };
};
const unx = s => s.replace(/&(#x?[\da-f]+|\w+);/gi, (m, e) => { if (e[0] === '#') { const c = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : +e.slice(1); return c > 0 && c <= 0x10ffff ? String.fromCodePoint(c) : ''; } return { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }[e] ?? m; });
const at = (s, k) => { const m = new RegExp('(?:^|\\s)' + k + '="([^"]*)"').exec(s); return m ? unx(m[1]) : null; };
const texts = x => [...x.replace(/<rPh[\s\S]*?<\/rPh>/g, '').matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map(m => unx(m[1])).join('');
const ref = r => { const m = /^\$?([A-Z]+)\$?(\d+)$/.exec(r || ''); return m ? [+m[2] - 1, [...m[1]].reduce((s, c) => s * 26 + c.charCodeAt(0) - 64, 0) - 1] : null; };
const readXlsx = async u8 => {
  if (u8[0] === 0xD0 && u8[1] === 0xCF) throw Error('That file has a password or is an old .xls. Save it as .xlsx without a password'); const get = await readZip(u8), xml = async n => (await get(n)).replace(/<(\/?)[\w.-]+:/g, '<$1');
  const wb = await xml('xl/workbook.xml'); if (!wb) throw Error('That file is not an .xlsx workbook'); const rel = {}; for (const m of (await xml('xl/_rels/workbook.xml.rels')).matchAll(/<Relationship\s([^>]*)>/g)) rel[at(m[1], 'Id')] = at(m[1], 'Target');
  const ss = [...(await xml('xl/sharedStrings.xml')).matchAll(/<si(?:\s[^>]*)?>([\s\S]*?)<\/si>|<si\/>/g)].map(m => texts(m[1] || '')), st = await xml('xl/styles.xml'), fm = {}; for (const m of st.matchAll(/<numFmt\s([^>]*)>/g)) fm[at(m[1], 'numFmtId')] = at(m[1], 'formatCode') || '';
  const kind = [...(/<cellXfs[\s\S]*?<\/cellXfs>/.exec(st) || [''])[0].matchAll(/<xf\s([^>]*)>/g)].map(m => { const i = +at(m[1], 'numFmtId'), f = (fm[i] || '').replace(/"[^"]*"|\[[^\]]*\]|\\./g, ''); return (i >= 14 && i <= 17) || i === 22 || /[yd]/i.test(f) || /mmm/i.test(f) ? 'd' : i === 9 || i === 10 || f.includes('%') ? '%' : ''; }), off = /date1904="(1|true)"/.test(wb) ? 24107 : 25569, out = [];
  for (const m of wb.matchAll(/<sheet\s([^>]*)>/g)) {
    if (/hidden/i.test(at(m[1], 'state') || '')) continue; const t = rel[at(m[1], 'id') || at(m[1], 'r:id')] || rel[(/:id="([^"]*)"/.exec(m[1]) || [])[1]]; if (!t) continue; const x = await xml(t[0] === '/' ? t.slice(1) : 'xl/' + t), rows = [], pct = new Set(), pr = new Set(); let auto = -1;
    for (const r of x.matchAll(/<row(\s[^>]*?)?(?:\/>|>([\s\S]*?)<\/row>)/g)) {
      const ri = at(r[1] || '', 'r'); auto = ri ? ri - 1 : auto + 1; if (auto > LIM.rows + 50) throw Error(`Up to ${LIM.rows.toLocaleString('en')} rows per sheet`); const row = []; let ci = -1;
      for (const c of (r[2] || '').matchAll(/<c(\s[^>]*?)?(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const a = c[1] || '', q = ref(at(a, 'r')); ci = q ? q[1] : ci + 1; if (ci >= LIM.cols) continue; const ty = at(a, 't'), b = c[2] || '', v = (/<v(?:\s[^>]*)?>([\s\S]*?)<\/v>/.exec(b) || [])[1], k = kind[at(a, 's') || 0]; let z = null;
        if (ty === 'inlineStr') z = texts(b); else if (v != null) z = ty === 's' ? ss[+v] ?? null : ty === 'str' ? unx(v) : ty === 'b' ? (v === '1' ? 'Yes' : 'No') : ty === 'e' ? null : ty === 'd' ? v : +v;
        if (isN(z) && k === 'd' && z > 0 && z < 2958466) z = new Date(Math.round((z - off) * 864e5)).toISOString().slice(0, 10); if (isN(z) && k === '%') { pct.add(ci); pr.add(auto); } row[ci] = typeof z === 'string' ? z.trim() || null : z;
      }
      rows[auto] = row;
    }
    for (const g of x.matchAll(/<mergeCell\s([^>]*)>/g)) { const [a, b] = (at(g[1], 'ref') || '').split(':').map(ref); if (!a || !b) continue; for (let i = a[0] + 1; i <= Math.min(b[0], rows.length - 1); i++) if (rows[i]) rows[i][a[1]] = rows[a[0]]?.[a[1]] ?? null; } // a merged label counts for every row it spans
    out.push({ n: at(m[1], 'name') || 'Sheet', rows: Array.from(rows, r => Array.from(r || [], v => v ?? null)), pct: [...pct], pr: [...pr] });
  }
  if (!out.some(s => s.rows.length)) throw Error('That workbook has no data'); return out;
};
const readCsv = txt => {
  txt = txt.replace(/^\uFEFF/, ''); const h = txt.split(/\r?\n/, 1)[0], sep = [',', ';', '\t'].map(c => [h.split(c).length, c]).sort((a, b) => b[0] - a[0])[0][1], L = []; let r = [], f = '', q = false; const end = () => { r.push(f.trim() || null); f = ''; };
  for (let i = 0; i < txt.length; i++) { const c = txt[i]; if (q) { if (c !== '"') f += c; else if (txt[i + 1] === '"') { f += c; i++; } else q = false; } else if (c === '"' && !f) q = true; else if (c === sep) end(); else if (c === '\n') { end(); L.push(r.slice(0, LIM.cols)); r = []; } else if (c !== '\r') f += c; }
  if (q) throw Error('A quote mark is never closed'); if (f || r.length) { end(); L.push(r.slice(0, LIM.cols)); } if (L.length > LIM.rows + 50) throw Error(`Up to ${LIM.rows.toLocaleString('en')} rows`); return [{ n: 'Data', rows: L, pct: [] }];
};

/* ---------- reading cells ---------- */
const MN = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, mei: 5, jun: 6, jul: 7, aug: 8, agu: 8, ags: 8, sep: 9, oct: 10, okt: 10, nov: 11, dec: 12, des: 12 }, yr = y => y.length === 2 ? 2000 + +y : +y;
/* month index (year * 12 + month) per cell, or null. Day-first unless the column proves month-first. */
const toMonths = v => {
  const P = v.map(x => { x = x == null ? '' : String(x).trim(); let m; if ((m = /^(\d{4})[-\/.](\d{1,2})(?:[-\/.]\d{1,2}(?:[T ].*)?)?$/.exec(x))) return [+m[1], +m[2]]; if ((m = /^(?:\d{1,2}[ \-])?([a-z]{3,9})[ \-.'’]*(\d{4}|\d{2})$/i.exec(x)) && MN[m[1].slice(0, 3).toLowerCase()]) return [yr(m[2]), MN[m[1].slice(0, 3).toLowerCase()]]; if ((m = /^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4}|\d{2})(?:[T ].*)?$/.exec(x))) return [yr(m[3]), 0, +m[1], +m[2]]; if ((m = /^(\d{1,2})[-\/](\d{4})$/.exec(x))) return [+m[2], +m[1]]; return null; });
  const D = P.filter(p => p && p[2]), us = D.some(p => p[3] > 12) && !D.some(p => p[2] > 12); return { v: P.map(p => { if (!p) return null; const mo = p[2] ? (us ? p[2] : p[3]) : p[1]; return mo >= 1 && mo <= 12 && p[0] > 1900 && p[0] < 2200 ? p[0] * 12 + mo - 1 : null; }), unsure: D.length > 0 && !us && !D.some(p => p[2] > 12) };
};
const toNums = v => { const S = v.filter(x => typeof x === 'string'), id = S.some(x => /\d,\d{1,2}\s*%?$/.test(x) || /\d\.\d{3},\d/.test(x)); return v.map(x => { if (x == null || isN(x)) return x; let s = String(x).replace(/[\s\u00a0]|^(rp|idr|usd|\$|€)\.?/gi, ''), neg = /^\(.*\)$/.test(s), pc = s.endsWith('%'); s = s.replace(/[()%]/g, ''); s = id ? s.replace(/\./g, '').replace(',', '.') : /^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(s) ? s.replace(/,/g, '') : s; return /^-?\d*\.?\d+$/.test(s) ? (neg ? -1 : 1) * s / (pc ? 100 : 1) : NaN; }); }; // NaN = could not read
const TOT = /^(grand |sub ?)?(total|jumlah)\b/i, TG = /\b(target|budget|plan|planned|rencana|anggaran|tgt)\b/i, LOW = /cost|downtime|scrap|defect|complain|delay|\blate|biaya|keluhan|rusak|turnover|attrition|absen|overtime|lembur|accident|waste|churn|expense|return|loss|error|spend/i, AVG = /%|\brate|ratio|margin|average|avg|score|price|persen|rata|index|yield|utili|per /i;

/* ---------- months across the columns: turned into one row per month before anything else looks at the sheet ---------- */
const BARE = /^(jan(uar[iy])?|feb(r?uar[iy])?|mar(et|ch)?|apr(il)?|may|mei|jun[ei]?|jul[iy]?|aug(ust)?|agu(stus)?|ags|sept?(ember)?|o[ck]t(ober)?|nov(ember)?|de[cs](ember)?)\.?$/i, YR = /\b(?:19|20)\d\d\b/, DROP = /\b(total|jumlah|ytd|variance|var|selisih|growth|achievement|capaian|pencapaian|gap|diff|average|rata|q[1-4]|quarter|triwulan|semester)\b|^%$/i;
/* what a heading says besides the month: a = actual, t = target, x = worked out from others, m = name of the measure */
const kindOf = x => { const s = String(x ?? '').replace(/\s+/g, ' ').trim(), t = TG.test(s), a = /\b(actuals?|aktual|realisasi|realization|act)\b/i; return { k: DROP.test(s) ? 'x' : t ? 't' : 'a', said: t || a.test(s) || DROP.test(s), m: s.replace(new RegExp(TG, 'gi'), '').replace(new RegExp(a, 'gi'), '').replace(/^[\s\-\/().:,]+|[\s\-\/(.:,]+$/g, '').replace(/\(\)/g, '').trim() }; };
const isNum = x => isN(x) || (typeof x === 'string' && isN(toNums([x])[0])), noYear = s => String(s ?? '').replace(YR, '').replace(/^[\s\-\/().:,]+|[\s\-\/(.:,]+$/g, '').trim();
const unwide = (sh, file = '') => {
  const R = sh.rows, strip = x => typeof x === 'string' && !DROP.test(x) ? x.replace(new RegExp(TG, 'gi'), '').replace(/\b(actuals?|aktual|realisasi|act)\b/gi, '').replace(/^[\s\-\/().]+|[\s\-\/(.)]+$/g, '').replace(/\s+/g, ' ') : null;
  const heads = R.slice(0, 20).map(r => { const s = r.map(strip), v = toMonths(s).v; return s.map((x, i) => v[i] != null ? { y: Math.floor(v[i] / 12), m: v[i] % 12 } : x && BARE.test(x) ? { y: null, m: MN[x.slice(0, 3).toLowerCase()] - 1 } : null); });
  const cnt = heads.map(h => new Set(h.filter(Boolean).map(x => `${x.y}/${x.m}`)).size), top = Math.max(0, ...cnt); if (top < 3) return null; const hr = cnt.indexOf(top), H = heads[hr], first = H.findIndex(Boolean), width = Math.max(...R.slice(hr).map(r => r.length));
  const next = (R[hr + 1] || []).slice(first).filter(x => x != null), sub = next.length > 2 && next.filter(x => typeof x === 'string' && !isNum(x)).length / next.length > .8, body = R.slice(hr + (sub ? 2 : 1)).filter(r => r.some(x => x != null)), look = body.slice(0, 200); if (!body.length) return null;
  const fill = r => { let l = null; return Array.from({ length: width }, (_, i) => i < first ? null : (l = r?.[i] ?? l)); }, up = [1, 2].map(j => hr - j < 0 ? [] : fill(R[hr - j])), C = []; let cur = null;
  for (let i = first; i < width; i++) { // one entry per month column
    const h = R[hr][i]; if (H[i]) cur = H[i]; else if (h != null || !sub) cur = null; if (!cur) continue; const bits = [sub ? R[hr + 1][i] : null, H[i] ? String(h).replace(/[\d]/g, '') : null, ...up.map(u => u[i])], y = cur.y ?? up.map(u => YR.exec(String(u[i] ?? ''))?.[0]).find(Boolean), K = bits.map(kindOf);
    C.push({ i, mo: cur.m, y: y == null ? null : +y, k: (K.find(q => q.said) || { k: 'a' }).k, m: [K[0], K[2], K[3]].filter(Boolean).map(q => noYear(q.m)).find(Boolean) || '' });
  }
  const vals = C.flatMap(c => look.map(r => r[c.i])).filter(x => x != null); if (!vals.length || vals.filter(isNum).length / vals.length < .7) return null; // date columns in an ordinary table are not month headings
  const used = new Set(C.map(c => c.i)), gone = [], ids = [], low = x => String(x).trim().toLowerCase(); let yc = -1, kc = -1, own = null; // own: "Sales" and "Sales target" named in the same column
  for (let i = 0; i < width; i++) { if (used.has(i)) continue; const v = look.map(r => r[i]).filter(x => x != null), n = String(R[hr][i] ?? (sub ? R[hr + 1][i] : null) ?? '').trim(); if (!v.length) continue; if (/^(year|tahun)$/i.test(n) && v.every(x => /^(19|20)\d\d$/.test(x))) yc = i; else if (v.filter(isNum).length / v.length > .8 || (i > first && DROP.test(n))) gone.push(n || 'Column ' + (i + 1)); else { const K = v.map(kindOf); if (kc < 0 && K.every(q => q.said && !q.m) && K.some(q => q.k === 'a') && K.some(q => q.k === 't')) kc = i; else { if (kc < 0) { const nm = {}, mt = {}; v.forEach((x, j) => { if (K[j].k !== 't') nm[low(K[j].m)] = x; }); v.forEach((x, j) => { const a = K[j].k === 't' && K[j].m && nm[low(K[j].m)]; if (a) mt[low(x)] = a; }); if (Object.keys(mt).length) { kc = i; own = mt; } } ids.push({ i, n: n || 'Item' }); } } }
  gone.push(...C.filter(c => c.k === 'x').map(c => String((sub ? R[hr + 1][c.i] : null) ?? R[hr][c.i])));
  // months without a year: a Year column, then a title, the sheet or the file name, then this year
  const above = R.slice(0, hr).flat().filter(x => typeof x === 'string'), said = [...above, sh.n, file].map(x => YR.exec(String(x).replace(/_/g, ' '))?.[0]).find(Boolean), bare = yc < 0 && C.some(c => c.y == null), last = {};
  if (yc < 0) C.forEach(c => { if (c.y != null) return; const q = c.k + c.m, l = last[q] || { y: +(said || new Date().getFullYear()), m: -1 }; if (c.mo < l.m) l.y++; l.m = c.mo; last[q] = l; c.y = l.y; });
  const clean = s => noYear(kindOf(s).m), name = [/^(sheet|data|lembar|table|tabel)\s*\d*$/i.test(sh.n) ? '' : sh.n, ...above.reverse()].map(clean).find(s => s && s.length <= 40) || 'Value', Ms = [...new Set(C.filter(c => c.k !== 'x').map(c => c.m))]; if (!Ms.length) return null;
  // rows: an Actual row and a Target row for the same thing become one
  const J = []; let prev = null; const byKey = {}; for (const r of body) { let id = ids.map(d => own && d.i === kc ? own[low(r[kc])] ?? r[kc] ?? null : r[d.i] ?? null); if (kc < 0) { J.push({ id, r, a: r, t: null }); continue; } const k = own ? (own[low(r[kc])] ? 't' : 'a') : kindOf(r[kc]).k; if (r[kc] == null || k === 'x') continue; if (prev) id = id.map((x, j) => x ?? prev[j]); prev = id; const key = JSON.stringify([id, yc < 0 ? 0 : r[yc]]); let o = byKey[key]; if (!o || o[k]) { o = byKey[key] = { id, r, a: null, t: null }; J.push(o); } o[k] = r; }
  const slots = {}; C.forEach(c => { if (c.k === 'x') return; const q = `${c.y}/${c.mo}`, s = slots[q] ||= { y: c.y, mo: c.mo, c: {} }; ((s.c[c.m] ||= { a: [], t: [] })[c.k]).push(c.i); }); const SL = Object.values(slots).sort((p, q) => p.y * 12 + p.mo - q.y * 12 - q.mo);
  const zero = x => x == null || (isNum(x) && toNums([x])[0] === 0), idle = []; if (yc < 0) for (let z = SL.length - 1; z > 0; z--) { const v = J.flatMap(j => Object.values(SL[z].c).flatMap(q => q.a.map(i => j.a?.[i]))); if (!v.every(zero)) break; if (v.some(x => x != null)) idle.push(SL[z]); } // months not reached yet are often filled with 0
  const tg = kc >= 0 || C.some(c => c.k === 't'), out = [[...ids.map(d => d.n), 'Month', ...Ms.flatMap(m => tg ? [m || name, `${m || name} target`] : [m || name])]];
  for (const j of J) for (const s of SL) { const n = Math.max(...Object.values(s.c).map(q => Math.max(q.a.length, q.t.length))), y = yc < 0 ? s.y : +j.r[yc]; for (let d = 0; d < n; d++) { const v = Ms.flatMap(m => { const q = s.c[m] || { a: [], t: [] }, a = idle.includes(s) ? null : j.a?.[q.a[d]] ?? null, t = (kc >= 0 ? j.t?.[q.a[d]] : j.a?.[q.t[d]]) ?? null; return tg ? [a, t] : [a]; }); if (v.some(x => x != null)) out.push([...j.id, `${y}-${String(s.mo + 1).padStart(2, '0')}`, ...v]); } if (out.length > 2e5) throw Error('That sheet is too large once its months are read as rows'); }
  if (out.length < 2) return null; const P = new Set(sh.pr || []), isP = new Map(); J.forEach(j => j.id.forEach(x => { if (x == null) return; const k = String(x).slice(0, 60), p = P.has(R.indexOf(j.r)); isP.set(k, (isP.get(k) ?? true) && p); }));
  return { n: sh.n, rows: out, pct: J.every(j => P.has(R.indexOf(j.r))) ? Ms.map((_, i) => ids.length + 1 + i * (tg ? 2 : 1)) : [], pm: [...isP].filter(x => x[1]).map(x => x[0]), wide: { months: SL.length, src: body.length, gone: [...new Set(gone)].slice(0, 8), idle: idle.length, year: bare ? `${SL[0].y}` : '' , sure: !!said } };
};

/* ---------- guess what each column is ---------- */
const guess = sh => {
  const F = sh.rows.slice(0, 20).map(r => r.filter(x => typeof x === 'string').length), hr = F.indexOf(Math.max(...F, 0)), names = [], wide = Math.max(0, ...sh.rows.slice(hr).map(r => r.length)), body = sh.rows.slice(hr + 1).filter(r => r.some(x => x != null)); if (Math.max(...F, 0) < 2 || !body.length) return null;
  for (let i = 0; i < wide; i++) { const b = String(sh.rows[hr][i] ?? '').replace(/\s+/g, ' ').slice(0, 60) || 'Column ' + (i + 1); let k = b, j = 2; while (names.includes(k)) k = `${b} (${j++})`; names.push(k); }
  let date = false; const cols = names.map((n, i) => {
    const v = body.map(r => r[i] ?? null), w = v.filter(x => x != null), c = { n, role: 'skip' }; if (!w.length) return c; const mo = toMonths(v).v.filter(x => x != null).length, nu = toNums(v).filter(x => isN(x)).length, u = new Set(w.map(String)).size;
    if (!date && mo / w.length > .8) { date = true; c.role = 'date'; } else if (/^(metric|kpi|measure|indicator|indikator|metrik|uraian|akun|account|line item)s?( name)?$/i.test(n) && u <= 60 && nu / w.length < .2) c.role = 'metric'; else if (nu / w.length > .8) c.role = /^(no\.?|id|.* id|kode|code|year|tahun|month|bulan|zip)$/i.test(n) ? 'skip' : TG.test(n) ? 'target' : 'num'; else if (u > 1 && u <= 60 && u < Math.max(3, w.length * .6)) c.role = 'group'; return c;
  });
  const base = s => s.replace(TG, '').replace(/\W+/g, ' ').trim().toLowerCase(), nums = cols.map((c, i) => c.role === 'num' ? i : -1).filter(i => i >= 0);
  cols.forEach((c, i) => { if (c.role !== 'target') return; const f = nums.find(j => base(cols[j].n) === base(c.n)) ?? (nums.length === 1 ? nums[0] : nums.filter(j => j < i).pop()); if (f == null) c.role = 'num'; else c.of = f; });
  return { hr, cols, mc: {}, spread: names.filter(n => toMonths([n]).v[0] != null).length >= 3 };
};
const roleOf = (setup, r) => setup.cols.map((c, i) => c.role === r ? i : -1).filter(i => i >= 0);

/* ---------- build: rows become facts per metric ---------- */
const build = (sh, su) => {
  const body = sh.rows.slice(su.hr + 1).filter(r => r.some(x => x != null)), col = i => body.map(r => r[i] ?? null), dc = roleOf(su, 'date')[0], gc = roleOf(su, 'group').slice(0, 6), nc = roleOf(su, 'num'), kc = roleOf(su, 'metric')[0], note = { total: 0, date: 0, num: 0, blank: 0, unsure: false }; if (!nc.length) throw Error('Mark at least one column as a number to follow');
  const mo = dc == null ? null : toMonths(col(dc)); if (mo) note.unsure = mo.unsure; const G = gc.map(i => ({ n: su.cols[i].n, v: [], ix: new Map() })), M = [], mi = {}, facts = [], N = {}, T = {}; nc.forEach(i => { N[i] = toNums(col(i)); const t = su.cols.findIndex(c => c.role === 'target' && c.of === i); T[i] = t < 0 ? null : toNums(col(t)); });
  const metric = (n, pct) => { if (!(n in mi)) { const c = su.mc[n] || {}; mi[n] = M.length; M.push({ i: M.length, n, dir: c.dir || (LOW.test(n) ? -1 : 1), agg: c.agg || (pct || AVG.test(n) ? 'avg' : 'sum'), pct, tgt: false }); facts.push([]); } return mi[n]; };
  let lo = Infinity, hi = -Infinity; body.forEach((r, j) => {
    if (gc.concat(dc ?? []).some(i => TOT.test(String(r[i] ?? '')))) return note.total++; if (mo && mo.v[j] == null) return note.date++; const t = mo ? mo.v[j] : 0;
    const g = G.map((d, k) => { const s = String(r[gc[k]] ?? '(blank)').slice(0, 60); let x = d.ix.get(s); if (x == null) { x = d.v.length; d.v.push(s); d.ix.set(s, x); } return x; });
    nc.forEach(i => { const a = N[i][j], b = T[i] && T[i][j]; if (a == null) return note.blank++; if (!isN(a)) return note.num++; const n = kc == null ? su.cols[i].n : String(r[kc] ?? '').slice(0, 60); if (!n || (kc != null && i !== nc[0])) return; const m = metric(n, sh.pct.includes(i) || (kc != null && !!sh.pm?.includes(n))); if (M.length > 60) throw Error('More than 60 different metrics. Check which column holds the metric name'); if (isN(b)) M[m].tgt = true; facts[m].push({ t, g, a, b: isN(b) ? b : null }); lo = Math.min(lo, t); hi = Math.max(hi, t); });
  });
  if (!M.length) throw Error('No usable rows. Check the date and number columns'); if (hi - lo > 599) throw Error('The dates span more than 50 years. Check the date column'); facts.forEach(l => l.forEach(f => { f.t -= lo; }));
  return { M, G: G.map(({ n, v }) => ({ n, v })), facts, t0: lo, N: hi - lo + 1, dated: dc != null, note, rows: body.length, memo: {} };
};

/* ---------- nodes: "2" is metric 2; "2_0-3" is metric 2 where group 0 is value 3 ---------- */
const parseK = (B, k) => { if (!/^\d+(_\d+-\d+)*$/.test(k)) return null; const [m, ...f] = k.split('_'), F = f.map(x => x.split('-').map(Number)); return B.M[m] && F.every(([d, v]) => B.G[d]?.v[v] != null) && new Set(F.map(x => x[0])).size === F.length ? { k, m: B.M[m], f: F } : null; };
const mkK = (m, f) => [m, ...[...f].sort((a, b) => a[0] - b[0]).map(x => x.join('-'))].join('_');
const series = (B, k) => B.memo[k] || (B.memo[k] = (() => { const n = parseK(B, k), S = Array.from({ length: B.N }, () => [0, 0, 0, 0]); for (const f of B.facts[n.m.i]) if (n.f.every(([d, v]) => f.g[d] === v)) { const s = S[f.t]; s[0] += f.a; s[1]++; if (f.b != null) { s[2] += f.b; s[3]++; } } return S; })());
const span = (B, k, a, b, tgt) => { if (a < 0 || b >= B.N) return { v: null, n: 0 }; const S = series(B, k), o = tgt ? 2 : 0; let s = 0, n = 0; for (let t = a; t <= b; t++) { s += S[t][o]; n += S[t][o + 1]; } return { v: n ? (B.M[+k.split('_')[0]].agg === 'avg' ? s / n : s) : null, n }; };
/* w = { p: month, ytd, cmp: 'tgt' | 'ly' | 'prev' } */
const look = (B, k, w) => { const m = B.M[+k.split('_')[0]], a0 = w.ytd ? Math.max(0, w.p - (B.t0 + w.p) % 12) : w.p, A = span(B, k, a0, w.p), C = w.cmp === 'tgt' ? span(B, k, a0, w.p, true) : w.cmp === 'ly' ? span(B, k, a0 - 12, w.p - 12) : span(B, k, a0 - 1, w.p - 1), ok = A.v != null && C.v != null, d = ok ? m.dir * (A.v - C.v) : null, rel = ok ? d / (Math.abs(C.v) || 1) : null; return { a: A.v, c: C.v, n: A.n, d, rel, st: rel == null ? '' : rel >= -.015 ? 'on' : rel >= -.05 ? 'w' : 'off' }; };
/* where the gap comes from, by one group. share = part of all shortfalls, before any gains elsewhere are taken off */
const split = (B, k, d, w) => { const n = parseK(B, k), tot = look(B, k, w), L = B.G[d].v.map((s, v) => { const q = mkK(n.m.i, [...n.f, [d, v]]), l = look(B, q, w); return { ...l, k: q, n: s, con: l.d == null ? null : n.m.agg === 'avg' ? l.d * l.n / (tot.n || 1) : l.d }; }).filter(x => x.a != null), bad = L.reduce((s, x) => s + Math.max(0, -(x.con ?? 0)), 0); L.forEach(x => { x.share = bad ? Math.max(0, -(x.con ?? 0)) / bad : 0; }); return L.sort((a, b) => b.share - a.share || (b.con ?? 0) * -1 + (a.con ?? 0)); };
const open = (B, k) => { const n = parseK(B, k), S = B.G.map(() => new Set()); B.facts[n.m.i].forEach(f => { if (n.f.every(([d, v]) => f.g[d] === v)) f.g.forEach((v, d) => S[d].add(v)); }); return B.G.map((_, d) => d).filter(d => S[d].size > 1 && !n.f.some(x => x[0] === d)); };
/* the group that explains most: where the largest share stands furthest above an even split */
const best = (B, k, w) => { const c = `b${k}|${w.p}|${w.ytd}|${w.cmp}`; return B.memo[c] ||= { d: open(B, k).map(d => { const L = split(B, k, d, w); return [L.length ? L[0].share - 1 / L.length : -1, d]; }).sort((a, b) => b[0] - a[0])[0]?.[1] ?? null }; };
const hasData = (B, k) => series(B, k).some(s => s[1]);

/* ---------- links between metrics ---------- */
const moves = (B, i) => { const S = series(B, String(i)), avg = B.M[i].agg === 'avg', v = S.map(s => !s[1] ? null : B.M[i].tgt ? (s[3] ? (avg ? s[0] / s[1] / (s[2] / s[3] || 1) : s[0] / (s[2] || 1)) - 1 : null) : avg ? s[0] / s[1] : s[0]), base = B.M[i].tgt ? 1 : Math.abs(mean(v.filter(x => x != null))) || 1; return v.map((x, t) => t && x != null && v[t - 1] != null ? B.M[i].dir * (x - v[t - 1]) / base : null); };
const corr = (x, y, lag) => { const P = []; for (let t = lag; t < y.length; t++) if (x[t - lag] != null && y[t] != null) P.push([x[t - lag], y[t]]); if (P.length < 11) return null; const mx = mean(P.map(p => p[0])), my = mean(P.map(p => p[1])); let a = 0, b = 0, c = 0; P.forEach(([p, q]) => { a += (p - mx) * (q - my); b += (p - mx) ** 2; c += (q - my) ** 2; }); return b && c ? { r: a / Math.sqrt(b * c), slope: a / b, n: P.length } : null; };
/* pairs whose monthly moves go together more than chance allows, given how many pairs were tried. Never proof of cause. */
const suggest = B => { const V = B.M.map(m => moves(B, m.i)), out = [], tests = B.M.length * (B.M.length - 1) * 1.5, need = Math.sqrt(2 * Math.log(10 * Math.max(1, tests))); for (let i = 0; i < B.M.length; i++) for (let j = i + 1; j < B.M.length; j++) { const c = [[i, j, 0], [i, j, 1], [j, i, 1]].map(([a, b, lag]) => ({ from: a, to: b, lag, ...corr(V[a], V[b], lag) })).filter(x => x.r > .5 && Math.atanh(Math.min(.9999, x.r)) * Math.sqrt(x.n - 3) > need).sort((a, b) => b.r - a.r)[0]; if (c) out.push(c); } return out.sort((a, b) => b.r - a.r); };
const strength = (B, from, to) => { const a = moves(B, from), b = moves(B, to); return [0, 1].map(lag => ({ lag, ...corr(a, b, lag) })).filter(x => x.r != null).sort((x, y) => y.r - x.r)[0] || null; };
/* share of the effect's gap that goes away if the cause's gap is closed; null when the history cannot say */
const passes = (B, l, kc, ke, w) => { const s = strength(B, l.from, l.to), c = look(B, kc, w), e = look(B, ke, w); return !s || s.r < .3 || !(c.rel < 0) || !(e.rel < 0) ? null : Math.max(0, Math.min(1, s.slope * c.rel / e.rel)); };

/* the road from a gap down to its deepest cause: up to two splits, then a confirmed link, at most five steps */
const chain = (B, k, w, links, by = {}) => { const out = [{ k }], seen = new Set([k]); let cuts = 0; while (out.length < 6) { const c = out[out.length - 1].k, n = parseK(B, c), l = links.filter(l => l.to === n.m.i).map(l => ({ l, k: mkK(l.from, n.f) })).filter(x => !seen.has(x.k) && hasData(B, x.k) && look(B, x.k, w).rel < -.015).sort((a, b) => look(B, a.k, w).rel - look(B, b.k, w).rel)[0], d = by[c] ?? best(B, c, w).d, s = d == null ? null : split(B, c, d, w)[0]; let nx = null; if (s && s.share > 0 && !seen.has(s.k) && (cuts < 2 || !l)) { nx = { k: s.k, how: 'part', share: s.share }; cuts++; } else if (l) { nx = { k: l.k, how: 'link', l: l.l }; cuts = 0; } if (!nx || (nx.how === 'part' && cuts > 2)) break; seen.add(nx.k); out.push(nx); } return out; };
/* closing part of the last gap, carried back up the chain. Returns the gain at each step in that metric's own unit. */
const plan = (B, ch, w, close, pass) => { const g = Array(ch.length).fill(0), L = ch.map(x => look(B, x.k, w)); g[ch.length - 1] = Math.max(0, -(L[ch.length - 1].d ?? 0)) * close; for (let i = ch.length - 1; i > 0; i--) { if (ch[i].how === 'part') g[i - 1] = parseK(B, ch[i].k).m.agg === 'avg' ? g[i] * L[i].n / (L[i - 1].n || 1) : g[i]; else g[i - 1] = L[i].d < 0 && L[i - 1].d < 0 ? g[i] / -L[i].d * pass[i] * -L[i - 1].d : 0; } return g; };
