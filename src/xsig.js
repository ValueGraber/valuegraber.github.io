/* invest → หาหุ้น → "ทิศทางโลกและสัญญาณเสริม" (#xs) + chip in pick rows + block in the stock sheet.
   Reads docs/signals.json (signals.py, daily; per-stock data rotates ~170 stocks a run). Six extra lights per stock that VI
   does not already cover: analysts' EPS estimate trend, rating/target changes, insider buying, money flow into the stock's
   sector (sector ETF 3 months vs SPY), the stock's own 3-month strength vs SPY, headline tone. Each light is 1 / 0 / −1 / null.
   Macro card: Fed funds, CPI y/y, 10-year, 10y−3m, unemployment (NY Fed EFFR, BLS, Yahoo). Themes: headline counts, share of all headlines vs earlier runs (`thist`). */
(() => {
  const $ = (id) => document.getElementById(id);
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const sg = (v, d = 1) => (v == null || !isFinite(v) ? '–' : (v > 0 ? '+' : '') + v.toFixed(d));
  let X = null, busy = false, err = '';
  let pane = (() => { try { return localStorage.getItem('vg-xs-pane') || 'stk'; } catch (e) { return 'stk'; } })();
  const LV = { 1: ['buy', 'ดี'], 0: ['watch', 'กลางๆ'], '-1': ['trap', 'ลบ'] };

  const secOf = (k) => X && (X.sectors || []).find((s) => s.k === k);
  const rowOf = (sym) => ((window.VG && window.VG.scan) || []).find((x) => x.symbol === sym);

  /* the six lights for one stock */
  const lights = (sym) => {
    if (!X) return null;
    const o = (X.s || {})[sym] || {}, r = rowOf(sym), L = [];
    const ev = o.ev;
    if (ev && (ev.d90 != null || ev.u30 != null)) {
      const d = ev.d90 ?? 0, u = ev.u30 ?? 0, dn = ev.d30 ?? 0;
      const lv = d >= 2 || (u >= dn + 2 && d >= 0) ? 1 : d <= -2 || (dn >= u + 2 && d <= 0) ? -1 : 0;
      L.push({ k: 'ประมาณการกำไร', lv, t: `ประมาณการกำไรปีหน้า ${ev.d90 == null ? '–' : sg(ev.d90) + '%'} ใน 90 วัน · 30 วันนี้ปรับขึ้น ${u} ราย ลง ${dn} ราย` });
    } else L.push({ k: 'ประมาณการกำไร', lv: null, t: 'ยังไม่มีข้อมูล' });
    const an = o.an;
    if (an) {
      const net = (an.u - an.d) * 2 + (an.tu - an.td);
      L.push({ k: 'นักวิเคราะห์', lv: net >= 2 ? 1 : net <= -2 ? -1 : 0, t: `60 วัน: ปรับคำแนะนำขึ้น ${an.u} ลง ${an.d} · ราคาเป้าขึ้น ${an.tu} ลง ${an.td}` });
    } else L.push({ k: 'นักวิเคราะห์', lv: null, t: 'ยังไม่มีข้อมูล' });
    const ins = o.ins;
    if (ins) {
      const lv = ins.n >= 2 || ins.bv >= 100000 ? 1 : 0;
      L.push({ k: 'คนในซื้อ', lv, t: ins.b ? `180 วัน: ผู้บริหาร/กรรมการ ${ins.n} คนซื้อในตลาด ${ins.b} ครั้ง รวม $${Math.round(ins.bv).toLocaleString('en-US')}` : `180 วัน: ไม่มีคนในซื้อ (ขาย ${ins.s} ครั้ง ซึ่งปกติ เช่น ขายหุ้นที่ได้เป็นค่าตอบแทน)` });
    } else L.push({ k: 'คนในซื้อ', lv: null, t: 'ยังไม่มีข้อมูล' });
    const sc = r && secOf(r.sector);
    if (sc && sc.rs3 != null) L.push({ k: 'เงินไหลเข้ากลุ่ม', lv: sc.rs3 >= 2 && sc.up200 ? 1 : sc.rs3 <= -3 && !sc.up200 ? -1 : 0, t: `กลุ่ม${sc.k} (${sc.etf}) 3 เดือน ${sg(sc.r3)}% เทียบ S&P 500 ${sg(sc.rs3)} จุด${sc.up200 ? ' · อยู่เหนือเส้น 200 วัน' : ' · ต่ำกว่าเส้น 200 วัน'}` });
    else L.push({ k: 'เงินไหลเข้ากลุ่ม', lv: null, t: 'ยังไม่มีข้อมูล' });
    if (o.rs3 != null) L.push({ k: 'แข็งกว่าตลาด', lv: o.rs3 >= 5 ? 1 : o.rs3 <= -10 ? -1 : 0, t: `3 เดือน${o.rs3 >= 0 ? 'ดีกว่า' : 'แย่กว่า'} S&P 500 ${Math.abs(o.rs3).toFixed(1)} จุด` });
    else L.push({ k: 'แข็งกว่าตลาด', lv: null, t: 'ยังไม่มีข้อมูล' });
    const nw = o.nw;
    if (nw && nw.n >= 2 && nw.t != null) L.push({ k: 'โทนข่าว', lv: nw.t >= 0.25 ? 1 : nw.t <= -0.25 ? -1 : 0, t: `${nw.n} ข่าวใน 14 วัน โทน ${nw.t >= 0.25 ? 'บวก' : nw.t <= -0.25 ? 'ลบ' : 'กลางๆ'} (นับคำในหัวข่าว แบบหยาบ)` });
    else L.push({ k: 'โทนข่าว', lv: null, t: nw ? `ข่าวใน 14 วันมีน้อย (${nw.n})` : 'ยังไม่มีข้อมูล' });
    return L;
  };
  const sum = (L) => { const has = L.filter((x) => x.lv != null); const g = has.filter((x) => x.lv === 1).length, b = has.filter((x) => x.lv === -1).length;
    return { g, b, n: has.length, cls: g >= 3 && b === 0 ? 'buy' : b >= 2 && b > g ? 'trap' : 'watch' }; };
  const ready = (r, s) => r && r.signal === 'น่าซื้อสะสม' && s.g >= 3 && s.b === 0;

  const chip = (sym) => {
    const L = lights(sym); if (!L) return null; const s = sum(L); if (s.n < 3) return null;
    const c = el('span', 'tag ' + s.cls, `เสริม ${s.g}/${s.n}` + (s.b ? ` ลบ ${s.b}` : ''));
    c.title = 'สัญญาณเสริมนอกจาก VI: ' + L.filter((x) => x.lv != null).map((x) => `${x.k} ${LV[x.lv][1]}`).join(' · '); return c;
  };
  const dots = (L) => { const d = el('span', 'xs-dots'); L.forEach((x) => { const i = el('i', 'xs-d ' + (x.lv == null ? 'na' : LV[x.lv][0])); i.title = `${x.k}: ${x.lv == null ? 'ไม่มีข้อมูล' : LV[x.lv][1]}`; d.append(i); }); return d; };
  const hlist = (h, box) => { (h || []).forEach((x) => { const a = el('a', 'xs-h'); a.href = x[2] || '#'; a.target = '_blank'; a.rel = 'noopener'; a.textContent = x[0]; const m = el('small', null, ` ${x[1] || ''} · ${x[3] || ''}`); const li = el('div', 'xs-hl'); li.append(a, m); box.append(li); }); };

  /* block for the stock sheet */
  const block = (sym) => {
    const L = lights(sym); if (!L) { load(); return null; }
    const s = sum(L), r = rowOf(sym), o = (X.s || {})[sym] || {};
    const g = el('div', 'group xs-blk'); g.append(el('h4', null, 'สัญญาณเสริม (นอกจาก VI)'));
    L.forEach((x) => { const kv = el('div', 'xs-li'); kv.append(el('span', 'tag ' + (x.lv == null ? 'na' : LV[x.lv][0]), x.lv == null ? '–' : LV[x.lv][1]), el('b', null, x.k), el('span', 'xs-t', x.t)); g.append(kv); });
    g.append(el('p', 'v3-verdict ' + (s.cls === 'buy' ? 'pos' : s.cls === 'trap' ? 'neg' : ''),
      ready(r, s) ? `เขียว ${s.g} จาก ${s.n} ข้อ ไม่มีข้อลบ และ VI ให้ "น่าซื้อสะสม" ทุกอย่างไปทางเดียวกัน`
        : s.cls === 'buy' ? `เขียว ${s.g} จาก ${s.n} ข้อ ไม่มีข้อลบ` : s.cls === 'trap' ? `ลบ ${s.b} ข้อ ระวังเข้าตอนนี้ รอให้ข่าว/ประมาณการนิ่งก่อน` : `ปนกัน: ดี ${s.g} ลบ ${s.b} จาก ${s.n} ข้อ`));
    if (o.nw && o.nw.h && o.nw.h.length) { g.append(el('div', 'k xs-sub', 'ข่าวล่าสุด')); hlist(o.nw.h, g); }
    if (o.at) g.append(el('p', 'pf-hint', `ข้อมูลรายตัว ณ ${o.at} (หมุนอัปเดตทีละส่วน ครบทุกตัวราว 3 วัน)`));
    return g;
  };

  /* macro: each line → lv and plain meaning */
  const macroRows = (m) => {
    const R = [];
    if (m.fed) { const d = m.fed.d6 ?? 0; R.push({ k: 'ดอกเบี้ย Fed', v: m.fed.v.toFixed(2) + '%', d: `6 เดือน ${sg(d, 2)}`, lv: d <= -0.25 ? 1 : d >= 0.25 ? -1 : 0,
      t: d <= -0.25 ? 'กำลังลดดอกเบี้ย ต้นทุนเงินถูกลง มักหนุนหุ้น' : d >= 0.25 ? 'กำลังขึ้นดอกเบี้ย กดดันราคาหุ้น' : 'ทรงตัว', at: m.fed.at }); }
    if (m.cpi) { const d = m.cpi.d6 ?? 0, v = m.cpi.v; R.push({ k: 'เงินเฟ้อ (CPI ต่อปี)', v: v.toFixed(1) + '%', d: `6 เดือน ${sg(d)}`, lv: v <= 3 && d <= 0 ? 1 : v > 4 || d >= 0.5 ? -1 : 0,
      t: v <= 3 && d <= 0 ? 'ชะลอลง เปิดทางให้ลดดอกเบี้ย' : v > 4 || d >= 0.5 ? 'เร่งขึ้น Fed อาจคงหรือขึ้นดอกเบี้ย' : 'ยังสูงกว่าเป้า 2% อยู่บ้าง', at: m.cpi.at }); }
    if (m.y10) { const d = m.y10.d3 ?? 0; R.push({ k: 'พันธบัตรสหรัฐ 10 ปี', v: m.y10.v.toFixed(2) + '%', d: `3 เดือน ${sg(d, 2)}`, lv: d <= -0.25 ? 1 : d >= 0.3 ? -1 : 0,
      t: d <= -0.25 ? 'ลดลง หุ้นเติบโตและหุ้นปันผลได้ประโยชน์' : d >= 0.3 ? 'ขึ้นเร็ว กดดันมูลค่าหุ้น โดยเฉพาะหุ้นเติบโต' : 'ทรงตัว', at: m.y10.at }); }
    if (m.curve) { const v = m.curve.v; R.push({ k: m.curve.k === '3m' ? 'ส่วนต่าง 10 ปี − 3 เดือน' : 'ส่วนต่าง 10 ปี − 2 ปี', v: sg(v, 2), d: '', lv: v < 0 ? -1 : 0,
      t: v < 0 ? 'กลับหัว: ในอดีตมักเกิดก่อนเศรษฐกิจถดถอย 6–18 เดือน' : 'ปกติ', at: m.curve.at }); }
    if (m.unemp) { const up = m.unemp.v - m.unemp.low12; R.push({ k: 'อัตราว่างงาน', v: m.unemp.v.toFixed(1) + '%', d: `ต่ำสุด 12 เดือน ${m.unemp.low12.toFixed(1)}%`, lv: up >= 0.5 ? -1 : 0,
      t: up >= 0.5 ? 'เพิ่มเร็ว สัญญาณเศรษฐกิจชะลอ' : 'ตลาดแรงงานยังไหว', at: m.unemp.at }); }
    return R;
  };

  const visible = () => { const s = $('xs'); return s && !s.classList.contains('sub-off') && $('view-scan') && !$('view-scan').hidden && document.body.dataset.tab === 'invest'; };
  const draw = () => {
    let box = $('xs-out'); if (!box) return; box.replaceChildren();
    if (!X) { box.append(el('div', 'loading', err || 'กำลังโหลด…')); return; }
    /* one line on the economy, then one pane at a time */
    const R = macroRows(X.macro || {});
    if (R.length) { const sc = R.reduce((a, x) => a + x.lv, 0);
      box.append(el('p', 'xs-verdict ' + (sc >= 2 ? 'pos' : sc <= -2 ? 'neg' : ''), 'เศรษฐกิจสหรัฐ: ' + (sc >= 2 ? 'โดยรวมเอื้อการลงทุนในหุ้น' : sc <= -2 ? 'หลายตัวชี้ไปทางลบ ทยอยซื้อช้าลงและเลือกหุ้นคุณภาพสูง' : 'กลางๆ ไม่มีแรงหนุนหรือแรงกดดันชัด'))); }
    const PANES = [['stk', 'หุ้น'], ['mac', 'เศรษฐกิจ'], ['sec', 'กลุ่ม'], ['news', 'ข่าว']];
    const seg = el('span', 'seg xs-tabs'); seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'เลือกหัวข้อ');
    PANES.forEach(([k, t]) => { const b = el('button', null, t); b.type = 'button'; b.setAttribute('aria-pressed', String(k === pane));
      b.addEventListener('click', () => { pane = k; try { localStorage.setItem('vg-xs-pane', k); } catch (e) { /* ignore */ } draw(); }); seg.append(b); });
    box.append(seg);
    const out = box; box = el('div', 'xs-pane'); out.append(box);
    /* 1. macro */
    if (R.length && pane === 'mac') {
      const t = el('div', 'xs-mac');
      R.forEach((x) => { const r = el('div', 'xs-mr'); const h = el('div', 'xs-mh'); h.append(el('span', 'tag ' + LV[x.lv][0], LV[x.lv][1]), el('b', null, x.k), el('span', 'num', x.v), el('small', null, x.d));
        r.append(h, el('div', 'xs-t', `${x.t} · ข้อมูล ${x.at}`)); t.append(r); });
      box.append(t);
    }
    /* 2. sectors */
    const S = (X.sectors || []).filter((s) => s.rs3 != null);
    if (S.length && pane === 'sec') {
      box.append(el('p', 'pf-hint', `เงินไหลเข้ากลุ่มไหน: ผลตอบแทน 3 เดือนของกองทุนแต่ละกลุ่ม เทียบ S&P 500 (${sg(X.spy && X.spy.r3)}%)`));
      const mx = Math.max(5, ...S.map((s) => Math.abs(s.rs3))), w = el('div', 'xs-sec');
      S.forEach((s) => { const r = el('div', 'xs-sr'); const bar = el('div', 'xs-bar'); const i = el('i', s.rs3 >= 0 ? 'pos' : 'neg');
        i.style.width = (Math.abs(s.rs3) / mx * 50) + '%'; if (s.rs3 >= 0) i.style.left = '50%'; else i.style.right = '50%'; bar.append(i);
        const lv = s.rs3 >= 2 && s.up200 ? 1 : s.rs3 <= -3 && !s.up200 ? -1 : 0;
        r.append(el('span', 'xs-sn', s.k), bar, el('span', 'num ' + (s.rs3 >= 0 ? 'pos' : 'neg'), sg(s.rs3)), el('span', 'tag ' + LV[lv][0], lv === 1 ? 'ไหลเข้า' : lv === -1 ? 'ไหลออก' : 'กลางๆ')); w.append(r); });
      box.append(w);
    }
    /* 3. themes */
    const T = (X.themes || []).filter((t) => t.n > 0).slice(0, 7);
    if (T.length && pane === 'news') {
      box.append(el('p', 'pf-hint', `ข่าวช่วงนี้พูดถึงเรื่องอะไร: จากหัวข่าวล่าสุด ${X.news || 0} ข่าวของหุ้นและตลาด (7 วัน) ลูกศร = สัดส่วนข่าวเทียบรอบก่อนๆ ในสองสัปดาห์`));
      T.forEach((t) => { const d = el('details', 'xs-th'); const s = el('summary');
        const tn = t.tone == null ? null : t.tone >= 0.2 ? 1 : t.tone <= -0.2 ? -1 : 0;
        s.append(el('b', null, t.th), el('span', 'num', ` ${t.n} ข่าว`), el('small', null, (t.sh != null ? ` · ${t.sh}% ของข่าวทั้งหมด` : '') + (t.tr == null ? '' : t.tr >= 0.3 ? ' ↑ พูดถึงมากขึ้น' : t.tr <= -0.3 ? ' ↓ น้อยลง' : ' ใกล้เดิม')));
        if (tn != null) s.append(el('span', 'tag ' + LV[tn][0], tn === 1 ? 'โทนบวก' : tn === -1 ? 'โทนลบ' : 'โทนกลางๆ'));
        d.append(s); hlist(t.h, d); box.append(d); });
    }
    /* 4. stocks where everything points the same way */
    if (pane === 'stk') {
    const scan = (window.VG && window.VG.scan) || [];
    const C = scan.filter((r) => r.signal === 'น่าซื้อสะสม' || r.vi >= 58).map((r) => { const L = lights(r.symbol); return { r, L, s: sum(L) }; })
      .filter((x) => x.s.n >= 3).sort((a, b) => (ready(b.r, b.s) - ready(a.r, a.s)) || (b.s.g - b.s.b) - (a.s.g - a.s.b) || b.r.vi - a.r.vi).slice(0, 8);
    box.append(el('p', 'pf-hint', 'จุดเรียงตาม: ประมาณการกำไร · นักวิเคราะห์ · คนในซื้อ · เงินไหลเข้ากลุ่ม · แข็งกว่าตลาด · ข่าว'));
    if (!C.length) box.append(el('div', 'na', 'ยังไม่มีหุ้นที่มีข้อมูลพอ'));
    const list = el('div', 'xs-top');
    C.forEach(({ r, L, s }) => { const b = el('button', 'xs-row'); b.type = 'button';
      const w = el('div', 'xs-who'); w.append(el('span', 'sym', r.symbol), el('span', 'nm', r.name));
      if (ready(r, s)) w.append(el('span', 'tag buy', 'ไปทางเดียวกัน'));
      else if (r.signal === 'น่าซื้อสะสม') w.append(el('span', 'tag watch', 'น่าซื้อสะสม'));
      b.append(w, dots(L), el('span', 'num xs-g', `${s.g}/${s.n}`), el('span', 'score ' + (r.vi >= 65 ? 'hi' : r.vi >= 50 ? 'md' : 'lo'), String(r.vi)));
      b.addEventListener('click', () => document.dispatchEvent(new CustomEvent('vg:open', { detail: r.symbol }))); list.append(b); });
    box.append(list);
    }
    box.append(el('p', 'pf-hint', `อัปเดต ${new Date(X.updated).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' })} · ราคา ณ ${X.asOf || '–'}`));
  };

  const load = async () => {
    if (X || busy) return; busy = true;
    try { const r = await fetch('signals.json?v=' + ((window.VG && window.VG.updated) || Date.now())); if (!r.ok) throw new Error(r.status); X = await r.json(); err = ''; }
    catch (e) { err = 'ยังไม่มีข้อมูลสัญญาณเสริม (ระบบจะสร้างหลังรอบอัปเดตถัดไป)'; }
    busy = false; draw(); if (X) document.dispatchEvent(new Event('vg:data'));
  };
  const setup = () => {
    document.addEventListener('vg:ready', () => setTimeout(load, 1500));
    document.addEventListener('vg:data', () => { if (X && visible()) draw(); });
    document.addEventListener('vg:view', () => { if (visible()) { if (X) draw(); else load(); } });
    setInterval(() => { if (visible() && !X && !busy && !err) load(); }, 2000);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setup); else setup();
  window.VGX = { chip, block, lights: (s) => lights(s), _sum: sum, _set: (d) => { X = d; draw(); } };
})();
