/* invest → page `buy` "ซื้ออะไรดี" (window.VGBuy): one answer per asset, computed every day. docs/verdict.json comes from tools/verdict.py (SEC filings + price).
   The rule was locked before testing (Jun 2012 – Nov 2026, filings as known on each date): 14.1 % a year vs S&P 500 14.3 %, 5 of 14 years won → FAILED,
   so single stocks never get the word "ซื้อ" here, only the index does. PASS may turn true only after a new locked test passes. Never places orders. */
(() => {
  const $ = (id) => document.getElementById(id);
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const PASS = false, usd = (v) => '$' + (+v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const WHY = { 'แพง': (r) => (r.at > 0 ? `แพง ต้องลงมาถึง ${usd(r.at)}` : 'แพง เงินสดที่เหลือไม่พอรองรับราคา'), 'หนี้มาก': (r) => (r.lev == null ? 'หนี้มากเทียบกำไร' : `หนี้ ${r.lev} เท่าของกำไร (เกิน 3)`), 'ยอดขายลด': (r) => `ยอดขายลด ${Math.abs(r.rg)}%`, 'ขาดทุน': () => 'ขาดทุน', 'คุณภาพไม่ถึง': (r) => `คะแนนงบ ${r.sc} (ต้อง 70)` };
  let V = null, err = '', loading = false, q = '';
  const load = () => { if (V || loading) return; loading = true; fetch('verdict.json?v=' + ((window.VG && window.VG.updated) || Date.now())).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).then((j) => { V = j; err = ''; }).catch(() => { err = 'โหลดคำตัดสินไม่ได้ ลองเปิดใหม่อีกครั้ง'; }).finally(() => { loading = false; draw(); }); };
  const stock = (s) => (window.VG && window.VG.scan ? window.VG.scan.find((r) => r.symbol === s) : null);
  /* {buy, why} for one symbol, null when the data is not loaded or the symbol is unknown */
  const get = (s) => {
    if (!V) return null; const r = V.s[s], k = stock(s);
    if (!r) return k ? { buy: false, why: /การเงิน|อสังหา/.test(k.sector || '') ? 'ระบบยังตัดสินหุ้นการเงินและอสังหาฯ ไม่ได้' : 'ไม่มีงบให้ตรวจ' } : null;
    if (r.b) return PASS ? { buy: true, why: `ซื้อได้ไม่เกิน ${usd(r.at)}` } : { buy: false, ok: true, why: 'งบและราคาผ่าน แต่หุ้นกลุ่มนี้ยังไม่ชนะดัชนี' };
    return { buy: false, why: r.w.slice(0, 2).map((w) => (WHY[w] ? WHY[w](r) : w)).join(' · ') };
  };
  const tag = (g) => el('span', 'tag by-tag ' + (g.buy ? 'buy' : 'skip'), g.buy ? 'ซื้อ' : 'ไม่ซื้อ');
  const row = (s, g) => { const k = stock(s), b = el(k ? 'button' : 'div', 'by-r'), a = el('div'); if (k) { b.type = 'button'; b.addEventListener('click', () => document.dispatchEvent(new CustomEvent('vg:open', { detail: s }))); }
    a.append(el('b', null, s), el('span', 'by-n', k ? ` ${k.name} ${usd(k.price)}` : ''), el('small', null, g.why)); b.append(a, tag(g)); return b; };
  const drawFind = () => {
    const box = $('by-res'); if (!box) return; box.replaceChildren(); const t = q.trim().toUpperCase(); if (!t || !V) return;
    const all = (window.VG && window.VG.scan) || [], hit = all.filter((r) => r.symbol === t).concat(all.filter((r) => r.symbol !== t && (r.symbol.startsWith(t) || (t.length > 2 && r.name.toUpperCase().includes(t))))).slice(0, 5);
    if (!hit.length) { box.append(el('div', 'empty', 'ไม่พบหุ้นนี้ ระบบดูเฉพาะหุ้นใน S&P 500')); return; }
    hit.forEach((r) => { const g = get(r.symbol); if (g) box.append(row(r.symbol, g)); });
  };
  const draw = () => {
    const box = $('by-out'); if (!box || !box.offsetParent) return; if (!V && !err) { load(); return; } box.replaceChildren(); if (err) { box.append(el('div', 'empty', err)); return; }
    const X = window.VGMix ? window.VGMix.calc() : null, on = X && !X.wait && X.total && (X.add > 0.5 || Math.abs(X.buy) > 0.5), top = el('button', 'by-r'), a = el('div'); top.type = 'button'; top.addEventListener('click', () => window.VGNav && window.VGNav.go('port', 'mix'));
    a.append(el('b', null, 'กองดัชนี S&P 500'), el('small', null, on ? window.VGMix.line(X) : 'กดใส่เงินของเดือนนี้ ระบบจะบอกยอดที่ต้องซื้อ')); top.append(a, tag({ buy: !on || X.buy > 0.5 })); box.append(top);
    const n = V.ok.length; if (PASS) V.ok.forEach((s) => box.append(row(s, get(s)))); else { const d = el('div', 'by-r'), c = el('div'); c.append(el('b', null, 'หุ้นรายตัว'), el('small', null, 'ทดสอบ 14 ปี หุ้นที่ระบบเลือกได้ปีละ 14.1% ดัชนีได้ 14.3%')); d.append(c, tag({ buy: false })); box.append(d); }
    let held = []; try { held = window.VGPort.summary().syms || []; } catch (e) { /* not ready */ }
    if (held.length) { box.append(el('h3', 'wn-h', 'หุ้นที่ถืออยู่: ซื้อเพิ่มไหม')); held.forEach((s) => { const g = get(s); if (g) box.append(row(s, g)); }); }
    if (!PASS && n) { const d = el('details', 'how'); d.append(el('summary', null, `${n} ตัวที่งบและราคาผ่านครบ (กำลังวัดผล)`)); V.ok.forEach((s) => d.append(row(s, get(s))));
      const now = window.VG && window.VG.spyNow, L = (V.log || []).map((x) => ({ x, k: stock(x.s) })).filter(({ x, k }) => k && x.spy && now && x.d < V.asOf).map(({ x, k }) => [k.price / x.p - 1, now / x.spy - 1]), m = (i) => (L.reduce((s, v) => s + v[i], 0) / L.length * 100).toFixed(1);
      d.append(el('p', 'pf-hint', L.length ? `ผลจริงตั้งแต่วันที่ระบบจด เฉลี่ย ${m(0)}% ดัชนี ${m(1)}% จาก ${L.length} ตัว ไม่รวมปันผล` : 'ระบบจดราคาวันแรกไว้แล้ว ผลจริงจะขึ้นหลังตลาดปิดวันถัดไป')); box.append(d); }
    box.append(el('p', 'pf-hint', `คิดจากงบที่ยื่น SEC และราคาปิด ${new Date(V.asOf + 'T00:00:00').toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' })} ตรวจ ${V.n} บริษัท คำนวณใหม่ทุกวันทำการ`)); drawFind();
  };
  const i = $('by-q'); if (i) i.addEventListener('input', () => { q = i.value; drawFind(); });
  let t = 0; const later = () => { clearTimeout(t); t = setTimeout(draw, 60); };
  ['vg:ready', 'vg:data', 'vg:view', 'vg:mix', 'vg:prefs'].forEach((k) => document.addEventListener(k, later));
  document.addEventListener('vg:ready', load); window.VGBuy = { get, load, tag, draw }; later();
})();
