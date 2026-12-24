/* invest → page `mix` "แผน" (window.VGMix); the inputs sit on the control panel (src/panel.js): one index core + cash, new money fills the short side first, sell or use old cash only
   when still more than BAND off target. decide() matches the tested rule (monthly, ±5 points). Stock value = portfolio (USD × fx) + index funds typed in.
   Settings in VGPrefs.mix {share, fund, fcost, cash, add, grow, log[{d, buy, cash, rec[[symbol, baht]]}]} (synced inside money settings.app).
   HIST = US market tests: [return % a year 2008–2026, worst drop, return since 1946, worst drop], cash at the T-bill rate, before tax and fx costs.
   TOOLS = audit of the old invest tools (2026-12-24) with the rules in this repo and real costs. Never places orders. */
(() => {
  const $ = (id) => document.getElementById(id);
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const BAND = 0.05, DEF = { share: 70, fund: '', fcost: '', cash: '', add: '', grow: true, log: [] };
  const HIST = { 40: [5.7, -23, 7.0, -24], 50: [6.6, -29, 7.7, -30], 60: [7.5, -34, 8.5, -36], 70: [8.6, -39, 9.2, -41], 80: [9.4, -43, 9.9, -46], 100: [10.9, -52, 11.1, -55] };
  const TOOLS = [
    ['หุ้นน่าซื้อสะสม', '18 วันแรกที่บันทึก เฉลี่ย +0.4% เทียบ S&P 500 +2.7% ข้อมูลยังแค่เดือนเดียว ระบบจดผลต่อให้ในหน้าข้อมูลหุ้น'],
    ['DCA รายสัปดาห์ตามจังหวะ', 'ได้เงินน้อยกว่าซื้อเท่ากันทุกสัปดาห์ 1–12% ทั้งสองช่วงตั้งแต่ปี 2537'],
    ['พอร์ตทองและบันทึกไม้ทอง', 'ซ่อนตามที่เจ้าของเว็บเลือก ข้อมูลที่จดไว้ยังอยู่ครบ'],
    ['จังหวะซื้อทองถือยาว', 'ได้น้อยกว่าซื้อเท่ากันทุกวันราว 0.5% ทั้งสองช่วงตั้งแต่ปี 2548'],
    ['หุ้นเทรด (เบรกและย่อ)', 'ต.ค. 2565 – ธ.ค. 2569 ได้ปีละ 4.8% ลงลึกสุด 49% เทียบ S&P 500 ปีละ 20.4%'],
    ['เทรดทอง ย่อในเทรนด์', 'ขาดทุนหลังหักสเปรด ทั้งช่วงแรกและช่วงท้าย'],
    ['เทรดทอง เบรก 20 ชม.', 'ช่วงแรกขาดทุน ช่วงท้ายบวกเล็กน้อยแต่ยังแยกจากโชคไม่ได้'],
    ['เทรดทอง คะแนน 7/7', 'ขาดทุน 4 ปีติด (2564–2567) แล้วกำไรมากปี 2568 จึงยังเชื่อไม่ได้'],
    ['BTC OI', 'ดูบวกถ้าไม่คิดต้นทุน พอหักค่าธรรมเนียมแล้วขาดทุนในช่วงท้าย'],
    ['ทอง OI', 'มีข้อมูลแค่ปีเดียว ยังตัดสินไม่ได้'],
    ['ออปชั่น', 'ไม่มีราคาย้อนหลังให้ทดสอบ และสัญญากลางๆ หนึ่งใบราคาราว 25,000 บาท'],
    ['ทิศทางโลกและสัญญาณเสริม', 'ไม่มีข้อมูลย้อนหลังให้ทดสอบ'],
  ];
  const baht = (v) => (v == null || !isFinite(v) ? '–' : (v < 0 ? '-' : '') + Math.round(Math.abs(v)).toLocaleString('th-TH') + ' บาท');
  const num = (v) => { const n = +v; return isFinite(n) && n > 0 ? n : 0; };
  const get = () => ({ ...DEF, ...(window.VGPrefs ? window.VGPrefs.get('mix', {}) : {}) });
  const put = (o) => { window.VGPrefs.set('mix', o); document.dispatchEvent(new Event('vg:mix')); };

  /* amount of stock to buy (negative = sell) */
  const decide = (stock, cash, add, share, band = BAND) => {
    const total = stock + cash + add; if (total <= 0) return 0;
    const want = share * total - stock; let buy = Math.min(Math.max(want, 0), add);
    if (Math.abs((stock + buy) / total - share) > band) buy = want;
    return buy;
  };
  const portThb = () => { let P = null; try { P = window.VGPort && window.VGPort.summary ? window.VGPort.summary() : null; } catch (e) { /* not ready */ }
    if (!P || !P.n) return 0; const usd = P.all - (P.cashOn ? P.cash : 0); return P.fx ? usd * P.fx : null; };
  /* side funds marked as bought but not yet written into the portfolio: still the owner's money, so they count as stock */
  const pending = () => { let tx = []; try { tx = window.VGPort.get().tx; } catch (e) { /* not ready */ } return (get().log || []).slice(-3).flatMap((g) => (g.rec || []).filter(([sym]) => !tx.some((t) => t.type === 'buy' && t.sym === sym && t.date >= g.d)).map(([sym, amt]) => ({ d: g.d, sym, amt }))); };
  const calc = () => {
    const s = get(), port = portThb(); if (port == null) return { s, wait: true };
    const wait = pending().reduce((a, x) => a + x.amt, 0), stock = port + num(s.fund) + wait, cash = num(s.cash), add = num(s.add), share = s.share / 100, buy = decide(stock, cash, add, share, s.grow ? 9 : BAND), total = stock + cash + add;
    return { s, port, stock, cash, add, share, buy, total, stock2: stock + buy, cash2: cash + add - buy };
  };
  const still = (r) => Math.abs(r.buy) <= 0.5;
  const line = (r) => (r.buy < -0.5 ? `ขายหุ้น ${baht(-r.buy)}` : !still(r) ? `ซื้อหุ้น ${baht(r.buy)}` : r.add > 0.5 ? `เก็บเงินสด ${baht(r.add)}` : 'ยังไม่ต้องทำอะไร');
  const line2 = (r) => { const d = r.cash2 - r.cash; if (still(r)) return 'ยังไม่ต้องซื้อหรือขายหุ้น'; return d > 0.5 ? `เก็บเงินสดเพิ่ม ${baht(d)}` : d < -0.5 ? `ใช้เงินสดเดิม ${baht(-d)}` : 'เงินสดเท่าเดิม'; };

  /* after buying: new money is spent, the index part goes into the fund box, side funds wait to be written down in the portfolio (rec). Returns the settings before, for undo. */
  const done = (r, rows) => {
    const s = r.s, d = new Date(), day = new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10), two = (v) => Math.round(v * 100) / 100, spx = rows.filter((x) => x.s === 'SPX').reduce((a, x) => a + x.buy, 0);
    put({ ...s, cash: two(r.cash2), add: '', fund: spx > 0.5 ? two(num(s.fund) + spx) : s.fund, fcost: spx > 0.5 && num(s.fcost) ? two(num(s.fcost) + spx) : s.fcost,
      log: [...(s.log || []), { d: day, buy: Math.round(r.buy), cash: Math.round(r.cash2), rec: rows.filter((x) => x.s !== 'SPX' && x.buy >= 1).map((x) => [x.s, Math.round(x.buy)]) }].slice(-24) }); return s;
  };

  /* the plan page: the whole plan in words, with this month's numbers */
  const draw = () => {
    const box = $('mx-out'); if (!box || !box.offsetParent) return; const r = calc(), s = r.s, B = window.VGBuy, U = B.ui, four = B.mode() === 'four', h = HIST[s.share]; box.replaceChildren();
    const on = !r.wait && r.total > 0, rows = on ? (four ? B.plan(r) : [{ n: 'กองดัชนี S&P 500', buy: Math.max(0, r.buy) }]).filter((x) => x.buy >= 1) : [], d2 = on ? r.cash2 - r.cash : 0;
    box.append(U.say(`ถือหุ้น ${s.share}% เงินสด ${100 - s.share}% เติมเงินเดือนละครั้ง แล้วปล่อยให้โต ไม่ต้องทายว่าตลาดจะขึ้นหรือลง`, 'by-lead'));
    const go = el('button', 'btn-line', 'ปรับแผนในแผงควบคุม'); go.type = 'button'; go.addEventListener('click', () => { window.VGNav.open('invest', 'ov'); setTimeout(() => { const n = $('cp-set'); n.scrollIntoView({ block: 'start' }); n.focus({ preventScroll: true }); }, 60); }); box.append(go);
    box.append(U.head('ทำเดือนละครั้ง 4 ขั้น'), U.steps([
      ['ใส่เงินใหม่', r.add > 0.5 ? `เดือนนี้ใส่ไว้ ${baht(r.add)}` : 'วันเงินเข้า เปิดแผงควบคุมแล้วใส่ยอดที่จะลงเดือนนี้'],
      ['ซื้อตามยอดที่บอก', rows.length ? 'เดือนนี้: ' + rows.map((x) => `${x.n} ${baht(x.buy)}`).join(' · ') : 'ซื้อก้อนที่ต่ำกว่าเป้าก่อนเสมอ ไม่ต้องรอจังหวะราคา'],
      ['เก็บเงินสดส่วนที่เหลือ', d2 > 0.5 ? `เดือนนี้เก็บ ${baht(d2)}` : d2 < -0.5 ? `เดือนนี้ใช้เงินสดเดิมของแผน ${baht(-d2)}` : 'เงินสดเป็นกันชน ไว้ใช้ตอนหุ้นตกจะได้ไม่ต้องขายหุ้น'],
      ['กด "ทำครบแล้ว" ในแผงควบคุม', 'ระบบปรับเงินสดและยอดกองให้ แล้วเตือนให้จดหุ้นที่ซื้อ'],
    ]));
    const w = s.share / 100, T = on ? r.total : 0, tb = el('table', 'by-cmp pl-t2' + (T ? '' : ' txt')), tr = (c, th) => { const q = el('tr'); c.forEach((x, k) => { const y = el(th || !k ? 'th' : 'td', null, x); if (th || !k) y.scope = th ? 'col' : 'row'; q.append(y); }); tb.append(q); }, pc = (v) => +(v * 100).toFixed(1) + '%';
    tr(['ก้อน', 'เป้า', T ? 'คิดเป็นเงิน' : 'หน้าที่'], 1); (four ? B.MIX : [['SPX', 'กองดัชนี S&P 500', 1, 'หุ้นใหญ่สหรัฐ 500 บริษัท']]).forEach(([, n, x, d]) => tr([n, pc(x * w), T ? baht(x * w * T) : d])); tr(['เงินสด', pc(1 - w), T ? baht((1 - w) * T) : 'กันชน']); box.append(U.head('เงินแบ่งไปไหน'), tb, U.say('หุ้นรายตัวนับรวมในช่องกองดัชนี'));
    const dl = el('dl', 'pl-if'), it = (a, b) => { const q = el('div'); q.append(el('dt', null, a), el('dd', null, b)); dl.append(q); };
    it('หุ้นตกแรง', `อย่าขาย ทำ 4 ขั้นเดิมต่อ เงินใหม่จะซื้อได้ถูกลง${on ? ` ถ้าหุ้นลงครึ่งหนึ่ง เงินรวมจะเหลือราว ${baht(r.stock2 / 2 + r.cash2)}` : ''}`);
    it('หุ้นขึ้นจนเกินเป้า', s.grow ? 'เก็บเงินใหม่เป็นเงินสดแทน ยังไม่ต้องขาย' : 'เก็บเงินใหม่เป็นเงินสดก่อน ถ้ายังห่างจากเป้าเกิน 5 จุด ค่อยขายส่วนเกิน');
    if (four) { it('GDE AVUV หรือ MTUM โตเกิน 1.5 เท่าของเป้า', 'ขายแค่ส่วนที่เกิน แล้วไปซื้อก้อนที่ต่ำกว่าเป้า แผงควบคุมเตือนให้เอง'); it('กองเสริมแพ้ดัชนีนาน', 'ในอดีตเคยแพ้นานสุดราว 30 ปี ถ้ารับไม่ไหว ให้หยุดเติมกองเสริม แล้วเอาเงินใหม่เข้ากองดัชนีอย่างเดียว'); }
    it('หุ้นรายตัวถึงจุดขาย', 'ขายทั้งตัวตามที่แผงควบคุมเตือน ไม่ถัวเฉลี่ยขาดทุน');
    it('ต้องใช้เงินกะทันหัน', 'ใช้เงินฉุกเฉินก่อน แล้วค่อยใช้เงินสดของแผน ขายหุ้นเป็นอย่างสุดท้าย');
    it('อีก 3 ปีต้องใช้เงิน', 'ทยอยขายปีละ 1 ใน 3 เก็บเป็นเงินสด เป็นกฎคร่าวๆ ที่ยังไม่ได้ทดสอบ');
    box.append(U.head('ถ้าเกิดเรื่องนี้ ให้ทำแบบนี้'), dl, U.head('เคยได้ผลแค่ไหน'));
    $('mx-hist').textContent = `หุ้นสหรัฐ ${s.share}% กับเงินสด ${100 - s.share}% ตั้งแต่ปี 2489 ได้ปีละ ${h[2]}% และเคยลงลึกสุด ${-h[3]}% คือเงิน 100,000 เหลือราว ${((100 + h[3]) * 1000).toLocaleString('th-TH')} บาท ช่วงปี 2551–2569 ได้ปีละ ${h[0]}% ลงลึกสุด ${-h[1]}% วิกฤตปี 2472 ลึกกว่านี้มาก ยังไม่หักภาษีและค่าแลกเงิน`;
  };
  const KS = Object.keys(HIST).map(Number);
  /* keep the inputs on the control panel in step with the settings */
  const sync = () => {
    const s = get(), e = $('mx-share'), h = HIST[s.share]; if (document.activeElement !== e) e.value = KS.indexOf(s.share); e.style.setProperty('--v', KS.indexOf(s.share) / (KS.length - 1) * 100 + '%'); e.setAttribute('aria-valuetext', `หุ้น ${s.share}% เงินสด ${100 - s.share}%`);
    $('mx-share-o').textContent = `${s.share} / ${100 - s.share}`; $('mx-share-h').textContent = `ในอดีตได้ปีละ ${h[2]}% เคยลงลึกสุด ${-h[3]}%`;
    [['mx-fund', 'fund'], ['mx-fcost', 'fcost'], ['mx-cash', 'cash'], ['mx-add', 'add']].forEach(([id, k]) => { if (document.activeElement !== $(id)) $(id).value = s[k]; }); $('mx-grow').checked = !!s.grow;
    const p = portThb(); $('mx-port').textContent = p ? `ส่วนหุ้นในพอร์ต ${baht(p)} ดึงมาให้แล้ว` : '';
  };
  const setup = () => {
    if (!$('mx-out')) return;
    $('mx-share').addEventListener('input', () => put({ ...get(), share: KS[+$('mx-share').value] }));
    [['mx-fund', 'fund'], ['mx-fcost', 'fcost'], ['mx-cash', 'cash'], ['mx-add', 'add']].forEach(([id, k]) => $(id).addEventListener('input', () => { const v = $(id).value; put({ ...get(), [k]: v === '' || !(+v >= 0) ? '' : +v }); }));
    $('mx-grow').addEventListener('change', () => put({ ...get(), grow: $('mx-grow').checked }));
    TOOLS.forEach(([n, t]) => { const d = el('div', 'mx-t'); d.append(el('b', null, n), el('span', null, t)); $('mx-tools').append(d); });
    const old = $('mx-old'), on = localStorage.getItem('vg-oldtools') === '1'; old.textContent = on ? 'ซ่อนเครื่องมือเดิม' : 'เปิดเครื่องมือเดิมกลับมา';
    old.addEventListener('click', () => { try { localStorage.setItem('vg-oldtools', on ? '0' : '1'); } catch (e) { /* ignore */ } location.reload(); });
    ['vg:ready', 'vg:data', 'vg:view', 'vg:prefs', 'vg:mix'].forEach((e) => document.addEventListener(e, () => setTimeout(() => { sync(); draw(); }, 0))); sync(); draw();
  };
  window.VGMix = { decide, calc, line, line2, get, put, done, pending, HIST };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setup); else setup();
})();
