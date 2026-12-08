/* invest → แผน DCA → "DCA รายสัปดาห์ตามจังหวะ" (#wd): a fixed weekly budget, scaled by two layers.
   Layer 1 timing this week (weekly closes from history.json + today's price): 10-week MA gap, drop from the 52-week high,
   14-week RSI → score 0–100 → ถูก / ปกติ / แพง. Layer 2 VI (CALC.scan row: signal, vi, flags) → ดี / พอใช้ / อ่อน;
   SPY uses the market's earnings yield (1 / median forward P/E) minus the 10-year yield. MULT[vi][timing] scales the
   per-stock share of the budget. Limit price = price − k × weekly σ; if not filled by Friday, buy at market.
   Back-test: same timing rule on the last ~52 weeks vs equal buys (VI held at today's grade). Settings in vg-wdca-v1 (LOCK). */
(() => {
  const $ = (id) => document.getElementById(id);
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const KEY = 'vg-wdca-v1', DEF = { amt: 50, cur: 'THB', syms: [] };
  const rd = () => { try { return { ...DEF, ...(JSON.parse(localStorage.getItem(KEY) || '{}') || {}) }; } catch (e) { return { ...DEF }; } };
  let set = rd();
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(set)); } catch (e) { /* ignore */ } document.dispatchEvent(new Event('vg:loc')); };
  const usd = (v) => (v == null || !isFinite(v) ? '–' : '$' + v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
  const money = (v) => (set.cur === 'USD' ? usd(v) : v.toLocaleString('th-TH', { maximumFractionDigits: v < 100 ? 1 : 0 }) + ' บาท');
  const pc = (v) => (v == null || !isFinite(v) ? '–' : (v > 0 ? '+' : '') + (v * 100).toFixed(1) + '%');
  let H = null, busy = false, err = '';
  const TG = ['ถูก', 'ปกติ', 'แพง'], VGR = ['ดี', 'พอใช้', 'อ่อน'];
  const MULT = [[2, 1.25, 0.75], [1.5, 1, 0.5], [0.5, 0.25, 0]];
  const TCLS = ['buy', 'watch', 'trap'], VCLS = ['buy', 'watch', 'trap'];

  /* timing score at index i of a weekly series (needs 52 points up to i) */
  const timing = (a, i) => {
    if (i < 51) return null; const p = a[i];
    let s10 = 0; for (let k = i - 9; k <= i; k++) s10 += a[k]; const d10 = p / (s10 / 10) - 1;
    let hi = 0; for (let k = i - 51; k <= i; k++) hi = Math.max(hi, a[k]); const dd = p / hi - 1;
    let up = 0, dn = 0; for (let k = i - 13; k <= i; k++) { const d = a[k] - a[k - 1]; if (d > 0) up += d; else dn -= d; }
    const rsi = dn === 0 ? 100 : 100 - 100 / (1 + up / dn);
    const sc = (d10 <= -0.05 ? 40 : d10 <= 0 ? 25 : d10 <= 0.05 ? 10 : 0) + (dd <= -0.2 ? 30 : dd <= -0.1 ? 20 : dd <= -0.05 ? 10 : 0) + (rsi < 40 ? 30 : rsi < 50 ? 20 : rsi < 60 ? 10 : 0);
    return { sc, g: sc >= 60 ? 0 : sc >= 30 ? 1 : 2, d10, dd, rsi };
  };
  const sigma = (a) => { const r = []; for (let k = Math.max(1, a.length - 52); k < a.length; k++) if (a[k - 1] > 0) r.push(Math.log(a[k] / a[k - 1])); if (r.length < 8) return 0.03; const m = r.reduce((x, y) => x + y, 0) / r.length; return Math.sqrt(r.reduce((x, y) => x + (y - m) ** 2, 0) / (r.length - 1)); };
  const median = (v) => { const s = v.filter((x) => x > 0 && x < 200).sort((a, b) => a - b); return s.length ? s[s.length >> 1] : null; };
  const viOf = (sym) => {
    if (sym === 'SPY') {
      const raw = Object.values((window.VG && window.VG.raw) || {}); const fpe = median(raw.map((x) => x.forwardPe)); const y = window.VG && window.VG.market && window.VG.market.yield10y;
      if (!fpe || y == null) return { g: 1, t: 'ไม่มีข้อมูล ใช้ระดับกลาง' };
      const gap = 100 / fpe - y; return { g: gap >= 1.5 ? 0 : gap >= 0 ? 1 : 2, t: `ผลตอบแทนกำไรตลาด ${(100 / fpe).toFixed(1)}% เทียบพันธบัตร 10 ปี ${y.toFixed(1)}%` };
    }
    const r = ((window.VG && window.VG.scan) || []).find((x) => x.symbol === sym);
    if (!r) return { g: 1, t: 'นอก S&P 500 ไม่มีคะแนน ใช้ระดับกลาง' };
    let g = r.signal === 'น่าซื้อสะสม' || r.vi >= 65 ? 0 : r.vi >= 50 ? 1 : 2; if ((r.flags || []).length && g < 2) g++;
    return { g, t: `คะแนน VI ${r.vi} · ${r.signal}` + ((r.flags || []).length ? ' · มีข้อควรระวัง' : '') };
  };
  const series = (sym) => {
    const c = sym === 'SPY' ? H.spy : H.closes[sym]; if (!c) return null;
    const a = c.filter((v) => v > 0); const p = sym === 'SPY' ? window.VG.spyNow : (window.VG.raw[sym] || {}).price;
    if (p > 0 && a.length) a[a.length - 1] = p; return a.length >= 52 ? a : null;
  };
  const backtest = (a, vg) => {
    let u0 = 0, c0 = 0, u1 = 0, c1 = 0, n = 0;
    for (let i = Math.max(51, a.length - 53); i < a.length - 1; i++) { const t = timing(a, i); if (!t) continue; const m = MULT[vg][t.g]; u0 += 1 / a[i]; c0 += 1; u1 += m / a[i]; c1 += m; n++; }
    if (!n || !u1) return null; return { n, avg0: c0 / u0, avg1: c1 / u1, spend: c1 / c0 };
  };
  const weekStart = () => { const n = new Date(); const d = new Date(n.getFullYear(), n.getMonth(), n.getDate() - ((n.getDay() + 6) % 7)); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const boughtWk = () => { const s = weekStart(), m = {}; const db = window.VGPort && window.VGPort.get(); ((db && db.tx) || []).forEach((t) => { if (t.type === 'buy' && t.date >= s) m[t.sym] = (m[t.sym] || 0) + t.shares * t.price; }); return m; };
  const symList = () => {
    if (set.syms.length) return set.syms;
    const db = window.VGPort && window.VGPort.get(); const held = new Set(); ((db && db.tx) || []).forEach((t) => { if (t.type === 'buy' && t.sym) held.add(t.sym); });
    const l = [...held].filter((s) => H.closes[s]).slice(0, 6); return l.length ? l : ['SPY'];
  };

  const compute = () => {
    const syms = symList(), share = (+set.amt || 0) / syms.length, fx = window.VG && window.VG.fx, bw = boughtWk();
    return syms.map((s) => {
      const a = series(s); const vi = viOf(s); if (!a) return { s, miss: true, vi };
      const t = timing(a, a.length - 1), m = MULT[vi.g][t.g], p = a[a.length - 1], sg = sigma(a);
      const k = t.g === 0 ? 0 : t.g === 1 ? 0.5 : 1; const lim = p * (1 - k * sg);
      const amt = share * m, amtUsd = set.cur === 'USD' ? amt : fx ? amt / fx : null;
      return { s, p, t, vi, m, amt, amtUsd, lim, k, sg, bt: backtest(a, vi.g), bought: bw[s] || 0 };
    });
  };

  const matrix = (rows) => {
    const tb = el('table', 'wd-mx'); const h = el('tr'); h.append(el('th', null, 'VI \\ จังหวะ')); TG.forEach((x) => h.append(el('th', null, x))); tb.append(h);
    VGR.forEach((v, i) => { const tr = el('tr'); tr.append(el('th', null, v)); MULT[i].forEach((m, j) => { const td = el('td', rows.some((r) => !r.miss && r.vi.g === i && r.t.g === j) ? 'on' : null, '×' + m); tr.append(td); }); tb.append(tr); });
    return tb;
  };
  const card = (r) => {
    const c = el('div', 'wd-card'); const top = el('div', 'wd-top');
    const sym = el('span', 'sym', r.s); if (r.s !== 'SPY') sym.addEventListener('click', () => document.dispatchEvent(new CustomEvent('vg:open', { detail: r.s })));
    const x = el('button', 'btn-line wd-x', 'เอาออก'); x.type = 'button'; x.addEventListener('click', () => { set.syms = symList().filter((s) => s !== r.s); keep(); draw(); document.dispatchEvent(new Event('vg:data')); });
    top.append(sym, r.s === 'SPY' ? el('small', 'sub', 'S&P 500 ทั้งตลาด (VOO/IVV ขึ้นลงเท่ากันเป็น %)') : el('small', 'sub', ''), x); c.append(top);
    if (r.miss) { c.append(el('div', 'pf-hint', 'ยังไม่มีราคาย้อนหลังพอ (ต้องมีอย่างน้อย 52 สัปดาห์)')); return c; }
    const tags = el('div', 'dca-st');
    tags.append(el('span', 'tag ' + TCLS[r.t.g], 'จังหวะ ' + TG[r.t.g] + ' ' + r.t.sc), el('span', 'tag ' + VCLS[r.vi.g], 'VI ' + VGR[r.vi.g]), el('b', 'wd-m', '×' + r.m));
    c.append(tags);
    c.append(el('small', 'wd-why', `ห่างเส้น 10 สัปดาห์ ${pc(r.t.d10)} · ต่ำกว่าจุดสูงสุด 1 ปี ${pc(r.t.dd)} · RSI รายสัปดาห์ ${r.t.rsi.toFixed(0)} · ${r.vi.t}`));
    const buy = el('div', 'wd-buy');
    if (r.bought) buy.append(el('span', 'tag buy', '✓ สัปดาห์นี้ซื้อแล้ว'), el('small', null, usd(r.bought)));
    else if (r.m === 0) buy.append(el('span', 'tag skip', 'สัปดาห์นี้ข้าม'), el('small', null, 'VI อ่อนและราคาแพง เก็บเงินไว้ก่อน'));
    else {
      buy.append(el('b', 'wd-amt', 'ซื้อ ' + money(r.amt)), el('small', null, (set.cur === 'THB' && r.amtUsd ? '≈ ' + usd(r.amtUsd) + ' · ' : '') + (r.k === 0 ? `ซื้อได้เลยที่ราว ${usd(r.p)}` : `ตั้ง limit ${usd(r.lim)} (${pc(r.lim / r.p - 1)}) ถ้าไม่ได้ถึงศุกร์ ซื้อราคาตลาด`)));
    }
    c.append(buy);
    if (r.bt) c.append(el('small', 'wd-bt ' + (r.bt.avg1 <= r.bt.avg0 ? 'pos' : 'neg'), `ย้อนหลัง ${r.bt.n} สัปดาห์: ต้นทุนเฉลี่ย ${pc(r.bt.avg1 / r.bt.avg0 - 1)} เทียบซื้อเท่ากันทุกสัปดาห์ · ใช้เงิน ${(r.bt.spend * 100).toFixed(0)}% ของแบบเท่ากัน`));
    return c;
  };
  const draw = () => {
    const box = $('wd-out'); if (!box) return; box.replaceChildren();
    if (err) { box.append(el('div', 'empty', err)); return; }
    if (!H || !window.VG || !window.VG.raw) { box.append(el('div', 'loading', 'กำลังโหลด…')); return; }
    const rows = compute(), ok = rows.filter((r) => !r.miss), tot = ok.reduce((a, r) => a + (r.bought ? 0 : r.amt), 0);
    box.append(el('p', 'wd-sum', `สัปดาห์นี้ (เริ่ม ${new Date(weekStart() + 'T00:00').toLocaleDateString('th-TH', { day: 'numeric', month: 'short' })}) ควรซื้อรวม ${money(tot)} จากงบปกติ ${money(+set.amt || 0)}` + (tot > (+set.amt || 0) ? ' ส่วนที่เกินใช้เงินที่เก็บไว้จากสัปดาห์ที่ราคาแพง' : '')));
    rows.forEach((r) => box.append(card(r)));
    const md = el('details', 'wd-mxd'); md.append(el('summary', null, 'ตารางตัวคูณ (ช่องที่ไฮไลต์ = สัปดาห์นี้)'), matrix(rows)); box.append(md);
  };
  const visible = () => { const s = $('wd'); return s && !s.classList.contains('sub-off') && $('view-scan') && !$('view-scan').hidden && document.body.dataset.tab === 'invest'; };
  /* small tag for the picks list: this week's timing × VI multiplier (null until history.json is loaded) */
  const chip = (sym) => {
    if (!H) return null;
    const a = series(sym); if (!a) return null; const t = timing(a, a.length - 1), vi = viOf(sym), m = MULT[vi.g][t.g];
    const c = el('span', 'tag ' + TCLS[t.g], `จังหวะ${TG[t.g]} ×${m}` + (symList().includes(sym) && set.syms.length ? ' · ใน DCA' : ''));
    c.title = 'จังหวะราคาสัปดาห์นี้ × ความน่าซื้อ VI = ตัวคูณ DCA รายสัปดาห์'; return c;
  };
  const addSym = (s) => { const l = symList(); if (!l.includes(s)) { set.syms = [...l, s]; keep(); } draw(); if (window.VGNav) window.VGNav.open('invest', 'find'); setTimeout(() => { const x = $('wd'); if (x) x.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 300); };
  const load = async () => {
    if (H || busy) return; busy = true;
    try { const r = await fetch('history.json?v=' + ((window.VG && window.VG.updated) || Date.now())); if (!r.ok) throw new Error(r.status); H = await r.json(); } catch (e) { err = 'โหลดราคาย้อนหลังไม่สำเร็จ ลองเปิดใหม่อีกครั้ง'; }
    busy = false; draw(); if (H) document.dispatchEvent(new Event('vg:data'));
  };
  const fill = () => {
    const a = $('wd-amt'); if (a && document.activeElement !== a) a.value = set.amt;
    document.querySelectorAll('#wd-cur button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === set.cur)));
  };
  const setup = () => {
    if (!$('wd-out')) return; fill();
    $('wd-amt').addEventListener('change', () => { const v = +$('wd-amt').value; if (v >= 0) { set.amt = v; keep(); draw(); } else fill(); });
    document.querySelectorAll('#wd-cur button').forEach((b) => b.addEventListener('click', () => { set.cur = b.dataset.v; keep(); fill(); draw(); }));
    const add = () => { const i = $('wd-sym'); const s = i.value.trim().toUpperCase().replace(/^(VOO|IVV|SPLG)$/, 'SPY'); if (!s) return;
      if (s !== 'SPY' && !(H && H.closes[s])) { $('wd-msg').textContent = `ไม่พบ ${s} ในรายการหุ้น S&P 500 ของระบบ`; return; }
      const l = symList(); if (!l.includes(s)) set.syms = [...l, s]; else set.syms = l; i.value = ''; $('wd-msg').textContent = ''; keep(); draw(); document.dispatchEvent(new Event('vg:data')); };
    $('wd-add').addEventListener('click', add); $('wd-sym').addEventListener('keydown', (e) => { if (e.key === 'Enter') add(); });
    document.addEventListener('vg:locin', () => { set = rd(); fill(); if (H) draw(); });
    document.addEventListener('vg:ready', () => { if (H) draw(); });
    document.addEventListener('vg:data', () => { if (H && visible()) draw(); });
    setInterval(() => { if (visible() && !H) load(); }, 1500);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setup); else setup();
  window.VGWdca = { chip, add: (s) => { if (H && (H.closes[s] || s === 'SPY')) addSym(s); }, has: (s) => !!H && set.syms.length > 0 && symList().includes(s), _compute: () => (H ? compute() : null), _timing: timing };
})();
