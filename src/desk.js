/* invest → หุ้น → page `log` "ซื้อขาย" (window.VGDesk): one ticket that checks a buy or a sell before the owner presses the button in the broker app, then fills the record form.
   Every check is a rule that already lives elsewhere on the site: this month's plan (VGMix, VGBuy), the monthly lists and their sell points (VGLists), the caps of the control panel (10 % one stock, 30 % one sector, 10 % fast stocks, 20 % long list, 5 % crypto).
   Tools below it: price watch (VGPrefs.desk.al, checked against the last close, hits go to the control panel), position size, break-even, own results. Never places orders. */
(() => {
  const $ = (id) => document.getElementById(id), B = window.VGBuy, { el, usd, baht, say, stock } = B.ui;
  const num = (v) => { const n = parseFloat(String(v == null ? '' : v).replace(/,/g, '')); return isFinite(n) && n > 0 ? n : 0; };
  const FUND = { VOO: 1, SPY: 1, IVV: 1, SPLG: 1, VTI: 1, VT: 1 }, SIDE = { GDE: 1, AVUV: 1, MTUM: 1 }, CAP = { one: 0.1, sec: 0.3, race: 0.1, long: 0.2, coin: 0.05 };
  const DEF = { fee: 0.15, al: [] }, get = () => ({ ...DEF, ...(window.VGPrefs ? window.VGPrefs.get('desk', {}) : {}) }), put = (o) => { window.VGPrefs.set('desk', o); document.dispatchEvent(new Event('vg:mix')); };
  const pc = (v, d = 1) => `${(v * 100).toFixed(Math.abs(v) >= 0.0995 ? 0 : d).replace(/\.0$/, '')}%`, sg = (v, f) => (v > 0 ? '+' : v < 0 ? '−' : '') + f(Math.abs(v)), qty = (n) => n.toLocaleString('en-US', n < 0.01 ? { maximumSignificantDigits: 3 } : { maximumFractionDigits: n < 1 ? 4 : 2 });
  const btn = (c, t, f) => { const b = el('button', c, t); b.type = 'button'; b.addEventListener('click', f); return b; };
  const sum = () => { try { return window.VGPort.summary(); } catch (e) { return null; } };
  const coin = (s) => ((window.VG && window.VG.crypto) || []).find((c) => c.symbol === s) || null;
  /* last close of anything the site knows: S&P 500 stock, side fund or index ETF from race.json, coin */
  const price = (s) => { const q = stock(s), c = coin(s); return q ? q.price : c ? c.price : B.rp(s); };
  const kvs = (rows) => { const d = el('dl', 'cp-kv'); rows.filter(Boolean).forEach(([k, v, c]) => { const r = el('div'), z = el('dd', c); z.append(el('span', 'cp-n', v)); r.append(el('dt', null, k), z); d.append(r); }); return d; };

  /* ---------- US market hours in Thai time. Full holidays and 1 p.m. closes from the NYSE calendar 2026–2028 ---------- */
  const OFF = new Set('2026-12-25 2027-01-01 2027-01-18 2027-02-15 2027-03-26 2027-05-31 2027-06-18 2027-07-05 2027-09-06 2027-11-25 2027-12-24 2028-01-17 2028-02-21 2028-04-14 2028-05-29 2028-06-19 2028-07-04 2028-09-04 2028-11-23 2028-12-25'.split(' ')), HALF = new Set(['2026-12-24', '2027-11-26', '2028-07-03', '2028-11-24']);
  const NY = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const ny = (ms) => Object.fromEntries(NY.formatToParts(new Date(ms)).map((p) => [p.type, p.value]));
  const wall = (day, h, m) => { const t = Date.parse(`${day}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00Z`) + 5 * 36e5, p = ny(t); return t + (h * 60 + m - p.hour * 60 - p.minute) * 6e4; };
  const market = (now = Date.now()) => {
    const p = ny(now), d0 = Date.parse(`${p.year}-${p.month}-${p.day}T00:00:00Z`);
    for (let i = 0; i < 12; i++) { const d = new Date(d0 + i * 864e5), day = d.toISOString().slice(0, 10); if (d.getUTCDay() % 6 === 0 || OFF.has(day)) continue; const open = wall(day, 9, 30), close = wall(day, HALF.has(day) ? 13 : 16, 0); if (now < close) return { on: now >= open, open, close }; } return null;
  };
  const TH = (ms, o) => new Date(ms).toLocaleString('th-TH', { timeZone: 'Asia/Bangkok', ...o }), HM = (ms) => TH(ms, { hour: '2-digit', minute: '2-digit', hour12: false });
  const mkText = () => { const m = market(); return !m ? '' : m.on ? `ตลาดสหรัฐเปิดอยู่ ปิด ${HM(m.close)} น. เวลาไทย` : `ตลาดสหรัฐปิดอยู่ เปิด${TH(m.open, { weekday: 'long', day: 'numeric', month: 'short' })} ${HM(m.open)} น. เวลาไทย`; };

  /* ---------- ticket ---------- */
  const T = { side: 'buy', s: '', amt: '', px: '', own: false, part: 1 };
  const ctx = () => { const P = sum(), X = window.VGMix.calc(), fx = (P && P.fx) || (window.VG && window.VG.fx) || null, L = (P && P.list) || [], th = (v) => v * (fx || 0); return { P, X, fx, L, th, total: X.wait ? 0 : X.total, has: L.find((x) => x.sym === T.s) || null, info: window.VGLists.info(T.s) || {} }; };
  const planRow = (c) => { if (c.X.wait || !c.X.total || B.mode() !== 'four') return null; return B.plan(c.X).find((r) => r.s === T.s || (r.s === 'SPX' && FUND[T.s])) || null; };

  /* buy: [level, title, detail]; level bad | warn | ok */
  const checkBuy = (c, amt, px) => {
    const { X, L, th, total, has, info } = c, out = [], add = (k, t, d) => out.push([k, t, d]), q = stock(T.s), cn = coin(T.s), fund = FUND[T.s] || SIDE[T.s], r = planRow(c), pick = info.pick, own = has && info.own, win = !fund && !pick ? B.get(T.s) : null;
    if (r) { if (r.buy < 1) add('warn', 'เดือนนี้แผนไม่ให้ซื้อเพิ่ม', `${r.n} มีถึงเป้าแล้วหรือเงินเดือนนี้ไปกองอื่นก่อน`); else if (amt > r.buy * 1.1) add('warn', 'มากกว่าแผน', `เดือนนี้แผนให้ซื้อ ${baht(r.buy)}`); else add('ok', 'อยู่ในแผน', `เดือนนี้แผนให้ซื้อ ${baht(r.buy)}`); }
    else if (fund) add('ok', 'เป็นกองทุนกระจายเสี่ยง', 'กำไรขึ้นกับตลาดทั้งก้อน ไม่ขึ้นกับหุ้นตัวเดียว');
    else if (pick) { if (px > pick.at) add('bad', 'ราคาเลยจุดซื้อ', `ชุด${pick.n}เดือนนี้ให้ซื้อไม่เกิน ${usd(pick.at)} ไม่ต้องไล่`); else add(pick.k === 'race' ? 'ok' : 'warn', `อยู่ในชุด${pick.n}เดือนนี้`, pick.k === 'race' ? `ราคายังไม่เกินจุดซื้อ ${usd(pick.at)}` : 'ชุดนี้ยังแพ้ดัชนีตั้งแต่ปี 2562'); }
    else if (win && win.win) add('warn', 'เป็นผู้ชนะเดือนนี้', `แต่กฎที่เลือกตัวเดียวยังแพ้ดัชนีในผลทดสอบ ${win.why}`);
    else add('warn', cn ? 'คริปโตไม่อยู่ในแผน' : 'ไม่อยู่ในแผนหรือรายชื่อเดือนนี้', cn ? 'ราคาแกว่งแรงกว่าหุ้นมาก ใช้เงินส่วนที่เสียได้ทั้งก้อน' : 'ผลทดสอบการเลือกหุ้นเองยังไม่ชนะดัชนี');
    const ex = has && (window.VGLists.exit(T.s) || B.exit(T.s));
    if (ex) add('bad', 'ตัวนี้ถึงจุดขายแล้ว', ex); else if (own && own.stop && px <= own.stop) add('bad', 'ราคาหลุดจุดขาย', `จุดขายของตัวนี้คือ ${usd(own.stop)}`); else if (own && own.off) add('bad', 'ตัวนี้ผิดทางอยู่', `ห้ามซื้อถัว ${own.off}`); else if (has && !fund && px < has.avg * 0.9) add('warn', 'กำลังซื้อถัวขาลง', `ราคาต่ำกว่าต้นทุนเฉลี่ย ${pc(1 - px / has.avg)}`);
    if (!total) add('warn', 'ยังไม่รู้ขนาดพอร์ต', 'ใส่เงินสดและกองทุนในแผงควบคุมก่อน จึงจะตรวจเพดานได้');
    else if (!r && !fund) {
      const val = (f) => L.filter(f).reduce((a, x) => a + th(x.value), 0), g = !cn && ((pick && pick.k) || (own && own.k)), room = [];
      const cap = (n, have, w) => { room.push(w * total - have); return have + amt > w * total ? `${n}จะเป็น ${pc((have + amt) / total)} เกินเพดาน ${pc(w)}` : ''; };
      const over = [cn ? cap('คริปโตรวมกัน', val((x) => x.crypto), CAP.coin) : cap('ตัวเดียว', has ? th(has.value) : 0, CAP.one), g ? cap(`หุ้น${g === 'race' ? 'ซิ่ง' : 'ถือยาว'}รวมกัน`, val((x) => window.VGLists.group(x.sym) === g), CAP[g]) : ''].filter(Boolean), left = Math.max(0, Math.min(...room));
      if (over.length) add('bad', 'ก้อนใหญ่เกินไป', `${over.join(' ')} ${left >= 1 ? `ซื้อได้อีกไม่เกิน ${baht(left)}` : 'ตอนนี้เต็มเพดานแล้ว'}`); else add('ok', 'ขนาดไม่เกินเพดาน', `ซื้อได้อีกไม่เกิน ${baht(left)}`);
      if (q) { const sc = val((x) => x.sector === q.sector); if (sc + amt > CAP.sec * total) add('warn', `หมวด${q.sector}เยอะแล้ว`, `รวมกันจะเป็น ${pc((sc + amt) / total)} เพดาน ${pc(CAP.sec)}`); }
    }
    const cash = X.wait ? 0 : X.cash + X.add; if (total) { if (amt > cash + 0.5) add('bad', 'เงินในแผนไม่พอ', cash >= 1 ? `เงินสดกับเงินใหม่เดือนนี้มี ${baht(cash)}` : 'ยังไม่มีเงินสดหรือเงินใหม่ในแผน'); else add('ok', 'เงินในแผนพอ', `ซื้อแล้วเหลือ ${baht(cash - amt)}`); }
    let M = null; try { M = window.VGMoney.summary(); } catch (e) { /* not ready */ } if (M && M.emMonths != null && M.emMonths < M.emTarget) add('warn', 'เงินฉุกเฉินยังไม่ครบ', `มี ${M.emMonths.toFixed(1)} จาก ${M.emTarget} เดือน เก็บส่วนนี้ก่อนจะปลอดภัยกว่า`);
    if (q && q.earnDays != null && q.earnDays >= 0 && q.earnDays <= 7) add('warn', q.earnDays === 0 ? 'งบออกวันนี้' : `งบออกในอีก ${q.earnDays} วัน`, 'ราคาอาจกระโดดข้ามจุดขายได้');
    const O = { bad: 0, warn: 1, ok: 2 }; return out.sort((a, b) => O[a[0]] - O[b[0]]);
  };
  const TAG = { bad: ['ไม่ผ่าน', 'trap'], warn: ['ระวัง', 'watch'], ok: ['ผ่าน', 'buy'] };
  const listOf = (C) => { const u = el('ul', 'dk-c'); C.forEach(([k, t, d]) => { const l = el('li'), a = el('div'); a.append(el('b', null, t)); if (d) a.append(el('small', null, d)); l.append(el('span', 'tag ' + TAG[k][1], TAG[k][0]), a); u.append(l); }); return u; };
  const verdict = (cls, t) => { const h = el('h3', 'dk-v ' + cls, t); return h; };

  const drawBuy = (box, c) => {
    const amt = num(T.amt), px = num(T.px), { fx, has, info, total, th } = c;
    if (!T.s || !amt || !px || !fx) { box.append(say(!T.s ? 'เลือกหุ้นด้านบน หรือพิมพ์ตัวย่อ' : !px ? 'ไม่มีราคาของตัวนี้ในระบบ ใส่ราคาที่เห็นในแอปซื้อขาย' : !amt ? 'ใส่เงินที่จะซื้อ แล้วจะตรวจให้ก่อนกดจริง' : 'รอค่าเงินบาทจากรอบอัปเดตถัดไป', 'cp-say')); return; }
    const C = checkBuy(c, amt, px), bad = C.filter((x) => x[0] === 'bad').length, warn = C.filter((x) => x[0] === 'warn').length, ok = C.filter((x) => x[0] === 'ok'), f = get().fee / 100, fee = amt * f / (1 + f), n = (amt - fee) / fx / px;
    const own = has && info.own, fund = FUND[T.s] || SIDE[T.s], pick = info.pick, stop = fund ? null : own && own.stop ? own.stop : pick ? (pick.k === 'race' ? Math.max(pick.stop, px * 0.75) : null) : px * 0.75, mine = !fund && !pick && !own, all = (has ? has.value / (has.price || px) : 0) + n, val = all * px * fx;
    box.append(verdict(bad ? 'trap' : warn ? 'watch' : 'buy', bad ? `ไม่ผ่านกฎ ${bad} ข้อ` : !total ? 'ยังตรวจได้ไม่ครบ' : warn ? `ผ่าน แต่มี ${warn} ข้อต้องดู` : 'ผ่านกฎทุกข้อ'));
    const rest = C.filter((x) => x[0] !== 'ok'); if (rest.length) box.append(listOf(rest));
    if (ok.length) { if (rest.length) { const d = el('details', 'how'); d.append(el('summary', null, `ผ่านแล้ว ${ok.length} ข้อ`), listOf(ok)); box.append(d); } else box.append(listOf(ok)); }
    box.append(kvs([['ได้ราว', `${qty(n)} ${coin(T.s) ? 'เหรียญ' : 'หุ้น'}`], ['ค่าซื้อโดยประมาณ', `${fee < 10 ? fee.toFixed(2) : Math.round(fee)} บาท`], total ? ['หลังซื้อถือรวม', `${baht(val)} (${pc(val / total)})`] : null, has ? ['ต้นทุนเฉลี่ย', `${usd(has.avg)} → ${usd((has.cost + (amt / fx)) / all)}`] : null,
      stop ? [mine ? 'จุดขายที่แนะนำให้ตั้ง' : 'ขายเมื่อต่ำกว่า', usd(stop)] : null, stop ? ['ถ้าต้องขายตรงนั้น', sg((stop - px) * all * fx, baht), stop < px ? 'neg' : ''] : null]));
    if (fund) box.append(say('กองนี้ไม่มีจุดขาย ถือตามสัดส่วนในแผน', 'cp-say')); else if (pick && !stop) box.append(say('ชุดถือยาวขายเมื่องบพังหรือครบ 3 ปี ไม่ได้ดูจากราคา', 'cp-say'));
    const go = btn(bad ? 'btn-line' : 'btn-solid', bad ? 'ซื้อไปแล้ว จดรายการ' : 'ซื้อในแอปแล้ว จดรายการ', () => { if (mine) pend = { s: T.s, p: Math.round(stop * 100) / 100 }; window.VGPort.fill({ type: 'buy', sym: T.s, pay: amt, price: px, rate: fx, fee }); }); const w = el('div', 'dk-go'); w.append(go); box.append(w);
  };

  const drawSell = (box, c) => {
    const { has, fx, info, L } = c, px = num(T.px); if (!L.length) { box.append(say('ยังไม่มีหุ้นในพอร์ต จดหุ้นที่ซื้อไว้ก่อน แล้วค่อยกลับมาตรวจตอนจะขาย', 'cp-say')); return; }
    if (!has) { box.append(say('เลือกหุ้นที่จะขาย แล้วจะบอกว่ากฎให้ขายหรือยัง และได้เงินเท่าไหร่', 'cp-say')); return; } if (!px || !fx) { box.append(say('ใส่ราคาที่เห็นในแอปซื้อขาย', 'cp-say')); return; }
    const own = info.own, sh = has.value / (has.price || has.avg), n = sh * T.part, f = get().fee / 100, gross = n * px, fee = gross * f, net = gross - fee, cost = has.cost * T.part, g = net - cost, ex = window.VGLists.exit(T.s) || B.exit(T.s), r = planRow(c), S = c.X.wait ? 0 : c.X.stock + Math.max(0, c.X.buy), over = r && SIDE[T.s] && S ? r.have - r.w * S : 0;
    const v = ex ? ['trap', 'กฎให้ขาย', ex] : own && own.stop && px <= own.stop ? ['trap', 'ราคาหลุดจุดขาย', `ถ้าตลาดปิดต่ำกว่า ${usd(own.stop)} กฎให้ขายทั้งตัว`] : over > 0 && r.have > r.w * B.TAKE * S ? ['watch', 'ถึงจุดแบ่งกำไร', `ขายเฉพาะส่วนเกินราว ${baht(over)} ไปซื้อกองที่ต่ำกว่าเป้า`] : own && own.off ? ['watch', 'ผิดทาง แต่ยังไม่ถึงจุดขาย', `${own.off} ลองขายก่อนถึงจุดนี้แล้ว ผลเฉลี่ยไม่ดีขึ้น`] : has.level === 'sell' && !own ? ['watch', 'มีสัญญาณให้ทบทวน', has.bad.slice(0, 2).join(' และ ')] : ['skip', 'กฎยังไม่ให้ขาย', FUND[T.s] || SIDE[T.s] ? 'กองนี้ถือตามสัดส่วนในแผน' : own && own.stop ? `ยังอยู่เหนือจุดขาย ${usd(own.stop)}` : 'ถ้าขายเพราะต้องใช้เงินหรือเหตุผลเปลี่ยน ก็ขายได้'];
    box.append(verdict(v[0], v[1]), say(v[2], 'cp-say'), kvs([['ได้เงินราว', baht(net * fx)], ['กำไรขาดทุนส่วนที่ขาย', `${sg(g * fx, baht)} (${sg(cost ? g / cost : 0, pc)})`, g > 0 ? 'pos' : g < 0 ? 'neg' : ''], ['ขาย', `${qty(n)} จาก ${qty(sh)}`], T.part < 1 ? ['เหลือถือ', baht((sh - n) * px * fx)] : null, ['ค่าขายโดยประมาณ', `${(fee * fx).toFixed(2)} บาท`]]));
    if (g * fx >= 1) box.append(say('ถ้าโอนเงินส่วนกำไรกลับไทย อาจต้องนำไปคำนวณภาษี ดูยอดทั้งปีได้ที่ "สรุปรายปี" ด้านล่าง', 'cp-say'));
    const w = el('div', 'dk-go'); w.append(btn('btn-solid', 'ขายในแอปแล้ว จดรายการ', () => window.VGPort.fill({ type: 'sell', sym: T.s, shares: +n.toFixed(6), price: px, rate: fx, fee: fee * fx }))); box.append(w);
  };

  const pickS = (s, amt) => { T.s = s; T.px = price(s) || ''; T.own = false; if (amt != null) T.amt = amt >= 1 ? Math.round(amt) : ''; sync(); draw(); };
  const sync = () => { $('dk-s').value = T.s; $('dk-amt').value = T.amt; $('dk-px').value = T.px === '' || T.px == null ? '' : +(+T.px).toFixed(T.px < 10 ? 4 : 2); };
  const chips = (c) => {
    const box = $('dk-chips'), rows = [], keep = [...box.querySelectorAll('.dk-r')].map((r) => r.scrollLeft); box.replaceChildren();
    if (T.side === 'buy') {
      if (!c.X.wait && c.X.total && B.mode() === 'four') { const P = B.plan(c.X); rows.push(['ตามแผนเดือนนี้', P.filter((r) => r.s !== 'SPX' && r.buy >= 1).map((r) => [r.s, r.buy, r.s === T.s, baht(r.buy)])]); }
      const R = window.VGLists.now().find((x) => x.k === 'race'); if (R && R.ok.length) { const each = c.total ? c.total * R.cap / R.all : null; rows.push(['ชุดซิ่งที่ยังซื้อได้', R.ok.map((s) => [s, each, s === T.s, ''])]); }
    } else rows.push(['หุ้นที่ถืออยู่', [...c.L].map((x) => ({ x, e: !!(window.VGLists.exit(x.sym) || B.exit(x.sym)) })).sort((a, b) => b.e - a.e || b.x.value - a.x.value).map(({ x, e }) => [x.sym, null, x.sym === T.s, e ? 'ขาย' : baht(c.th(x.value))])]);
    rows.filter((r) => r[1].length).forEach(([t, a], i) => { const g = el('div', 'dk-g'), w = el('div', 'dk-r'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', t); a.forEach(([s, m, on, sub]) => { const b = btn('dk-b', null, () => pickS(s, T.side === 'buy' ? m : null)); b.append(el('b', null, s)); if (sub) b.append(el('small', null, sub)); b.setAttribute('aria-pressed', String(on)); b.dataset.k = s; w.append(b); }); g.append(el('small', 'dk-gt', t), w); box.append(g); w.scrollLeft = keep[i] || 0; });
    if (T.side === 'buy' && !c.X.wait && c.X.total && B.mode() === 'four') { const i = B.plan(c.X).find((r) => r.s === 'SPX'), g = box.querySelector('[aria-label="ตามแผนเดือนนี้"]') || box; if (i.buy >= 1) g.append(say(`กองดัชนี S&P 500 อีก ${baht(i.buy)} ซื้อในแอปกองทุน แล้วกด "ทำครบแล้ว" ในแผงควบคุม`, 'cp-say')); }
  };

  /* ---------- price watch ---------- */
  let pend = null;
  const hits = () => get().al.map((a) => { const p = price(a.s); return { ...a, now: p, hit: p != null && (a.op === '<' ? p <= a.p : p >= a.p), gap: p ? a.p / p - 1 : null }; });
  const addAlert = (s, op, p) => { const o = get(); if (o.al.some((a) => a.s === s && a.op === op && a.p === p)) return; put({ ...o, al: [...o.al, { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5), s, op, p }] }); };
  const drawAl = () => {
    const box = $('dk-al-list'); if (!box.offsetParent) return; const H = hits().sort((a, b) => b.hit - a.hit || Math.abs(a.gap == null ? 9 : a.gap) - Math.abs(b.gap == null ? 9 : b.gap)); box.replaceChildren();
    if (!H.length) { box.append(say('ยังไม่มีราคาที่เฝ้าไว้ ตั้งราคาที่อยากซื้อหรือจุดที่ต้องขาย แล้วเว็บจะเช็กให้หลังตลาดปิดทุกวัน', 'cp-say')); return; }
    const u = el('ul', 'dk-c al'); H.forEach((a) => { const l = el('li'), d = el('div'), x = btn('del', '✕', () => { const o = get(); put({ ...o, al: o.al.filter((v) => v.id !== a.id) }); drawAl(); }); x.setAttribute('aria-label', `ลบการเฝ้าราคา ${a.s}`); d.append(el('b', null, `${a.s} ${a.op === '<' ? 'ต่ำกว่า' : 'สูงกว่า'} ${usd(a.p)}`), el('small', null, a.now == null ? 'ไม่มีราคาในระบบ เช็กเองในแอปซื้อขาย' : `ตอนนี้ ${usd(a.now)}${a.hit ? '' : ` ${a.gap < 0 ? 'ลง' : 'ขึ้น'}อีก ${pc(Math.abs(a.gap))} จะถึง`}`)); l.append(el('span', 'tag ' + (a.hit ? 'watch' : 'skip'), a.hit ? 'ถึงแล้ว' : 'รอ'), d, x); u.append(l); }); box.append(u);
  };

  /* ---------- size, break-even, results ---------- */
  const drawSize = () => {
    const box = $('dk-size-out'); if (!box.offsetParent) return; const c = ctx(), L = num($('dk-loss').value), p = num($('dk-drop').value) / 100; if (!$('dk-loss').placeholder || c.total) $('dk-loss').placeholder = c.total ? `เช่น ${Math.max(1, Math.round(c.total * 0.01)).toLocaleString('en-US')}` : 'เช่น 100'; box.replaceChildren();
    if (!L || !p || p > 1) { box.append(say(`ใส่เงินที่ยอมเสียได้ต่อครั้ง${c.total ? ` 1% ของพอร์ตคือ ${baht(c.total * 0.01)}` : ''}`, 'cp-say')); return; }
    const by = L / p, cap = c.total ? c.total * CAP.one : Infinity, v = Math.min(by, cap); box.append(say('ซื้อได้ไม่เกิน', 'cp-say'), el('div', 'cp-big', baht(v)), say(v < by ? `คิดจากเงินที่ยอมเสียจะได้ ${baht(by)} แต่ติดเพดานหุ้นตัวเดียว ${pc(CAP.one)} ของพอร์ต` : `ถ้าราคาลง ${pc(p)} แล้วขาย จะเสีย ${baht(v * p)}`, 'cp-say'));
    const b = btn('btn-line', 'ใช้ยอดนี้ในใบซื้อ', () => { T.side = 'buy'; T.amt = Math.floor(v); setSide(); sync(); draw(); $('dk').scrollIntoView({ block: 'start' }); }), w = el('div', 'dk-go'); w.append(b); box.append(w);
  };
  const drawEven = () => {
    const box = $('dk-even-out'); if (!box.offsetParent) return; const c = ctx(), f = get().fee / 100; box.replaceChildren(); if (!c.L.length) { box.append(say('ยังไม่มีหุ้นในพอร์ต จดหุ้นที่ซื้อไว้ก่อน', 'cp-say')); return; }
    const u = el('ul', 'dk-c ev'); c.L.forEach((x) => { const be = x.avg / (1 - f), l = el('li'), d = el('div'), k = x.price == null ? null : be / x.price - 1; d.append(el('b', null, x.sym), el('small', null, `ต้องขายได้ ${usd(be)}${x.price == null ? '' : ` ตอนนี้ ${usd(x.price)}`}`)); l.append(d, el('span', 'cp-n ' + (k == null ? '' : k > 0 ? 'neg' : 'pos'), k == null ? 'ไม่มีราคา' : k > 0 ? `ต้องขึ้น ${pc(k)}` : `เกินทุน ${pc(x.price / be - 1)}`)); u.append(l); }); box.append(u);
    const a = window.VGPort.avgRate(); if (a && c.fx) box.append(say(`เรทเฉลี่ยที่แลก ${a.toFixed(2)} วันนี้ ${c.fx.toFixed(2)} บาทต่อดอลลาร์ ค่าเงินทำให้${c.fx >= a ? 'ได้' : 'เสีย'}เพิ่ม ${pc(Math.abs(c.fx / a - 1))}`, 'cp-say')); box.append(say('ยิ่งขาดทุนลึกยิ่งกลับยาก ลง 10% ต้องขึ้น 11% ลง 25% ต้องขึ้น 33% ลง 50% ต้องขึ้น 100%', 'cp-say'));
  };
  const drawScore = () => {
    const box = $('dk-score-out'); if (!box.offsetParent) return; const c = ctx(), S = (c.P && c.P.closed) || [], tx = window.VGPort.get().tx.filter((t) => t.type === 'buy' || t.type === 'sell'), vol = tx.reduce((a, t) => a + t.shares * t.price, 0), fee = tx.reduce((a, t) => a + (t.fee || 0), 0); box.replaceChildren();
    if (!S.length) { box.append(say('ยังไม่มีไม้ที่ขายแล้ว ผลงานจะขึ้นหลังจดการขายครั้งแรก', 'cp-say')); return; }
    const W = S.filter((x) => x.g > 0), D = S.filter((x) => x.g <= 0), av = (a) => (a.length ? a.reduce((q, x) => q + x.g, 0) / a.length : 0), e = av(S), worst = S.reduce((a, x) => (x.g < a.g ? x : a), S[0]);
    box.append(say(S.length < 30 ? `ขายไปแล้ว ${S.length} ไม้ ยังน้อยไป ต้องมีอย่างน้อย 30 ไม้ถึงจะแยกฝีมือออกจากโชคได้` : e > 0 ? `ขายไปแล้ว ${S.length} ไม้ เฉลี่ยแล้วได้กำไรต่อไม้` : `ขายไปแล้ว ${S.length} ไม้ เฉลี่ยแล้วขาดทุนต่อไม้ ควรลดขนาดหรือกลับไปซื้อดัชนี`, 'cp-say'),
      kvs([['ไม้ที่ได้กำไร', `${W.length} จาก ${S.length} (${Math.round(W.length / S.length * 100)}%)`], ['เฉลี่ยต่อไม้', sg(c.th(e), baht), e > 0 ? 'pos' : e < 0 ? 'neg' : ''], W.length ? ['ไม้กำไรได้เฉลี่ย', sg(c.th(av(W)), baht), 'pos'] : null, D.length ? ['ไม้ขาดทุนเสียเฉลี่ย', sg(c.th(av(D)), baht), 'neg'] : null, worst.g < 0 ? ['ไม้ที่เสียมากสุด', `${worst.sym} ${sg(c.th(worst.g), baht)}`, 'neg'] : null, ['ค่าธรรมเนียมรวม', `${baht(c.th(fee))} (${vol ? (fee / vol * 100).toFixed(2) : 0}%)`]]));
    const V = window.VGPort.versus && window.VGPort.versus(); if (V) { const d = c.th(V.value - V.spy); box.append(say(Math.abs(d) < 0.5 ? 'พอร์ตหุ้นเท่ากับเอาเงินเดียวกันไปซื้อ S&P 500' : `ถ้าเอาเงินเดียวกันไปซื้อ S&P 500 ตอนนี้จะ${d > 0 ? 'มีน้อยกว่านี้' : 'มีมากกว่านี้'} ${baht(Math.abs(d))}`, 'cp-say')); }
  };

  let asked = 0;
  const setSide = () => { document.querySelectorAll('#dk-side button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === T.side))); document.querySelectorAll('#dk-part button').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.v === T.part))); $('dk-amt-l').hidden = T.side !== 'buy'; $('dk-part-l').hidden = T.side !== 'sell'; };
  const draw = () => {
    const box = $('dk-out'); if (!box) return; if (box.offsetParent) { if (Date.now() - asked > 30000) { asked = Date.now(); B.load(); B.loadR(); window.VGLists.load(); } const c = ctx(), act = document.activeElement, k = act && act.classList && act.classList.contains('dk-b') ? act.dataset.k : null; if (T.s && !T.own && !(+T.px > 0)) { T.px = price(T.s) || ''; if (document.activeElement !== $('dk-px')) sync(); } $('dk-mkt').textContent = mkText(); chips(c); if (k) { const b = $('dk-chips').querySelector(`[data-k="${CSS.escape(k)}"]`); if (b) b.focus({ preventScroll: true }); } box.replaceChildren(); (T.side === 'buy' ? drawBuy : drawSell)(box, c); if (document.activeElement !== $('dk-fee')) $('dk-fee').value = get().fee; }
    drawAl(); drawSize(); drawEven(); drawScore();
  };
  document.querySelectorAll('#dk-side button').forEach((b) => b.addEventListener('click', () => { if (T.side === b.dataset.v) return; T.side = b.dataset.v; T.s = ''; T.amt = ''; T.px = ''; T.own = false; T.part = 1; setSide(); sync(); draw(); }));
  document.querySelectorAll('#dk-part button').forEach((b) => b.addEventListener('click', () => { T.part = +b.dataset.v; setSide(); draw(); }));
  $('dk-s').addEventListener('input', () => { T.s = $('dk-s').value.trim().toUpperCase(); T.own = false; T.px = price(T.s) || ''; $('dk-px').value = T.px === '' ? '' : +(+T.px).toFixed(T.px < 10 ? 4 : 2); draw(); });
  $('dk-amt').addEventListener('input', () => { T.amt = $('dk-amt').value; draw(); }); $('dk-px').addEventListener('input', () => { T.px = $('dk-px').value; T.own = true; draw(); });
  $('dk-fee').addEventListener('change', () => { const v = parseFloat($('dk-fee').value); if (v >= 0 && v <= 5) put({ ...get(), fee: v }); else $('dk-fee').value = get().fee; });
  ['dk-loss', 'dk-drop'].forEach((id) => $(id).addEventListener('input', drawSize));
  document.querySelectorAll('#dk-op button').forEach((b) => b.addEventListener('click', () => document.querySelectorAll('#dk-op button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)))));
  $('dk-al-f').addEventListener('submit', (e) => { e.preventDefault(); const s = $('dk-al-s').value.trim().toUpperCase(), p = num($('dk-al-p').value), op = $('dk-op').querySelector('[aria-pressed="true"]').dataset.v, m = $('dk-al-m'); if (!s || !p) { m.textContent = !s ? 'ใส่ตัวย่อหุ้นก่อน' : 'ใส่ราคาเป็นดอลลาร์'; return; } m.textContent = ''; addAlert(s, op, p); $('dk-al-s').value = ''; $('dk-al-p').value = ''; drawAl(); });
  /* a stock outside the plan and the lists gets its suggested sell point watched once the buy is written down */
  document.addEventListener('vg:saved', (e) => { const r = e.detail; if (pend && r.type === 'buy' && r.sym === pend.s) { addAlert(pend.s, '<', pend.p); window.VGPort.say(`จด ${r.sym} แล้ว และเฝ้าจุดขาย ${usd(pend.p)} ให้ด้วย`); } pend = null; if (r.sym === T.s) { T.s = ''; T.amt = ''; T.px = ''; T.own = false; sync(); } draw(); });
  let t = 0; const later = () => { clearTimeout(t); t = setTimeout(draw, 60); };
  ['vg:ready', 'vg:data', 'vg:view', 'vg:mix', 'vg:prefs', 'vg:lists', 'vg:hist'].forEach((e) => document.addEventListener(e, later)); window.addEventListener('resize', later);
  window.VGDesk = { draw, market, hits, check: checkBuy, open: (side, s, amt) => { window.VGNav.open('invest', 'log'); T.side = side; setSide(); pickS(s, amt); $('dk').scrollIntoView({ block: 'start' }); } }; setSide(); later();
})();
