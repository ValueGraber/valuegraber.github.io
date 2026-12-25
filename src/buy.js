/* invest → page `buy` "ซื้ออะไรดี" (window.VGBuy): one answer per asset, computed every day. docs/verdict.json comes from tools/verdict.py (SEC filings + price).
   The rule was locked before testing (Jun 2012 – Nov 2026, filings as known on each date): 14.2 % a year vs S&P 500 14.3 %, 4 of 14 years won → FAILED,
   so single stocks never get the word "ซื้อ" here, only the index does. PASS may turn true only after a new locked test passes. Never places orders. */
(() => {
  const $ = (id) => document.getElementById(id);
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const PASS = false, usd = (v) => '$' + (+v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const WHY = { 'แพง': (r) => (r.at > 0 ? `แพง ต้องลงมาถึง ${usd(r.at)}` : 'แพง เงินสดที่เหลือไม่พอรองรับราคา'), 'หนี้มาก': (r) => (r.lev == null ? 'หนี้มากเทียบกำไร' : `หนี้ ${r.lev} เท่าของกำไร (เกิน 3)`), 'ยอดขายลด': (r) => `ยอดขายลด ${Math.abs(r.rg)}%`, 'ขาดทุน': () => 'ขาดทุน', 'คุณภาพไม่ถึง': (r) => `คะแนนงบ ${r.sc} (ต้อง 70)` };
  let RA = null, AR = null, V = null, err = '', loading = false, q = '';
  const load = () => { if (V || loading) return; loading = true; fetch('verdict.json?v=' + ((window.VG && window.VG.updated) || Date.now())).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).then((j) => { V = j; err = ''; return fetch('arena.json?v=' + V.asOf).then((r) => (r.ok ? r.json() : null)).then((a) => { AR = a; return fetch('racer.json?v=' + V.asOf); }).then((r) => (r.ok ? r.json() : null)).then((a) => { RA = a; }).catch(() => {}); }).catch(() => { err = 'โหลดคำตัดสินไม่ได้ ลองเปิดใหม่อีกครั้ง'; }).finally(() => { loading = false; draw(); document.dispatchEvent(new Event('vg:lists')); }); };
  const stock = (s) => (window.VG && window.VG.scan ? window.VG.scan.find((r) => r.symbol === s) : null);
  /* {buy, why} for one symbol, null when the data is not loaded or the symbol is unknown */
  const get = (s) => {
    if (!V) return null; const r = V.s[s], k = stock(s), W = AR && AR.log[AR.log.length - 1], Z = RA && RA.log[RA.log.length - 1];
    if (Z && Z.s === s && !Z.out) return { buy: false, win: true, why: `ซื้อได้ไม่เกิน ${usd(Z.p * 1.05)} ขายเมื่อต่ำกว่า ${usd(Z.top * 0.75)}` };
    if (W && W.s === s && r && r.fair) return { buy: false, win: true, why: `เข้าไม่เกิน ${usd(r.at)} ขายเมื่อถึง ${usd(r.fair * 1.2)}` };
    const O = window.VGLists && window.VGLists.find(s); if (O) return { buy: false, win: true, n: O.n, why: O.why };
    if (!r) return k ? { buy: false, why: /การเงิน|อสังหา/.test(k.sector || '') ? 'ระบบยังตัดสินหุ้นการเงินและอสังหาฯ ไม่ได้' : 'ไม่มีงบให้ตรวจ' } : null;
    if (r.b) return PASS ? { buy: true, why: `ซื้อได้ไม่เกิน ${usd(r.at)}` } : { buy: false, ok: true, why: 'งบและราคาผ่าน แต่หุ้นกลุ่มนี้ยังไม่ชนะดัชนี' };
    return { buy: false, why: r.w.slice(0, 2).map((w) => (WHY[w] ? WHY[w](r) : w)).join(' · ') };
  };
  const tag = (g) => el('span', 'tag by-tag ' + (g.buy || g.win ? 'buy' : 'skip'), g.win ? g.n || 'ผู้ชนะ' : g.buy ? 'ซื้อ' : 'ไม่ซื้อ');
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
  const MIX = [['SPX', 'กองดัชนี S&P 500', 2 / 3, 'ตัวหลัก หุ้นใหญ่สหรัฐ 500 บริษัท ใช้กองที่ถืออยู่หรือ VOO'], ['GDE', 'GDE', 1 / 6, 'หุ้นบวกทองในกองเดียว'], ['AVUV', 'AVUV', 1 / 12, 'หุ้นเล็กที่มีกำไรและราคาถูก'], ['MTUM', 'MTUM', 1 / 12, 'หุ้นใหญ่ที่ราคากำลังขึ้น']];
  /* profit rule (locked and tested 24 Dec 2026): a side fund above 1.5x its share is sold back to its share. 15-year median equal to monthly rebalancing, worst drop -48.5 % vs -52.9 % when never sold. */
  const TAKE = 1.5;
  let RC = null, rl = false; const loadR = () => { if (RC || rl) return; rl = true; fetch('race.json?v=' + ((window.VG && window.VG.updated) || Date.now())).then((r) => r.json()).then((j) => { RC = j.r || {}; document.dispatchEvent(new Event('vg:mix')); }).catch(() => {}); };
  const px = (s) => (['GDE', 'AVUV', 'MTUM'].includes(s) && RC && RC[s] && RC[s].p) || null;
  const baht = (v) => Math.round(v).toLocaleString('th-TH') + ' บาท';
  /* new money goes to the fund furthest below its share; nothing is sold here */
  const plan = (X) => {
    let P = null; try { P = window.VGPort.summary(); } catch (e) { /* not ready */ } const W = window.VGMix && window.VGMix.pending ? window.VGMix.pending() : [], v = (s) => (P && P.fx && P.vals && P.vals[s] ? P.vals[s] * P.fx : 0) + W.reduce((a, x) => a + (x.sym === s ? x.amt : 0), 0), T = X.stock + Math.max(0, X.buy);
    const have = { GDE: v('GDE'), AVUV: v('AVUV'), MTUM: v('MTUM') }; have.SPX = X.stock - have.GDE - have.AVUV - have.MTUM; let left = Math.max(0, X.buy);
    return MIX.map(([s, n, w, d]) => ({ s, n, w, d, have: have[s], gap: Math.max(0, w * T - have[s]), buy: 0 })).sort((a, b) => b.gap - a.gap).map((r) => { r.buy = Math.min(r.gap, left); left -= r.buy; return r; });
  };
  /* monthly tournament: docs/arena.json (tools/arena.py). Rules locked 24 Dec 2026; the replay lost to the index, so its result always sits next to the name. */
  const MON = (m, o) => new Date(m + '-01T00:00:00').toLocaleDateString('th-TH', { month: 'long', year: 'numeric', ...o });
  const thb = (v) => { const f = window.VG && window.VG.fx; return f ? baht(v * f) : ''; };
  const say = (t, c) => el('p', c || 'by-say', t);
  const head = (t) => el('h3', 'by-h', t);
  const fold = (t, ...n) => { const d = el('details', 'how'); d.append(el('summary', null, t), ...n); return d; };
  /* one line of the plan: what, why, how much */
  const act = (n, sub, amt, tone) => { const r = el('li', 'by-act'), a = el('div'); a.append(el('b', null, n)); if (sub) a.append(el('small', null, sub)); r.append(a); if (amt) r.append(el('span', 'by-num' + (tone ? ' ' + tone : ''), amt)); return r; };
  /* steps from buying to selling: [title, what to do] */
  const steps = (L) => { const o = el('ol', 'by-steps'); L.forEach(([t, d]) => { const l = el('li'); l.append(el('b', null, t), el('span', null, d)); o.append(l); }); return o; };
  /* share of one fund: bar = now, first tick = target, second tick = take profit */
  const fundRow = (r, T) => {
    const now = T > 0 ? r.have / T : 0, side = r.s !== 'SPX', cap = side ? r.w * TAKE : null, max = side ? r.w * 2 : 1, over = side && now > cap, pc = (v) => `${+(v * 100).toFixed(v < 0.2 ? 1 : 0)}%`;
    const l = el('li', 'by-fund'), h = el('div', 'by-fh'), a = el('div'); a.append(el('b', null, r.n), el('small', null, r.d));
    h.append(a, el('span', 'tag by-tag ' + (over ? 'watch' : r.buy >= 1 ? 'buy' : 'skip'), over ? 'แบ่งกำไร' : r.buy >= 1 ? 'ซื้อเพิ่ม' : now < r.w * 0.9 ? 'ต่ำกว่าเป้า' : 'ถือไว้'));
    const g = el('div', 'by-g'); g.setAttribute('role', 'img'); g.setAttribute('aria-label', `${r.n} มีอยู่ ${pc(now)} เป้า ${pc(r.w)}${side ? ` แบ่งกำไรเมื่อเกิน ${pc(cap)}` : ''}`);
    const f = el('i', over ? 'over' : null); f.style.width = Math.min(100, now / max * 100) + '%'; g.append(f);
    [[r.w, 'by-t']].concat(side ? [[cap, 'by-t cap']] : []).forEach(([v, c]) => { const t = el('u', c); t.style.left = v / max * 100 + '%'; g.append(t); });
    const k = el('div', 'by-k'); k.append(el('span', null, `มีอยู่ ${pc(now)}`), el('span', null, `เป้า ${pc(r.w)}`), el('span', null, side ? `แบ่งกำไรเกิน ${pc(cap)}` : 'ไม่ต้องแบ่งกำไร')); l.append(h, g, k);
    if (over) l.append(say(`ขายออก ${baht(r.have - r.w * T)} ให้เหลือเท่าเป้า แล้วเอาไปซื้อกองที่ต่ำกว่าเป้า`));
    return l;
  };
  /* price ruler: zones [label, class, end price], marks under the bar, today's price on top */
  const ruler = (p, lo, hi, zones, say2) => {
    const x = (v) => Math.max(0, Math.min(100, (v - lo) / (hi - lo) * 100)), d = el('div', 'by-ru'); d.setAttribute('role', 'img'); d.setAttribute('aria-label', `ราคาตอนนี้ ${usd(p)} ${say2}`);
    const now = el('div', 'by-now'); now.append(el('span', null, `ตอนนี้ ${usd(p)}`)); now.style.left = x(p) + '%'; now.classList.toggle('l', x(p) < 22); now.classList.toggle('r', x(p) > 78);
    const z = el('div', 'by-z'), k = el('div', 'by-zk'); let a = lo; zones.forEach(([t, c, e], n) => { const i = el('span', c, t); i.style.width = x(e) - x(a) + '%'; z.append(i); a = e; if (n < zones.length - 1) { const m = el('span', null, usd(e)); m.style.left = x(e) + '%'; k.append(m); } }); d.append(now, z, k); return d;
  };
  const held = (s) => { try { const P = window.VGPort.summary(); return (P.vals[s] || 0) * (P.fx || 0); } catch (e) { return 0; } };
  const room = (X, s, w) => (X && !X.wait && X.total ? ` ใส่ได้อีกไม่เกิน ${baht(Math.max(0, X.total * w - held(s)))} หรือ ${w * 100}% ของพอร์ต` : ` ไม่เกิน ${w * 100}% ของพอร์ต`);
  const winHead = (s, k) => { const t = el(k ? 'button' : 'div', 'by-win'); if (k) { t.type = 'button'; t.addEventListener('click', () => document.dispatchEvent(new CustomEvent('vg:open', { detail: s }))); } t.append(el('strong', null, s), el('span', null, k ? k.name : ''), el('em', null, 'ดูข้อมูลหุ้น')); return t; };
  const past = (log, sub) => { const old = log.slice(0, -1).filter((x) => x.s).reverse(); if (!old.length) return null; const u = el('ul', 'by-list'); old.forEach((x) => { const q = stock(x.s), z = x.out ? x.out.p : q && q.price; u.append(act(x.s, `${MON(x.m, { month: 'short' })} · ${x.out ? 'ขายแล้ว ' + x.out.why : sub(x)}`, z ? `${z >= x.p ? '+' : ''}${((z / x.p - 1) * 100).toFixed(0)}%` : '–')); }); return fold('ผู้ชนะเดือนก่อน', u); };
  /* racy winner: docs/racer.json (tools/racer.py). Rules locked 24 Dec 2026; beat the index on average but not in more than half of the trades, so its result stays on screen. */
  const drawRacer = (b, X) => {
    const w = RA.log[RA.log.length - 1];
    if (!w.s) { b.append(say('เดือนนี้ไม่มีหุ้นตัวไหนผ่านครบ เอาเงินส่วนนี้ไปซื้อดัชนีแทน')); return; }
    const k = stock(w.s), p = k ? k.price : w.l, top = Math.max(w.top, p), stop = top * 0.75, at = w.p * 1.05, even = w.p / 0.75, end = `${+w.d.slice(0, 4) + 1}-${w.d.slice(5, 7)}`; b.append(winHead(w.s, k));
    if (w.out) b.append(say(`ขายแล้วที่ ${usd(w.out.p)} เพราะ${w.out.why} (${w.out.p >= w.p ? '+' : ''}${((w.out.p / w.p - 1) * 100).toFixed(0)}%) รอตัวใหม่เดือนหน้า`, 'by-lead'));
    else {
      b.append(say(p <= stop ? 'ราคาหลุดจุดขายแล้ว ใครมีให้ขาย' : p <= at ? 'ราคายังอยู่ในช่วงซื้อ' : 'ราคาวิ่งเลยช่วงซื้อแล้ว ใครมีให้ถือ ใครไม่มีให้รอตัวใหม่', 'by-lead'));
      const hi = Math.max(top, at) * 1.25, lo = Math.min(stop, p) * 0.8; b.append(ruler(p, lo, hi, stop < at ? [['ขาย', 'bad', stop], ['ซื้อได้', 'buy', at], ['ถือไว้', 'hold', hi]] : [['ขาย', 'bad', stop], ['ถือไว้', 'hold', hi]], `ขายเมื่อต่ำกว่า ${usd(stop)} ซื้อได้ไม่เกิน ${usd(at)}`));
      b.append(steps([
        ['ซื้อ', `เมื่อราคาไม่เกิน ${usd(at)} (${thb(at)})${room(X, w.s, 0.05)}`],
        ['ถือ', `ได้นานสุดถึง${MON(end)} เว็บเช็กจุดขายให้ทุกวันหลังตลาดปิด`],
        ['ล็อกกำไร', `จุดขายขยับขึ้นตามราคาสูงสุด ห่าง 25% เสมอ ${stop >= w.p ? 'ตอนนี้จุดขายสูงกว่าราคาที่เลือกแล้ว' : `ถ้าราคาขึ้นถึง ${usd(even)} จุดขายจะเท่าทุน`}`],
        ['ขาย', `ขายทั้งหมดเมื่อราคาปิดต่ำกว่า ${usd(stop)} (${thb(stop)}) หรือครบ 12 เดือน อย่างไหนถึงก่อน`],
      ]));
    }
    b.append(say('ลองย้อนหลัง 154 ไม้ ได้กำไร 60 ใน 100 ไม้ ชนะดัชนี 49 ใน 100 ไม้ เฉลี่ยเหนือดัชนี 2–8% ต่อไม้แล้วแต่วันที่เลือก ไม้แย่สุดลง 30% จึงใช้แค่เงินส่วนเล็ก'));
    b.append(fold('ทำไมตัวนี้ชนะ', say(`ลงสนาม ${w.n[0]} ตัว เหลือที่มีกำไรและหนี้ไม่หนัก ${w.n[1]} ยอดขายโตเกิน 10% ${w.n[2]} ราคาอยู่ขาขึ้น ${w.n[3]} แกว่งแรงพอดี ${w.n[4]} แล้วเลือกตัวที่ราคาวิ่งแรงสุดใน 12 เดือน (${w.m12 > 0 ? '+' : ''}${w.m12}% ไม่นับเดือนล่าสุด) ยอดขายโต ${w.rg}% หนี้ ${w.lev} เท่าของกำไร`), say('ไม่ซ้ำผู้ชนะ 12 เดือนก่อน และไม่เกิน 3 ตัวต่อหมวด ผลย้อนหลังไม่มีหุ้นที่ถูกถอดออกจาก S&P 500 ไปแล้ว ของจริงจึงอาจแย่กว่านี้'), say('ถ้าข่าวร้ายออกตอนตลาดปิด ราคาอาจเปิดต่ำกว่าจุดขายมาก ขาดทุนจึงเกิน 25% ได้')));
    const o = past(RA.log, (x) => `ถืออยู่ ขายเมื่อต่ำกว่า ${usd(x.top * 0.75)}`); if (o) b.append(o);
  };
  const drawArena = (X) => {
    const b = $('by-ar'); if (!b) return; b.replaceChildren(); if (!AR || !AR.log.length) return; const race = RA && RA.log.length, kind = race && (window.VGPrefs ? window.VGPrefs.get('win1', {}) : {}).k !== 'value' ? 'race' : 'value', w = AR.log[AR.log.length - 1];
    b.append(head(`หุ้นผู้ชนะเดือน${MON((kind === 'race' ? RA.log[RA.log.length - 1] : w).m)}`));
    if (race) { const sg = el('div', 'seg by-seg'); sg.setAttribute('role', 'group'); sg.setAttribute('aria-label', 'เลือกแบบผู้ชนะ'); [['race', 'กึ่งซิ่ง'], ['value', 'ถูกและงบดี']].forEach(([k, n]) => { const q = el('button', null, n); q.type = 'button'; q.setAttribute('aria-pressed', String(k === kind)); q.addEventListener('click', () => { window.VGPrefs.set('win1', { k }); drawArena(X); const f = b.querySelector('[aria-pressed="true"]'); if (f) f.focus({ preventScroll: true }); }); sg.append(q); }); b.append(sg); }
    const more = el('button', 'btn-line', 'ดูหุ้นหลายตัว แยกซิ่งกับถือยาว'); more.type = 'button'; more.addEventListener('click', () => window.VGNav && window.VGNav.open('invest', 'pick'));
    if (kind === 'race') { drawRacer(b, X); b.append(more); return; }
    if (!w.s) { b.append(say('เดือนนี้ไม่มีหุ้นตัวไหนผ่านครบ เอาเงินส่วนนี้ไปซื้อดัชนีแทน')); return; }
    const k = stock(w.s), r = V.s[w.s] || {}, p = k ? k.price : null, at = r.at, sell = r.fair * 1.2;
    b.append(winHead(w.s, k));
    if (!(at > 0 && p)) { b.append(say(`ตอนนี้ยังไม่ซื้อ: ${r.w ? r.w.join(' · ') : 'ไม่มีข้อมูลงบ'}`)); return; }
    b.append(say(p <= at ? 'ราคายังอยู่ในช่วงซื้อ' : p < sell ? 'ราคาเลยช่วงซื้อแล้ว ใครมีให้ถือ ใครไม่มีให้รอ' : 'ราคาถึงจุดขายแล้ว ใครมีให้ขาย', 'by-lead'), ruler(p, Math.min(p, at) * 0.7, Math.max(sell * 1.18, p * 1.05), [['ซื้อได้', 'buy', at], ['ถือไว้', 'hold', sell], ['ขาย', 'sell', Math.max(sell * 1.18, p * 1.05)]], `ซื้อได้ไม่เกิน ${usd(at)} ขายเมื่อถึง ${usd(sell)}`));
    b.append(steps([
      ['ซื้อ', `เมื่อราคาไม่เกิน ${usd(at)} (${thb(at)})${room(X, w.s, 0.1)}`],
      ['ถือ', `ได้นานสุดถึง${MON(`${+w.m.slice(0, 4) + 5}-${w.m.slice(5)}`)} เช็กเดือนละครั้ง ราคาตกอย่างเดียวไม่ต้องขาย`],
      ['ขายทำกำไร', `ขายทั้งหมดเมื่อราคาถึง ${usd(sell)} (${thb(sell)}) หรือ ${sell >= p ? '+' : ''}${((sell / p - 1) * 100).toFixed(0)}% จากราคาตอนนี้`],
      ['ขายหนี', 'ขายทั้งหมดเมื่องบข้อใดข้อหนึ่งด้านล่างพัง ไม่ต้องรอราคา'],
    ]));
    const c = el('ul', 'by-chk'), ck = (n, t, v, bad) => { const l = el('li'), a = el('span', null, n); a.append(el('small', null, t)); l.append(a, el('b', null, v), el('span', 'tag ' + (bad ? 'trap' : 'buy'), bad ? 'ขาย' : 'ยังดี')); c.append(l); }, loss = (r.w || []).includes('ขาดทุน');
    ck('กำไรทั้งปี', 'ขายเมื่อขาดทุน', loss ? 'ขาดทุน' : 'มีกำไร', loss); ck('หนี้เทียบกำไร', 'ขายเมื่อเกิน 4 เท่า', r.lev == null ? 'ไม่มีข้อมูล' : `${r.lev} เท่า`, r.lev == null || r.lev > 4); ck('ยอดขายเทียบปีก่อน', 'ขายเมื่อลดเกิน 10%', `${r.rg > 0 ? '+' : ''}${r.rg}%`, r.rg < -10); b.append(c);
    b.append(say('ลองย้อนหลัง 173 เดือน เงิน 1 บาทโตเป็น 2.97 บาท ดัชนีได้ 3.01 บาท คือยังไม่ชนะดัชนี จึงใช้แค่เงินส่วนเล็ก'));
    b.append(fold('ทำไมตัวนี้ชนะ', say(`ลงสนาม ${w.n[0]} ตัว เหลือที่มีกำไร ${w.n[1]} ยอดขายไม่ลด ${w.n[2]} หนี้ไม่หนัก ${w.n[3]} ราคาถูกกว่ามูลค่าเกิน 25% ${w.n[4]} แล้วเลือกตัวที่คะแนนงบสูงสุด มูลค่าที่คำนวณได้คือ ${usd(r.fair)}`), say('ผู้ชนะที่ถือครบ 3 ปีชนะดัชนี 42 ใน 100 ตัว ตัวแย่สุดลง 51%')));
    const o = past(AR.log, () => 'ถืออยู่'); if (o) b.append(o);
  };
  /* this month's single winners, for the control panel */
  const now = () => {
    const o = [], Z = RA && RA.log[RA.log.length - 1], W = AR && AR.log[AR.log.length - 1];
    if (Z && Z.s) { const k = stock(Z.s), p = k ? k.price : Z.l, stop = Math.max(Z.top, p) * 0.75; o.push({ n: 'กึ่งซิ่ง', s: Z.s, p, at: Z.p * 1.05, sell: `ต่ำกว่า ${usd(stop)}`, bad: !!Z.out || p <= stop }); }
    if (W && W.s && V && V.s[W.s] && V.s[W.s].at > 0) { const k = stock(W.s), r = V.s[W.s]; if (k) o.push({ n: 'ถูกและงบดี', s: W.s, p: k.price, at: r.at, sell: `ถึง ${usd(r.fair * 1.2)}`, bad: k.price >= r.fair * 1.2 }); }
    return o;
  };
  /* why a stock that was a racy winner has to be sold now, or null */
  const exit = (s) => { const x = RA && [...RA.log].reverse().find((v) => v.s === s); if (!x) return null; const k = stock(s), p = k ? k.price : x.l, stop = Math.max(x.top, p) * 0.75; return x.out ? `ผู้ชนะกึ่งซิ่งถึงจุดขายแล้ว เพราะ${x.out.why}` : p <= stop ? `ราคาหลุดจุดขาย ${usd(stop)}` : null; };
  const mode = () => (window.VGPrefs ? window.VGPrefs.get('buy', {}) : {}).mode || '';
  const draw = () => {
    const box = $('by-out'); if (!box || !box.offsetParent) return; if (!V && !err) { load(); return; } loadR(); box.replaceChildren();
    const m = mode(), four = m === 'four', sg = el('div', 'seg by-seg'); sg.setAttribute('role', 'group'); sg.setAttribute('aria-label', 'เลือกแบบลงทุน');
    [['four', 'หุ้น 4 กอง'], ['one', 'ดัชนีอย่างเดียว']].forEach(([k, n]) => { const q = el('button', null, n); q.type = 'button'; q.setAttribute('aria-pressed', String(k === m)); q.addEventListener('click', () => { window.VGPrefs.set('buy', { mode: k }); draw(); }); sg.append(q); });
    box.append(sg); if (!m) box.append(say('เลือกแบบก่อน แล้วระบบจะบอกว่าเดือนนี้ต้องซื้ออะไร กี่บาท', 'by-lead'));
    const cmp = el('table', 'by-cmp'), tr = (c, t) => { const r = el('tr'); c.forEach((x, i) => { const y = el(i && t !== 'th' ? 'td' : 'th', null, x); y.scope = t === 'th' ? 'col' : 'row'; if (i && t !== 'th') y.removeAttribute('scope'); r.append(y); }); return r; };
    cmp.append(tr(['ผลในอดีต', '4 กอง', 'ดัชนี'], 'th'), tr(['ได้ต่อปี ตั้งแต่ปี 2518', '13.3%', '12.7%']), tr(['ได้ต่อปี ตั้งแต่ปี 2543', '9.8%', '8.4%']), tr(['เคยลงลึกสุด', '−49%', '−50%']));
    const X = window.VGMix ? window.VGMix.calc() : null, on = X && !X.wait && X.total && (X.add > 0.5 || Math.abs(X.buy) > 0.5), go = (t) => { const b = el('button', 'btn-line', t); b.type = 'button'; b.addEventListener('click', () => window.VGNav && window.VGNav.open('invest', 'ov')); return b; };
    if (m && X && X.wait) box.append(head('เดือนนี้ทำอะไร'), say('กำลังโหลดราคาและค่าเงิน…'));
    else if (m) {
      const rs = four ? plan(X && !X.wait ? X : { stock: 0, buy: 0 }) : [{ s: 'SPX', n: MIX[0][1], d: MIX[0][3], buy: on ? Math.max(0, X.buy) : 0 }], T = X && !X.wait ? X.stock + Math.max(0, X.buy) : 0;
      box.append(head('เดือนนี้ทำอะไร'));
      if (!on) box.append(say('ยังไม่ได้ใส่เงินของเดือนนี้ ใส่ก่อนแล้วยอดซื้อจะขึ้นตรงนี้'), go('ใส่เงินเดือนนี้'));
      else {
        box.append(el('div', 'hbig by-big', window.VGMix.line(X)));
        if (X.buy > 0.5) { const u = el('ul', 'by-list'); rs.filter((r) => r.buy >= 1).forEach((r) => u.append(act(`ซื้อ ${r.n}`, null, baht(r.buy)))); box.append(u, say('เปิดแอปที่ใช้ซื้อหุ้น ค้นชื่อย่อ แล้วใส่ยอดตามนี้')); }
        else box.append(say(X.buy < -0.5 ? 'หุ้นเกินสัดส่วนที่ตั้งไว้ ยอดที่ต้องขายอยู่ในแผงควบคุม' : 'เดือนนี้ไม่ต้องซื้อหุ้นเพิ่ม'), go('เปิดแผงควบคุม'));
      }
      if (four) {
        const u = el('ul', 'by-funds'); MIX.forEach(([s]) => u.append(fundRow(rs.find((r) => r.s === s), T)));
        box.append(head('4 กองตอนนี้'), say('แถบสีคือที่มีอยู่ ขีดแรกคือเป้า ขีดที่สองคือจุดแบ่งกำไร หุ้นรายตัวที่ถืออยู่นับรวมในช่องดัชนี'), u);
      }
      box.append(head('ตั้งแต่ซื้อจนถึงขาย'), steps([
        ['ซื้อ', four ? 'ทุกเดือน ไม่ต้องรอจังหวะราคา ซื้อกองที่ต่ำกว่าเป้ามากสุดก่อน' : 'ทุกเดือน ไม่ต้องรอจังหวะราคา ซื้อกองดัชนีกองเดียว'],
        ['ถือ', '10 ปีขึ้นไป ราคาตกไม่ต้องขาย ให้ซื้อต่อตามปกติ เคยลงลึกสุดราวครึ่งหนึ่ง'],
        ['แบ่งกำไร', four ? 'GDE เกิน 25% AVUV หรือ MTUM เกิน 12.5% ของส่วนหุ้น ให้ขายแค่ส่วนที่เกินเป้า ไปซื้อกองที่ต่ำกว่าเป้า ในอดีตเกิดราว 1 ครั้งใน 30 ปีเมื่อซื้อเพิ่มทุกเดือน' : 'ไม่ต้องขายระหว่างทาง กำไรทบอยู่ในกองเอง'],
        ['ขาย', 'เริ่ม 3 ปีก่อนวันใช้เงิน ขายปีละ 1 ใน 3 เก็บเป็นเงินสด จะได้ไม่ต้องขายหมดตอนตลาดตก'],
      ]));
    }
    box.append(m ? fold('ผลในอดีตเทียบกับดัชนี', cmp, say('หลังหักต้นทุน ไม่รวมเงินสด ไม่ใช่การรับประกัน ปี 2518–2542 แบบ 4 กองแพ้ดัชนี (17.1% กับ 17.5%) และชนะ 57% ของทุกช่วง 10 ปี'), say('GDE ใช้สัญญาทองล่วงหน้า ถ้าหุ้นกับทองลงพร้อมกันจะลงแรงกว่าหุ้นอย่างเดียว')) : cmp);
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
  document.addEventListener('vg:ready', () => { load(); loadR(); }); window.VGBuy = { get, load, loadR, tag, draw, px, rp: (s) => (RC && RC[s] && RC[s].p) || null, plan, now, exit, mode, MIX, TAKE, fair: (s) => (V && V.s[s] && V.s[s].fair != null ? V.s[s].fair : null), ui: { el, usd, baht, say, head, fold, steps, act, stock, held, mon: MON } }; later();
})();
