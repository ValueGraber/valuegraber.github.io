/* invest → page `mix` "แผน 70/30" (window.VGMix): one index core + cash, new money fills the short side first, sell or use old cash only
   when still more than BAND off target. decide() matches the tested rule (monthly, ±5 points). Stock value = portfolio (USD × fx) + index funds typed in.
   Settings in VGPrefs.mix {share, fund, cash, add, grow, log[{d, buy, cash}]} (synced inside money settings.app).
   HIST = US market tests: [return % a year 2008–2026, worst drop, return since 1946, worst drop], cash at the T-bill rate, before tax and fx costs.
   TOOLS = audit of the old invest tools (2026-12-24) with the rules in this repo and real costs. Never places orders. */
(() => {
  const $ = (id) => document.getElementById(id);
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const BAND = 0.05, DEF = { share: 70, fund: '', cash: '', add: '', grow: true, log: [] };
  const HIST = { 40: [5.7, -23, 7.0, -24], 50: [6.6, -29, 7.7, -30], 60: [7.5, -34, 8.5, -36], 70: [8.6, -39, 9.2, -41], 80: [9.4, -43, 9.9, -46], 100: [10.9, -52, 11.1, -55] };
  const TOOLS = [
    ['หุ้นน่าซื้อสะสม', '18 วันแรกที่บันทึก เฉลี่ย +0.4% เทียบ S&P 500 +2.7% ข้อมูลยังแค่เดือนเดียว ระบบจดผลต่อให้ในหน้าข้อมูลหุ้น'],
    ['DCA รายสัปดาห์ตามจังหวะ', 'ได้เงินน้อยกว่าซื้อเท่ากันทุกสัปดาห์ 1–12% ทั้งสองช่วงตั้งแต่ปี 2537'],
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
  const calc = () => {
    const s = get(), port = portThb(); if (port == null) return { s, wait: true };
    const stock = port + num(s.fund), cash = num(s.cash), add = num(s.add), share = s.share / 100, buy = decide(stock, cash, add, share, s.grow ? 9 : BAND), total = stock + cash + add;
    return { s, port, stock, cash, add, share, buy, total, stock2: stock + buy, cash2: cash + add - buy };
  };
  const still = (r) => Math.abs(r.buy) <= 0.5;
  const line = (r) => (r.buy < -0.5 ? `ขายหุ้น ${baht(-r.buy)}` : !still(r) ? `ซื้อหุ้น ${baht(r.buy)}` : r.add > 0.5 ? `เก็บเงินสด ${baht(r.add)}` : 'ยังไม่ต้องทำอะไร');
  const line2 = (r) => { const d = r.cash2 - r.cash; if (still(r)) return 'ยังไม่ต้องซื้อหรือขายหุ้น'; return d > 0.5 ? `เก็บเงินสดเพิ่ม ${baht(d)}` : d < -0.5 ? `ใช้เงินสดเดิม ${baht(-d)}` : 'เงินสดเท่าเดิม'; };

  const draw = () => {
    const box = $('mx-out'); if (!box) return; box.replaceChildren(); const r = calc(), s = r.s;
    $('mx-share').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.k === s.share)));
    [['mx-fund', 'fund'], ['mx-cash', 'cash'], ['mx-add', 'add']].forEach(([id, k]) => { if (document.activeElement !== $(id)) $(id).value = s[k]; }); $('mx-grow').checked = !!s.grow;
    const h = HIST[s.share]; $('mx-hist').textContent = `อดีตของหุ้นสหรัฐ ${s.share}% กับเงินสด ${100 - s.share}%: ตั้งแต่ปี 2489 ได้ปีละ ${h[2]}% และเคยลงลึกสุด ${-h[3]}% หรือ 100,000 เหลือราว ${((100 + h[3]) * 1000).toLocaleString('th-TH')} บาท (ปี 2551–2569 ปีละ ${h[0]}% ลงลึกสุด ${-h[1]}%) วิกฤตปี 2472 ลึกกว่านี้มาก ยังไม่หักภาษีและค่าแลกเงิน`;
    if (r.wait) { box.append(el('div', 'loading', 'กำลังโหลดค่าเงิน…')); return; }
    $('mx-port').textContent = 'หุ้นในพอร์ตตอนนี้ ' + baht(r.port) + ' (ดึงให้อัตโนมัติ)';
    if (!r.total) { box.append(el('div', 'empty', 'ใส่เงินสดของแผนหรือเงินใหม่เดือนนี้ แล้วระบบจะบอกยอดที่ต้องซื้อ')); return; }
    box.append(el('div', 'mx-big', line(r)), el('p', 'mx-sub', line2(r)));
    const now = r.total ? r.stock2 / r.total : 0, bar = el('div', 'mx-bar'); bar.setAttribute('role', 'img'); bar.setAttribute('aria-label', `หลังทำแล้ว หุ้น ${Math.round(now * 100)}% เป้า ${s.share}%`);
    const i = el('i'); i.style.width = now * 100 + '%'; const g = el('u'); g.style.left = s.share + '%'; bar.append(i, g); box.append(bar);
    box.append(el('p', 'pf-hint', `หลังทำแล้ว: หุ้น ${baht(r.stock2)} (${Math.round(now * 100)}%) · เงินสด ${baht(r.cash2)} · เป้าหุ้น ${s.share}% (ขีดบนแถบ)`));
    box.append(el('p', 'pf-hint', `ถ้าหุ้นลงครึ่งหนึ่ง เงินรวม ${baht(r.total)} จะเหลือ ${baht(r.stock2 / 2 + r.cash2)}`));
    if (s.grow && now > r.share + BAND) box.append(el('p', 'pf-hint', 'หุ้นยังเกินเป้า ช่วงเริ่มต้นให้เก็บเงินใหม่เป็นเงินสดไปก่อน ไม่ต้องขาย'));
    if (r.add || Math.abs(r.buy) > 0.5) { const b = el('button', 'btn-solid', 'ทำแล้ว อัปเดตเงินสดของแผน'); b.type = 'button'; b.addEventListener('click', () => {
      const d = new Date(), day = new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10), n = { ...s, cash: Math.round(r.cash2 * 100) / 100, add: '', log: [...(s.log || []), { d: day, buy: Math.round(r.buy), cash: Math.round(r.cash2) }].slice(-24) };
      put(n); $('mx-msg').textContent = r.buy ? 'บันทึกแล้ว อย่าลืมจดรายการซื้อหรือขายหุ้นในหน้าบันทึก หรือแก้ยอดกองทุน' : 'บันทึกแล้ว'; }); box.append(b); }
    const last = (s.log || []).slice(-3).reverse(); if (last.length) box.append(el('p', 'pf-hint', 'ทำล่าสุด: ' + last.map((x) => `${new Date(x.d + 'T00:00:00').toLocaleDateString('th-TH', { day: 'numeric', month: 'short' })} ${x.buy < 0 ? 'ขาย ' + baht(-x.buy) : x.buy ? 'ซื้อ ' + baht(x.buy) : 'เก็บเงินสด'}`).join(' · ')));
  };
  const setup = () => {
    if (!$('mx-out')) return;
    Object.keys(HIST).forEach((k) => { const b = el('button', null, `${k}/${100 - k}`); b.type = 'button'; b.dataset.k = k; b.addEventListener('click', () => put({ ...get(), share: +k })); $('mx-share').append(b); });
    [['mx-fund', 'fund'], ['mx-cash', 'cash'], ['mx-add', 'add']].forEach(([id, k]) => $(id).addEventListener('input', () => { const v = $(id).value; $('mx-msg').textContent = ''; put({ ...get(), [k]: v === '' || !(+v >= 0) ? '' : +v }); }));
    $('mx-grow').addEventListener('change', () => put({ ...get(), grow: $('mx-grow').checked }));
    TOOLS.forEach(([n, t]) => { const d = el('div', 'mx-t'); d.append(el('b', null, n), el('span', null, t)); $('mx-tools').append(d); });
    const old = $('mx-old'), on = localStorage.getItem('vg-oldtools') === '1'; old.textContent = on ? 'ซ่อนเครื่องมือเดิม' : 'เปิดเครื่องมือเดิมกลับมา';
    old.addEventListener('click', () => { try { localStorage.setItem('vg-oldtools', on ? '0' : '1'); } catch (e) { /* ignore */ } location.reload(); });
    ['vg:ready', 'vg:data', 'vg:view', 'vg:prefs', 'vg:mix'].forEach((e) => document.addEventListener(e, () => setTimeout(draw, 0))); draw();
  };
  window.VGMix = { decide, calc, line, line2 };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setup); else setup();
})();
