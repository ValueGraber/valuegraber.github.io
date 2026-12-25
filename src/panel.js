/* invest → page `ov` "แผงควบคุม" (window.VGPanel): every number and setting of the investments on one page.
   Reads VGMix (plan, cash, new money), VGPort (holdings, profit), VGBuy + VGLists (this month's picks, exits), VGWin (projection), VG.market.
   The inputs mx-* and wn-* on this page are wired in mix.js and win.js. View settings: VGPrefs.panel {sort, cur, drop}. Never places orders. */
(() => {
  const $ = (id) => document.getElementById(id), B = window.VGBuy, { el, usd, baht, say, mon } = B.ui;
  const prefs = () => ({ sort: 'val', cur: 'thb', drop: 30, ...(window.VGPrefs ? window.VGPrefs.get('panel', {}) : {}) });
  const set = (o) => { window.VGPrefs.set('panel', { ...prefs(), ...o }); draw(); };
  const n0 = (v) => Math.round(Math.abs(v)).toLocaleString('th-TH'), sgn = (v) => (v > 0.5 ? '+' : v < -0.5 ? '−' : '') + n0(v);
  const pct = (v, d = 1) => (v == null || !isFinite(v) ? '–' : (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v * 100).toFixed(d) + '%'), share = (v) => (v * 100).toFixed(v < 0.1 ? 1 : 0) + '%';
  const tone = (v) => (v > 0.5 ? 'pos' : v < -0.5 ? 'neg' : ''), num = (v) => (isFinite(+v) && +v > 0 ? +v : 0);
  const btn = (c, t, f) => { const b = el('button', c, t); b.type = 'button'; b.addEventListener('click', f); return b; };
  const go = (p, f) => window.VGNav && window.VGNav.open('invest', p, f);
  const dTH = (d, o) => new Date(d + 'T00:00:00').toLocaleDateString('th-TH', o || { day: 'numeric', month: 'short' });
  const FUND = { VOO: 1, SPY: 1, IVV: 1, SPLG: 1, VTI: 1, VT: 1 }, SIDE = { GDE: 1, AVUV: 1, MTUM: 1 };

  /* everything the sections need, computed once per draw */
  const model = () => {
    let P = null; try { P = window.VGPort.summary(); } catch (e) { /* not ready */ }
    const X = window.VGMix.calc(), s = X.s, fx = (P && P.fx) || (window.VG && window.VG.fx) || null; if (X.wait || !P) return { wait: true, X, P };
    const L = P.list || [], th = (v) => (fx ? v * fx : 0), fund = num(s.fund), usdCash = P.cashOn && fx ? P.cash * fx : 0, all = X.stock + X.cash + Math.max(0, usdCash);
    const sum = (f) => L.filter(f).reduce((a, x) => a + th(x.value), 0), fpl = fund && num(s.fcost) ? fund - num(s.fcost) : null;
    const parts = [['กองดัชนี', fund + sum((x) => FUND[x.sym]), 'var(--accent)'], ['กองเสริม', sum((x) => SIDE[x.sym]), 'var(--foil)', 'GDE AVUV MTUM'], ['หุ้นรายตัว', sum((x) => !FUND[x.sym] && !SIDE[x.sym] && !x.crypto), 'color-mix(in srgb, var(--accent) 48%, var(--surface))'], ['คริปโต', sum((x) => x.crypto), 'var(--ochre)'], ['ซื้อแล้ว รอจดเข้าพอร์ต', window.VGMix.pending().reduce((a, x) => a + x.amt, 0), 'var(--jade)'], ['เงินสดของแผน', X.cash, 'color-mix(in srgb, var(--ink-3) 60%, var(--surface))'], ['เงินสดดอลลาร์ในพอร์ต', Math.max(0, usdCash), 'color-mix(in srgb, var(--ink-3) 30%, var(--surface))', 'ไม่นับในแผน']].filter((x) => x[1] > 0.5);
    return { X, P, s, fx, L, th, fund, fpl, all, parts, open: th(P.pl) + (fpl || 0), sold: th(P.realized), div: th(P.divNet), cost: th(P.cost) + (fpl != null ? num(s.fcost) : 0) };
  };

  /* ---------- top band ---------- */
  const cell = (k, v, unit, h, c) => { const d = el('div'), b = el('div', 'v ' + (c || ''), v); if (unit) b.append(el('small', null, unit)); d.append(el('div', 'k', k), b, el('div', 'h', h)); return d; };
  const drawSum = (M) => {
    const box = $('cp-sum'), W = window.VGWin.now(), V = window.VGPort && window.VGPort.versus ? window.VGPort.versus() : null, pl = M.open + M.sold + M.div, any = M.L.length || M.sold || M.fpl != null, sf = (M.fx || 0);
    box.replaceChildren(
      cell('เงินลงทุนทั้งหมด', n0(M.all), 'บาท', M.all ? `หุ้น ${share(M.X.stock / M.all)} เงินสด ${share(1 - M.X.stock / M.all)}` : 'ใส่เงินสดหรือจดหุ้นที่มีก่อน'),
      cell('กำไรทั้งหมด', any ? sgn(pl) : '–', any ? 'บาท' : '', any ? `ที่ยังถืออยู่ ${pct(M.cost ? M.open / M.cost : null)}` : 'จดหุ้นที่ซื้อเพื่อดูกำไร', tone(pl)),
      cell('เทียบซื้อ S&P 500', V ? sgn((V.value - V.spy) * sf) : '–', V ? 'บาท' : '', V ? ((V.value - V.spy) * sf > 0.5 ? 'พอร์ตหุ้นชนะดัชนีอยู่' : (V.value - V.spy) * sf < -0.5 ? 'พอร์ตหุ้นแพ้ดัชนีอยู่' : 'เท่ากัน') : 'จะขึ้นเมื่อมีหุ้นในพอร์ต', V ? tone((V.value - V.spy) * sf) : ''),
      cell(`อีก ${W.b.years} ปี (ค่ากลาง)`, W.b.start + W.b.add > 0 ? window.VGWin.rb(W.r.p50).replace(' บาท', '') : '–', 'บาท', `โอกาสถึงเป้า ${window.VGWin.odds(W.r.hit)}`));
    const u = window.VG && window.VG.updated; $('cp-asof').textContent = u ? `ราคาปิดล่าสุด ดึงเมื่อ ${new Date(u).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' })}${M.fx ? ` · ค่าเงิน ${M.fx.toFixed(2)} บาทต่อดอลลาร์` : ''}` : '';
  };

  /* ---------- to do ---------- */
  let undo = null;
  const item = (t, cls, title, sub, amt, btns) => { const l = el('li', 'cp-i'), a = el('div'); a.append(el('b', null, title)); if (sub) a.append(el('small', null, sub)); l.append(el('span', 'tag ' + cls, t), a, el('span', 'cp-n', amt || '')); if (btns) { const d = el('div', 'cp-bt'); d.append(...btns); l.append(d); } return l; };
  const buyRows = (X) => (B.mode() === 'four' ? B.plan(X) : [{ s: B.mode() ? 'SPX' : '', n: B.mode() ? 'กองดัชนี S&P 500' : 'หุ้น', buy: Math.max(0, X.buy), have: X.stock, w: 1 }]);
  /* write a side fund bought this month into the portfolio form */
  const record = (sym, amt) => { document.dispatchEvent(new CustomEvent('vg:add', { detail: sym })); setTimeout(() => { const f = $('f-pay'); if (f && f.offsetParent) { f.value = amt; f.dispatchEvent(new Event('input', { bubbles: true })); } }, 60); };
  const notBought = (q) => { const s = window.VGMix.get(); window.VGMix.put({ ...s, cash: num(s.cash) + q.amt, log: s.log.map((g) => (g.d === q.d ? { ...g, rec: (g.rec || []).filter((x) => !(x[0] === q.sym && x[1] === q.amt)) } : g)) }); $('mx-msg').textContent = `คืน ${baht(q.amt)} เข้าเงินสดของแผนแล้ว`; };
  const drawTodo = (M) => {
    const box = $('cp-todo'), X = M.X, s = M.s, u = el('ul', 'cp-l'), rows = buyRows(X), T = X.stock + Math.max(0, X.buy), W = window.VGWin.now(); let urgent = 0;
    M.L.forEach((x) => { const why = (window.VGLists && window.VGLists.exit(x.sym)) || B.exit(x.sym); if (why) { urgent++; u.append(item('ขาย', 'trap', x.sym, why, baht(M.th(x.value)))); } else if (x.level === 'sell' && !(window.VGLists && (window.VGLists.info(x.sym) || {}).own)) { urgent++; u.append(item('ทบทวน', 'watch', x.sym, x.bad.slice(0, 2).join(' และ'), baht(M.th(x.value)), [btn('btn-line', 'ดูเหตุผล', () => go('mine', 'check'))])); } else { const o = window.VGLists && window.VGLists.off(x.sym); if (o) u.append(item('ผิดทาง', 'watch', x.sym, o, baht(M.th(x.value)))); } });
    (window.VGDesk ? window.VGDesk.hits() : []).filter((a) => a.hit).forEach((a) => u.append(item('ถึงราคา', 'watch', a.s, `${a.op === '<' ? 'ต่ำกว่า' : 'สูงกว่า'}ที่ตั้งไว้ ${B.ui.usd(a.p)} ตอนนี้ ${B.ui.usd(a.now)}`, '', [btn('btn-line', 'ดูในหน้าซื้อขาย', () => window.VGNav.go('port', 'alert'))])));
    if (B.mode() === 'four' && T > 0) rows.filter((r) => r.s !== 'SPX' && r.have > r.w * B.TAKE * T).forEach((r) => { urgent++; u.append(item('แบ่งกำไร', 'watch', r.n, `มีอยู่ ${share(r.have / T)} ของหุ้น เกินจุดแบ่งกำไร ${share(r.w * B.TAKE)} ขายส่วนเกินไปซื้อก้อนที่ต่ำกว่าเป้า`, baht(r.have - r.w * T))); });
    window.VGMix.pending().forEach((q) => u.append(item('จด', 'skip', `ซื้อ ${q.sym} เมื่อ ${dTH(q.d)}`, 'ยังไม่อยู่ในพอร์ต จดราคาและจำนวนที่ได้จริง', baht(q.amt), [btn('btn-line', 'จดเข้าพอร์ต', () => record(q.sym, q.amt)), btn('btn-line', 'ไม่ได้ซื้อ', () => notBought(q))])));
    const act = X.add > 0.5 || Math.abs(X.buy) > 0.5, d = X.cash2 - X.cash, last = (s.log || [])[(s.log || []).length - 1], nowM = new Date().toISOString().slice(0, 7), doneM = last && last.d.slice(0, 7) === nowM;
    if (act) {
      if (X.buy < -0.5) u.append(item('ขาย', 'watch', 'หุ้นส่วนที่เกินเป้า', `ให้กลับมาเหลือหุ้น ${s.share}%`, baht(-X.buy)));
      rows.filter((r) => r.buy >= 1).forEach((r) => u.append(item('ซื้อ', 'buy', r.n, r.s ? '' : 'เลือกแบบหุ้นใน "ปรับแผน" ก่อน แล้วจะบอกว่าแบ่งซื้อกองไหน', baht(r.buy))));
      if (Math.abs(d) > 0.5) u.append(item(d > 0 ? 'เก็บ' : 'ใช้', 'skip', d > 0 ? 'เงินสดของแผน' : 'เงินสดเดิมของแผน', '', baht(Math.abs(d))));
    }
    box.replaceChildren(); if (u.children.length) box.append(u);
    if (act) box.append(btn('btn-solid', 'ทำครบแล้ว', () => { const r = window.VGMix.calc(), bs = buyRows(r).filter((x) => x.buy >= 1 && x.s); if (window.VGWin.now().b.s.add === '' && r.add > 0) window.VGPrefs.set('win', { ...window.VGPrefs.get('win', {}), add: r.add }); undo = window.VGMix.done(r, bs); const spx = bs.find((x) => x.s === 'SPX'); $('mx-msg').textContent = 'บันทึกแล้ว' + (spx ? ` บวก ${baht(spx.buy)} เข้ากองดัชนีให้ ถ้าซื้อเป็นหุ้นหรือ ETF ในพอร์ต ให้ลบยอดนี้ออกแล้วไปจดในพอร์ตแทน` : ''); $('mx-msg').append(' ', btn('btn-line', 'ย้อนกลับ', () => { if (undo) window.VGMix.put(undo); undo = null; $('mx-msg').textContent = 'ย้อนกลับแล้ว'; $('mx-add').focus(); })); }), say('กดหลังจากซื้อขายในแอปของคุณเสร็จแล้ว เว็บนี้ไม่ส่งคำสั่งซื้อขาย', 'cp-say'));
    else if (doneM) box.append(say(`เดือนนี้ทำแล้วเมื่อ ${dTH(last.d)} ${last.buy > 0 ? `ซื้อ ${baht(last.buy)}` : last.buy < 0 ? `ขาย ${baht(-last.buy)}` : 'เก็บเงินสดอย่างเดียว'} กลับมาอีกทีเดือนหน้า`, 'cp-say'));
    else box.append(say(urgent ? 'ส่วนเงินใหม่ ใส่ยอดด้านบนแล้วระบบจะบอกว่าซื้ออะไร กี่บาท' : 'ใส่เงินใหม่ด้านบน แล้วระบบจะบอกว่าซื้ออะไร กี่บาท', 'cp-say'));
    const q = $('cp-same'), can = !X.add && !doneM && W.b.s.add !== '' && W.b.add > 0; q.hidden = !can; if (can) q.textContent = `ใช้ยอดประจำ ${baht(W.b.add)}`;
  };

  /* ---------- where the money is ---------- */
  const drawWhere = (M) => {
    const box = $('cp-where-out'); box.replaceChildren(); if (!M.all) { box.append(say('ยังไม่มีเงินในแผน ใส่เงินสดใน "ปรับแผน" หรือจดหุ้นที่ซื้อไว้', 'cp-say'), btn('btn-line cp-go', 'จดหุ้นที่มี', () => go('log'))); return; }
    const X = M.X, bar = el('div', 'cp-bar'), T = X.stock + X.cash, t = el('div', 'cp-tg'), tick = el('u'), lab = el('span', M.s.share > 80 ? 'r' : null, `เป้าหุ้น ${M.s.share}%`); bar.setAttribute('role', 'img'); bar.setAttribute('aria-label', M.parts.map((p) => `${p[0]} ${share(p[1] / M.all)}`).join(' '));
    M.parts.forEach(([, v, c]) => { const i = el('i'); i.style.cssText = `flex: ${v} 0 0; background: ${c}`; bar.append(i); });
    const x = M.s.share * T / M.all; tick.style.left = lab.style.left = `${x}%`; t.append(tick, lab); box.append(bar, t);
    const u = el('ul', 'cp-l'); M.parts.forEach(([n, v, c, sub]) => { const l = el('li', 'cp-w'), i = el('i'), a = el('span', null, n); i.style.background = c; if (sub) a.append(el('small', null, sub)); l.append(i, a, el('span', 'cp-n', baht(v)), el('span', 'cp-n', share(v / M.all))); u.append(l); }); box.append(u);
    const off = T ? X.stock / T * 100 - M.s.share : 0; box.append(say(Math.abs(off) <= 5 ? 'สัดส่วนอยู่ใกล้เป้า' : off > 0 ? `หุ้นเกินเป้า ${off.toFixed(0)} จุด เงินใหม่จะเข้าเงินสดก่อน` : `หุ้นต่ำกว่าเป้า ${(-off).toFixed(0)} จุด เงินใหม่จะเข้าหุ้นก่อน`, 'cp-say'));
  };

  /* ---------- profit per holding ---------- */
  const LV = { sell: ['ทบทวน', 'watch'], watch: ['จับตา', 'watch'], hold: ['ถือต่อ', 'buy'], na: ['กองทุน', 'skip'] };
  const segs = (id, list, cur, f) => { const b = $(id); b.replaceChildren(...list.map(([k, n]) => { const q = btn(null, n, () => { f(k); const z = $(id).querySelector('[aria-pressed="true"]'); if (z) z.focus({ preventScroll: true }); }); q.setAttribute('aria-pressed', String(k === cur)); return q; })); };
  const drawHold = (M) => {
    const p = prefs(), inUsd = p.cur === 'usd', m = (v) => (inUsd ? usd(Math.abs(v)) : n0(M.th(v))), sg = (v) => (Math.abs(v) < 0.005 ? '' : v > 0 ? '+' : '−') + m(v), box = $('cp-hold-out');
    segs('cp-sort', [['val', 'มูลค่า'], ['win', 'กำไรมาก'], ['loss', 'ขาดทุนมาก']], p.sort, (k) => set({ sort: k })); segs('cp-cur', [['thb', 'บาท'], ['usd', 'ดอลลาร์']], p.cur, (k) => set({ cur: k }));
    const R = M.L.map((x) => ({ ...x })); if (M.fund && M.fx) R.push({ sym: 'กองดัชนี', name: 'กองทุนนอกพอร์ต', value: M.fund / M.fx, cost: M.fpl != null ? num(M.s.fcost) / M.fx : 0, pl: M.fpl != null ? M.fpl / M.fx : null, level: 'na', out: true });
    box.replaceChildren(); $('cp-hold').querySelector('.cp-segs').hidden = !R.length;
    if (!R.length) { box.append(say('ยังไม่มีหุ้นในพอร์ต จดหุ้นที่ซื้อไว้ แล้วกำไรขาดทุนของแต่ละตัวจะขึ้นตรงนี้', 'cp-say'), btn('btn-line cp-go', 'จดหุ้นที่ซื้อ', () => go('log'))); return; }
    const pr = (x) => (x.pl == null ? 0 : x.pl); R.sort((a, b) => (p.sort === 'win' ? pr(b) - pr(a) : p.sort === 'loss' ? pr(a) - pr(b) : b.value - a.value));
    const u = el('ul', 'cp-l'); R.forEach((x) => {
      const l = el('li', 'cp-h'), ask = x.out && x.pl == null, b = el(x.known || ask ? 'button' : 'div', 'cp-b'), a = el('span'), v = el('span', 'r val'), g = el('span', 'r ' + (x.pl == null ? '' : tone(M.th(x.pl)))), ex = (window.VGLists && !x.out && window.VGLists.exit(x.sym)) || (!x.out && B.exit(x.sym)), t = ex ? ['ขาย', 'trap'] : x.crypto && x.level === 'na' ? ['คริปโต', 'skip'] : LV[x.level] || LV.na, w = share(M.all ? M.th(x.value) / M.all : 0);
      if (x.known) { b.type = 'button'; b.addEventListener('click', () => document.dispatchEvent(new CustomEvent('vg:open', { detail: x.sym }))); }
      if (ask) { b.type = 'button'; b.addEventListener('click', () => { $('mx-fcost').scrollIntoView({ block: 'center' }); $('mx-fcost').focus({ preventScroll: true }); }); }
      a.append(el('b', null, x.sym), el('span', 'tag mv ' + t[1], t[0]), el('small', null, x.name || 'กองทุน ETF'), el('small', 'mv', `${m(x.value)} คือ ${w} ของเงินทั้งหมด`)); v.append(el('span', 'cp-n', m(x.value)), el('small', null, w));
      g.append(el('span', 'cp-n', x.pl == null ? '–' : sg(x.pl)), el('small', null, x.pl == null ? (ask ? 'กดใส่ยอดที่ซื้อ' : 'ไม่มีราคา') : pct(x.cost ? x.pl / x.cost : null))); b.append(a, v, g, el('span', 'tag ' + t[1], t[0])); l.append(b); u.append(l);
    }); box.append(u);
    const fx = M.fx || 1, d = el('dl', 'cp-kv'), row = (k, v, c) => { const q = el('div', c), z = el('dd', tone(v * fx)), y = el('span', 'cp-n', sg(v)); z.append(y); q.append(el('dt', null, k), z); d.append(q); };
    row('ยังไม่ขาย', M.open / fx); row('ขายแล้ว', M.sold / fx); if (M.div) row('ปันผลที่ได้หลังภาษี', M.div / fx); row(`กำไรรวม (${inUsd ? 'ดอลลาร์' : 'บาท'})`, (M.open + M.sold + M.div) / fx, 'sum'); box.append(d);
    const no = R.filter((x) => x.pl == null).map((x) => x.sym); if (no.length) box.append(say(`ยอดนี้ยังไม่รวม ${no.join(' ')} เพราะไม่มี${no.length === 1 && no[0] === 'กองดัชนี' ? 'ยอดที่ซื้อ' : 'ราคาหรือยอดที่ซื้อ'}`, 'cp-say'));
    const A = window.VGPort.avgRate(); if (A && M.fx && M.P.cost) { const e = (M.fx - A) * M.P.cost; box.append(say(`คิดด้วยค่าเงินวันนี้ ${M.fx.toFixed(2)} บาท เคยแลกเฉลี่ย ${A.toFixed(2)} บาท ค่าเงินทำให้${e >= 0 ? 'ได้เพิ่ม' : 'หายไป'}อีกราว ${baht(Math.abs(e))} ยังไม่รวมในยอดนี้`, 'cp-say')); }
    const f = el('div', 'cp-bt'); f.style.marginTop = '14px'; f.append(btn('btn-line', 'ซื้อหรือขาย', () => go('log')), btn('btn-line', 'ดูพอร์ตละเอียด', () => go('mine'))); box.append(f);
  };

  /* ---------- risk ---------- */
  const drawRisk = (M) => {
    const e = $('cp-drop'), d = prefs().drop, box = $('cp-risk-out'); if (document.activeElement !== e) e.value = d; window.VGWin.fill(e); $('cp-drop-o').textContent = `−${d}%`; e.setAttribute('aria-valuetext', `หุ้นลง ${d} เปอร์เซ็นต์`); box.replaceChildren();
    if (!M.all) { box.append(say('ใส่เงินหรือหุ้นที่มีก่อน แล้วจะคำนวณให้', 'cp-say')); return; }
    const loss = M.X.stock * d / 100; box.append(say('เงินรวมจะเหลือ', 'cp-say'), el('div', 'cp-big', baht(M.all - loss)), say(`หายไป ${baht(loss)} หุ้นต้องขึ้น ${Math.round(1 / (1 - d / 100) * 100 - 100)}% ถึงจะกลับมาเท่าเดิม หุ้นสหรัฐเคยลงลึกสุด ${-window.VGMix.HIST[100][3]}% ตั้งแต่ปี 2489`, 'cp-say'));
    const one = M.L.filter((x) => x.known && !x.crypto).sort((a, b) => b.value - a.value), sec = {}, grp = { race: 0, long: 0 }, u = el('ul', 'cp-l'); let cry = 0;
    M.L.forEach((x) => { if (x.crypto) cry += M.th(x.value); }); one.forEach((x) => { if (x.sector) sec[x.sector] = (sec[x.sector] || 0) + M.th(x.value); const g = window.VGLists && window.VGLists.group(x.sym); if (g) grp[g] += M.th(x.value); });
    const cap = (n, v, c, sub) => { const w = v / M.all, over = w > c, l = el('li', 'cp-cap'), g = el('div', 'by-g'), i = el('i', over ? 'over' : null), t = el('u'), mx = Math.max(c * 1.6, w); i.style.width = w / mx * 100 + '%'; t.style.left = c / mx * 100 + '%'; g.append(i, t); g.setAttribute('role', 'img'); g.setAttribute('aria-label', `${n} ${share(w)} เพดาน ${share(c)}`); l.append(el('b', null, n), el('span', 'cp-n', `${share(w)} / ${Math.round(c * 100)}%`), el('span', 'tag ' + (over ? 'watch' : 'buy'), over ? 'เกิน' : 'ปกติ'), g); if (over || sub) l.append(el('small', null, [sub, over ? `เกินเพดาน ${baht(v - c * M.all)} หยุดซื้อเพิ่มก่อน` : ''].filter(Boolean).join(' '))); u.append(l); };
    if (one[0]) cap(`ตัวเดียวใหญ่สุด ${one[0].sym}`, M.th(one[0].value), 0.1); const top = Object.entries(sec).sort((a, b) => b[1] - a[1])[0]; if (top) cap(`หมวดเดียวใหญ่สุด`, top[1], 0.3, top[0]);
    if (grp.race) cap('หุ้นซิ่งรวมกัน', grp.race, 0.1); if (grp.long) cap('หุ้นถือยาวรวมกัน', grp.long, 0.2); if (cry) cap('คริปโต', cry, 0.05);
    let MS = null; try { MS = window.VGMoney.summary(); } catch (x) { /* not ready */ }
    if (u.children.length) box.append(el('h3', null, 'เพดานที่ไม่ควรเกิน'), u);
    if (MS && MS.emMonths != null) box.append(say(MS.emMonths >= MS.emTarget ? `เงินฉุกเฉินครบแล้ว พอใช้ ${MS.emMonths.toFixed(1)} เดือน` : `เงินฉุกเฉินมี ${MS.emMonths.toFixed(1)} จาก ${MS.emTarget} เดือน เก็บส่วนนี้ให้ครบก่อนเพิ่มหุ้น`, 'cp-say'));
  };

  /* ---------- this month's picks and the market ---------- */
  const drawNow = (M) => {
    const box = $('cp-now-out'), u = el('ul', 'cp-l'), one = (title, sub, t, f) => { const l = el('li', 'cp-pi'), b = btn('cp-p', null, f), a = el('span'); a.append(el('b', null, title), el('small', null, sub)); b.append(a, el('span', 'tag ' + t[1], t[0])); l.append(b); u.append(l); }; box.replaceChildren();
    B.now().forEach((x) => one(`${x.s} ผู้ชนะ${x.n}`, `ราคา ${usd(x.p)} ซื้อไม่เกิน ${usd(x.at)} ขายเมื่อ${x.sell}`, x.bad ? ['ขาย', 'trap'] : x.p <= x.at ? ['ซื้อได้', 'buy'] : ['เลยจุดซื้อ', 'watch'], () => go('buy')));
    (window.VGLists ? window.VGLists.now() : []).filter((x) => x.m).forEach((x) => one(`หุ้น${x.n} ${x.all} ตัว`, x.ok.length ? x.ok.join(' ') : 'ตอนนี้ไม่มีตัวที่ยังอยู่ในช่วงซื้อ', [x.ok.length ? `ซื้อได้ ${x.ok.length}` : 'รอ', x.ok.length ? 'buy' : 'skip'], () => { window.VGPrefs.set('pick', { k: x.k }); go('pick'); }));
    if (u.children.length) box.append(u, say('หุ้นรายตัวยังชนะดัชนีได้ไม่แน่นอน ใช้เงินส่วนเล็กตามเพดานด้านความเสี่ยง', 'cp-say')); else box.append(say(window.VGLists && window.VGLists.fail() ? 'โหลดรายชื่อไม่ได้ เปิดหน้านี้ใหม่อีกครั้งเมื่อเน็ตพร้อม' : 'กำลังโหลดรายชื่อ…', 'cp-say'));
    const k = window.VG && window.VG.market; if (!k) return; const d = el('dl', 'cp-kv'), row = (n, v, c) => { const q = el('div'), z = el('dd', c); z.append(el('span', /[0-9]/.test(v) ? 'cp-n' : null, v)); q.append(el('dt', null, n), z); d.append(q); };
    row('ตลาดหุ้นสหรัฐ', k.regime); row('S&P 500 ห่างเส้น 40 สัปดาห์', pct(k.spyVsMa40), k.spyVsMa40 >= 0 ? 'pos' : 'neg'); row('หุ้นที่อยู่เหนือเส้น 200 วัน', Math.round(k.breadth200 * 100) + '%'); row('ดอกเบี้ยพันธบัตรสหรัฐ 10 ปี', k.yield10y.toFixed(2) + '%');
    box.append(el('h3', null, 'ตลาดตอนนี้'), d, say('ดูไว้รู้อารมณ์ตลาด แผนรายเดือนไม่เปลี่ยนตามตัวเลขนี้', 'cp-say'), btn('btn-line cp-go', 'ดูข้อมูลหุ้นทั้งหมด', () => go('find')));
  };

  const drawMode = () => {
    const m = B.mode(); segs('cp-mode', [['four', '4 กอง'], ['one', 'ดัชนี']], m, (k) => { window.VGPrefs.set('buy', { mode: k }); document.dispatchEvent(new Event('vg:mix')); draw(); });
    $('cp-mode-h').textContent = m === 'four' ? 'ดัชนี GDE AVUV MTUM ตั้งแต่ปี 2518 ได้ปีละ 13.3% ดัชนีได้ 12.7%' : m === 'one' ? 'กองเดียวจบ ตั้งแต่ปี 2518 ได้ปีละ 12.7% แบบ 4 กองได้ 13.3%' : 'เลือกก่อน ระบบจึงจะแบ่งยอดซื้อให้';
  };
  /* ask for the data files here too: vg:ready can fire before the other modules listen. A failed file is tried again after 30 seconds at the earliest */
  let asked = 0;
  const draw = () => {
    const box = $('ivov'); if (!box || !box.offsetParent) return; if (Date.now() - asked > 30000) { asked = Date.now(); B.load(); B.loadR(); if (window.VGLists) window.VGLists.load(); }
    const M = model(); drawMode();
    if (M.wait) { $('cp-sum').replaceChildren(el('div', 'loading', 'กำลังโหลดราคาและค่าเงิน…')); return; }
    drawSum(M); drawTodo(M); drawWhere(M); drawHold(M); drawRisk(M); drawNow(M);
  };
  let t = 0; const later = () => { clearTimeout(t); t = setTimeout(draw, 60); };
  const setup = () => {
    if (!$('ivov')) return;
    [['cp-do', 'ต้องทำ'], ['cp-set', 'ปรับแผน'], ['cp-hold', 'กำไร'], ['cp-risk', 'ความเสี่ยง'], ['cp-now', 'หุ้นเดือนนี้']].forEach(([id, n]) => $('cp-jump').append(btn(null, n, () => { $(id).scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); $(id).focus({ preventScroll: true }); })));
    $('cp-same').addEventListener('click', () => window.VGMix.put({ ...window.VGMix.get(), add: window.VGWin.now().b.add }));
    $('mx-add').addEventListener('input', () => { $('mx-msg').textContent = ''; });
    $('cp-drop').addEventListener('input', () => { window.VGPrefs.set('panel', { ...prefs(), drop: +$('cp-drop').value }); const M = model(); if (!M.wait) drawRisk(M); });
    ['vg:ready', 'vg:data', 'vg:view', 'vg:prefs', 'vg:mix', 'vg:hist', 'vg:lists'].forEach((e) => document.addEventListener(e, later)); later();
  };
  window.VGPanel = { draw, model };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setup); else setup();
})();
