/* invest → page `buy` "ซื้ออะไรดี" (window.VGBuy): one answer per asset, computed every day. docs/verdict.json comes from tools/verdict.py (SEC filings + price).
   The rule was locked before testing (Jun 2012 – Nov 2026, filings as known on each date): 14.2 % a year vs S&P 500 14.3 %, 4 of 14 years won → FAILED,
   so single stocks never get the word "ซื้อ" here, only the index does. PASS may turn true only after a new locked test passes. Never places orders. */
(() => {
  const $ = (id) => document.getElementById(id);
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const PASS = false, usd = (v) => '$' + (+v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const WHY = { 'แพง': (r) => (r.at > 0 ? `แพง ต้องลงมาถึง ${usd(r.at)}` : 'แพง เงินสดที่เหลือไม่พอรองรับราคา'), 'หนี้มาก': (r) => (r.lev == null ? 'หนี้มากเทียบกำไร' : `หนี้ ${r.lev} เท่าของกำไร (เกิน 3)`), 'ยอดขายลด': (r) => `ยอดขายลด ${Math.abs(r.rg)}%`, 'ขาดทุน': () => 'ขาดทุน', 'คุณภาพไม่ถึง': (r) => `คะแนนงบ ${r.sc} (ต้อง 70)` };
  let AR = null, V = null, err = '', loading = false, q = '';
  const load = () => { if (V || loading) return; loading = true; fetch('verdict.json?v=' + ((window.VG && window.VG.updated) || Date.now())).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).then((j) => { V = j; err = ''; return fetch('arena.json?v=' + V.asOf).then((r) => (r.ok ? r.json() : null)).then((a) => { AR = a; }).catch(() => {}); }).catch(() => { err = 'โหลดคำตัดสินไม่ได้ ลองเปิดใหม่อีกครั้ง'; }).finally(() => { loading = false; draw(); }); };
  const stock = (s) => (window.VG && window.VG.scan ? window.VG.scan.find((r) => r.symbol === s) : null);
  /* {buy, why} for one symbol, null when the data is not loaded or the symbol is unknown */
  const get = (s) => {
    if (!V) return null; const r = V.s[s], k = stock(s), W = AR && AR.log[AR.log.length - 1];
    if (W && W.s === s && r && r.fair) return { buy: false, win: true, why: `เข้าไม่เกิน ${usd(r.at)} ขายเมื่อถึง ${usd(r.fair * 1.2)}` };
    if (!r) return k ? { buy: false, why: /การเงิน|อสังหา/.test(k.sector || '') ? 'ระบบยังตัดสินหุ้นการเงินและอสังหาฯ ไม่ได้' : 'ไม่มีงบให้ตรวจ' } : null;
    if (r.b) return PASS ? { buy: true, why: `ซื้อได้ไม่เกิน ${usd(r.at)}` } : { buy: false, ok: true, why: 'งบและราคาผ่าน แต่หุ้นกลุ่มนี้ยังไม่ชนะดัชนี' };
    return { buy: false, why: r.w.slice(0, 2).map((w) => (WHY[w] ? WHY[w](r) : w)).join(' · ') };
  };
  const tag = (g) => el('span', 'tag by-tag ' + (g.buy || g.win ? 'buy' : 'skip'), g.win ? 'ผู้ชนะ' : g.buy ? 'ซื้อ' : 'ไม่ซื้อ');
  const row = (s, g) => { const k = stock(s), b = el(k ? 'button' : 'div', 'by-r'), a = el('div'); if (k) { b.type = 'button'; b.addEventListener('click', () => document.dispatchEvent(new CustomEvent('vg:open', { detail: s }))); }
    a.append(el('b', null, s), el('span', 'by-n', k ? ` ${k.name} ${usd(k.price)}` : ''), el('small', null, g.why)); b.append(a, tag(g)); return b; };
  const drawFind = () => {
    const box = $('by-res'); if (!box) return; box.replaceChildren(); const t = q.trim().toUpperCase(); if (!t || !V) return;
    const all = (window.VG && window.VG.scan) || [], hit = all.filter((r) => r.symbol === t).concat(all.filter((r) => r.symbol !== t && (r.symbol.startsWith(t) || (t.length > 2 && r.name.toUpperCase().includes(t))))).slice(0, 5);
    if (!hit.length) { box.append(el('div', 'empty', 'ไม่พบหุ้นนี้ ระบบดูเฉพาะหุ้นใน S&P 500')); return; }
    hit.forEach((r) => { const g = get(r.symbol); if (g) box.append(row(r.symbol, g)); });
  };
  /* four-fund mix (locked 24 Dec 2026 in the owner's lab): GDE = 90 % US stocks + 90 % gold per 100 of money, AVUV = small value, MTUM = momentum, the rest S&P 500.
     1975 – Nov 2026 after costs 13.3 % vs index 12.7 % a year; 1975–99 17.1 vs 17.5 (lost); since 2000 9.8 vs 8.4; 57 % of 10-year windows won (needed 65) → not a pass, so the owner chooses. */
  const MIX = [['SPX', 'กองดัชนี S&P 500', 2 / 3, 'กองที่ถืออยู่ใช้ต่อได้ หรือ VOO'], ['GDE', 'GDE หุ้น + ทอง', 1 / 6, 'เงิน 100 ได้หุ้น 90 และทอง 90'], ['AVUV', 'AVUV หุ้นเล็กราคาถูก', 1 / 12, 'หุ้นเล็กสหรัฐที่มีกำไรและราคาไม่แพง'], ['MTUM', 'MTUM หุ้นกำลังแรง', 1 / 12, 'หุ้นใหญ่สหรัฐที่ราคาขึ้นแรง']];
  let RC = null, rl = false; const loadR = () => { if (RC || rl) return; rl = true; fetch('race.json?v=' + ((window.VG && window.VG.updated) || Date.now())).then((r) => r.json()).then((j) => { RC = j.r || {}; document.dispatchEvent(new Event('vg:mix')); }).catch(() => {}); };
  const px = (s) => (['GDE', 'AVUV', 'MTUM'].includes(s) && RC && RC[s] && RC[s].p) || null;
  const baht = (v) => Math.round(v).toLocaleString('th-TH') + ' บาท';
  /* new money goes to the fund furthest below its share; nothing is sold here */
  const plan = (X) => {
    let P = null; try { P = window.VGPort.summary(); } catch (e) { /* not ready */ } const v = (s) => (P && P.fx && P.vals && P.vals[s] ? P.vals[s] * P.fx : 0), T = X.stock + X.buy;
    const have = { GDE: v('GDE'), AVUV: v('AVUV'), MTUM: v('MTUM') }; have.SPX = X.stock - have.GDE - have.AVUV - have.MTUM; let left = X.buy;
    return MIX.map(([s, n, w, d]) => ({ s, n, w, d, have: have[s], gap: Math.max(0, w * T - have[s]), buy: 0 })).sort((a, b) => b.gap - a.gap).map((r) => { r.buy = Math.min(r.gap, left); left -= r.buy; return r; });
  };
  /* monthly tournament: docs/arena.json (tools/arena.py). Rules locked 24 Dec 2026; the replay lost to the index, so its result always sits next to the name. */
  const MON = (m, o) => new Date(m + '-01T00:00:00').toLocaleDateString('th-TH', { month: 'long', year: 'numeric', ...o });
  const drawArena = (X) => {
    const b = $('by-ar'); if (!b) return; b.replaceChildren(); if (!AR || !AR.log.length) return; const w = AR.log[AR.log.length - 1];
    b.append(el('h3', 'wn-h', `ผู้ชนะเดือน${MON(w.m)}`));
    if (!w.s) { b.append(el('p', 'pf-hint', 'เดือนนี้ไม่มีหุ้นตัวไหนรอดครบทุกด่าน เงินส่วนนี้ให้ซื้อดัชนีแทน')); return; }
    const k = stock(w.s), r = V.s[w.s] || {}, p = k ? k.price : null, at = r.at, end = `${+w.m.slice(0, 4) + 5}-${w.m.slice(5)}`;
    const t = el(k ? 'button' : 'div', 'by-win'); if (k) { t.type = 'button'; t.addEventListener('click', () => document.dispatchEvent(new CustomEvent('vg:open', { detail: w.s }))); }
    t.append(el('strong', null, w.s), el('span', null, k ? k.name : ''), el('b', null, p ? usd(p) : '')); b.append(t);
    const ln = (n, v, s) => { const d = el('div', 'by-r'), a = el('div'); a.append(el('b', null, n), el('small', null, s)); d.append(a, el('span', 'by-amt', v)); b.append(d); };
    if (at > 0) {
      ln('จุดเข้า', `ไม่เกิน ${usd(at)}`, p && p <= at ? 'ราคาตอนนี้เข้าได้' : 'ราคาตอนนี้แพงไป รอก่อน');
      ln('จุดขายทำกำไร', usd(r.fair * 1.2), `สูงกว่ามูลค่าที่คำนวณได้ (${usd(r.fair)}) 20% ปรับใหม่เมื่องบใหม่ออก`);
    } else ln('จุดเข้า', 'ไม่ซื้อ', r.w ? r.w.join(' · ') : 'ไม่มีข้อมูล');
    ln('ขายทันทีเมื่อ', 'งบพัง', `ขาดทุนทั้งปี หนี้เกิน 4 เท่าของกำไร (ตอนนี้ ${r.lev == null ? 'ไม่มีข้อมูล' : r.lev}) หรือยอดขายลดเกิน 10%`);
    ln('ถือนานสุด', '5 ปี', `ถึง${MON(end)} เช็กเดือนละครั้งพอ`);
    if (X && !X.wait && X.total) { let v = 0; try { const P = window.VGPort.summary(); v = (P.vals[w.s] || 0) * (P.fx || 0); } catch (e) { /* not ready */ } ln('ใส่เงินรวมไม่เกิน', baht(Math.max(0, X.total * 0.1 - v)), '10% ของพอร์ต ที่เหลืออยู่ในดัชนี'); }
    b.append(el('p', 'pf-hint', `ลงสนาม ${w.n[0]} ตัว → มีกำไร ${w.n[1]} → ยอดขายไม่ลด ${w.n[2]} → หนี้ไม่หนัก ${w.n[3]} → ถูกกว่ามูลค่า 25% ${w.n[4]} → คะแนนงบสูงสุด 1`));
    b.append(el('p', 'pf-hint', 'ย้อนหลัง 173 เดือน เงิน 1 บาทโตเป็น 2.97 บาท ดัชนี 3.01 บาท ผู้ชนะที่ถือครบ 3 ปีชนะดัชนี 42 ใน 100 ตัว ตัวแย่สุดลง 51% จึงใช้เป็นเงินส่วนเล็ก ไม่ใช่แกนหลัก'));
    const old = AR.log.slice(0, -1).filter((x) => x.s).reverse(); if (old.length) { const d = el('details', 'how'); d.append(el('summary', null, 'ผู้ชนะเดือนก่อน')); old.forEach((x) => { const q = stock(x.s), z = x.out ? x.out.p : q && q.price, y = el('div', 'by-r'), a = el('div'); a.append(el('b', null, x.s), el('small', null, `${MON(x.m, { month: 'short' })} · ${x.out ? 'ขาย: ' + x.out.why : 'ถืออยู่'}`)); y.append(a, el('span', 'by-amt', z ? `${z >= x.p ? '+' : ''}${((z / x.p - 1) * 100).toFixed(0)}%` : '–')); d.append(y); }); b.append(d); }
  };
  const mode = () => (window.VGPrefs ? window.VGPrefs.get('buy', {}) : {}).mode || '';
  const draw = () => {
    const box = $('by-out'); if (!box || !box.offsetParent) return; if (!V && !err) { load(); return; } loadR(); box.replaceChildren();
    const m = mode(), pk = el('div', 'by-pick'); [['four', 'สูตร 4 กอง', '13.3%', 'ปี 2543 มา ปีละ 9.8%', 'ลงลึกสุด 49%'], ['one', 'ดัชนีอย่างเดียว', '12.7%', 'ปี 2543 มา ปีละ 8.4%', 'ลงลึกสุด 50%']].forEach(([k, n, r, a, b]) => { const q = el('button'); q.type = 'button'; q.setAttribute('aria-pressed', String(k === m)); q.append(el('b', null, n), el('strong', null, r), el('span', null, 'ต่อปี ตั้งแต่ 2518'), el('span', null, a), el('span', null, b)); q.addEventListener('click', () => { window.VGPrefs.set('buy', { mode: k }); draw(); }); pk.append(q); }); box.append(pk);
    const X = window.VGMix ? window.VGMix.calc() : null, on = X && !X.wait && X.total && (X.add > 0.5 || Math.abs(X.buy) > 0.5);
    if (!m) box.append(el('p', 'pf-hint', 'เลือกแบบที่จะใช้ แล้วระบบจะบอกยอดซื้อของเดือนนี้'));
    else if (!on || X.buy <= 0.5) { const b = el('button', 'by-r'), a = el('div'); b.type = 'button'; b.addEventListener('click', () => window.VGNav && window.VGNav.go('port', 'mix')); a.append(el('b', null, on ? window.VGMix.line(X) : 'ใส่เงินของเดือนนี้'), el('small', null, on ? 'เดือนนี้ไม่ต้องซื้อหุ้นเพิ่ม' : 'กดตรงนี้เพื่อใส่ยอด แล้วกลับมาดูว่าซื้อกองไหนกี่บาท')); b.append(a); box.append(b); }
    else {
      const rs = m === 'four' ? plan(X) : [{ n: MIX[0][1], d: MIX[0][3], buy: X.buy }], now = rs.filter((r) => r.buy >= 1);
      box.append(el('h3', 'wn-h', `เดือนนี้ซื้อ ${baht(X.buy)}`)); now.forEach((r) => { const b = el('div', 'by-r'), a = el('div'); a.append(el('b', null, r.n), el('small', null, r.d + (RC && RC[r.s] && RC[r.s].y1 != null ? ` · 1 ปีล่าสุด ${RC[r.s].y1 > 0 ? '+' : ''}${RC[r.s].y1}%` : ''))); b.append(a, el('span', 'by-amt', baht(r.buy))); box.append(b); });
      if (m === 'four') { const T = X.stock + X.buy; box.append(el('p', 'pf-hint', 'หลังซื้อ: ' + MIX.map(([s]) => rs.find((r) => r.s === s)).map((r) => `${r.s === 'SPX' ? 'ดัชนีและหุ้นเดิม' : r.s} ${Math.round((r.have + r.buy) / T * 100)}% (เป้า ${Math.round(r.w * 100)}%)`).join(' · '))); }
    }
    if (m === 'four') box.append(el('p', 'pf-hint', 'ผลทดสอบของส่วนหุ้น (ไม่รวมเงินสด) หลังหักต้นทุน ไม่ใช่การรับประกัน ปี 2518–2542 สูตรนี้แพ้ดัชนี (17.1% กับ 17.5%) และชนะ 57% ของทุกช่วง 10 ปี GDE ใช้ฟิวเจอร์สทอง ถ้าหุ้นกับทองลงพร้อมกันจะลงแรงกว่าหุ้นล้วน'));
    drawArena(X);
    const st = $('by-st'); st.replaceChildren(); if (err) { st.append(el('div', 'empty', err)); return; }
    st.append(el('p', 'pf-hint', PASS ? '' : 'ทดสอบ 14 ปี หุ้นที่ระบบเลือกได้ปีละ 14.2% ดัชนีได้ 14.3% จึงยังไม่ให้ซื้อรายตัว'));
    let held = []; try { held = window.VGPort.summary().syms || []; } catch (e) { /* not ready */ }
    held.forEach((s) => { const g = get(s); if (g) st.append(row(s, g)); });
    const now = window.VG && window.VG.spyNow, L = (V.log || []).map((x) => ({ x, k: stock(x.s) })).filter(({ x, k }) => k && x.spy && now && x.d < V.asOf).map(({ x, k }) => [k.price / x.p - 1, now / x.spy - 1]), av = (i) => (L.reduce((s, v) => s + v[i], 0) / L.length * 100).toFixed(1);
    if (V.ok.length) st.append(el('p', 'pf-hint', `ผ่านงบและราคา ${V.ok.length} ตัว กำลังวัดผล: ${V.ok.join(' ')}${L.length ? ` เฉลี่ย ${av(0)}% ดัชนี ${av(1)}% ไม่รวมปันผล` : ''}`));
    st.append(el('p', 'pf-hint', `งบจาก SEC และราคาปิด ${new Date(V.asOf + 'T00:00:00').toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' })} ตรวจ ${V.n} บริษัท`)); drawFind();
  };
  const i = $('by-q'); if (i) i.addEventListener('input', () => { q = i.value; drawFind(); });
  let t = 0; const later = () => { clearTimeout(t); t = setTimeout(draw, 60); };
  ['vg:ready', 'vg:data', 'vg:view', 'vg:mix', 'vg:prefs'].forEach((k) => document.addEventListener(k, later));
  document.addEventListener('vg:ready', () => { load(); loadR(); }); window.VGBuy = { get, load, tag, draw, px, plan }; later();
})();
