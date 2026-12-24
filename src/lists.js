/* invest → page `pick` "คัดหุ้น" (window.VGLists): two monthly lists of up to 10 stocks from docs/lists.json (tools/lists.py), "ซิ่ง" and "ถือยาว".
   Rules locked and replayed 24 Dec 2026, average of 4 pick days a month. race: +2.7 % per batch over the S&P 500 (+1.8 since 2019), passed. long: +6.9 % per 3 years, but -8.1 since 2019, failed.
   The replay table stays on screen next to the names. Survivorship: only stocks still in the index were replayed. Never places orders. */
(() => {
  const $ = (id) => document.getElementById(id), B = window.VGBuy, { el, usd, baht, say, head, fold, steps, act, stock, held, mon } = B.ui;
  let L = null, err = '', busy = false;
  const load = () => { if (L || busy) return; busy = true; fetch('lists.json?v=' + ((window.VG && window.VG.updated) || Date.now())).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).then((j) => { L = j; err = ''; }).catch(() => { err = 'โหลดรายชื่อไม่ได้ ลองเปิดหน้านี้ใหม่'; }).finally(() => { busy = false; draw(); document.dispatchEvent(new Event('vg:lists')); }); };
  const K = {
    race: { n: 'ซิ่ง', cap: 0.1, lead: 'หุ้นยอดขายโตที่ราคากำลังวิ่ง ถือไม่เกิน 12 เดือน',
      res: [['ชุดที่ได้กำไร', '68 ใน 100', '63 ใน 100'], ['ชุดที่ชนะดัชนี', '52 ใน 100', '42 ใน 100'], ['เฉลี่ยเทียบดัชนี', '+2.7%', '+1.8%'], ['หุ้นที่แย่สุด', '−37%', '−37%']],
      sum: 'ผ่านเกณฑ์ที่ตั้งไว้ แต่ชนะดัชนีแบบฉิวเฉียด กำไรมาจากหุ้นไม่กี่ตัวที่วิ่งไกล จึงต้องซื้อทั้งกลุ่ม ไม่เลือกแค่ตัวเดียว',
      how: ['มีกำไรและหนี้ไม่หนัก', 'ยอดขายโตเกิน 10%', 'ราคาอยู่ขาขึ้น', 'แกว่งแรงพอดี'], sort: 'แล้วเรียงตามแรงราคา 12 เดือนที่ไม่นับเดือนล่าสุด' },
    long: { n: 'ถือยาว', cap: 0.2, lead: 'หุ้นงบดีที่ยอดขายยังโต ถือได้ถึง 3 ปี',
      res: [['ชุดที่ได้กำไร', '99 ใน 100', '97 ใน 100'], ['ชุดที่ชนะดัชนี', '66 ใน 100', '37 ใน 100'], ['เฉลี่ยเทียบดัชนี', '+6.9%', '−8.1%'], ['หุ้นที่แย่สุด', '−79%', '−65%']],
      sum: 'เคยได้กำไรเกือบทุกชุดเมื่อถือ 3 ปี แต่ตั้งแต่ปี 2562 ได้น้อยกว่าดัชนี ถ้าอยากได้ผลตอบแทนสูงสุดแบบถือยาว ดัชนีดีกว่า',
      how: ['มีกำไรและหนี้ไม่หนัก', 'ยอดขายโตเกิน 5%', 'ราคาอยู่ขาขึ้น'], sort: 'แล้วเรียงตามคะแนนงบ ไม่ได้คัดว่าราคาถูก' },
  };
  const kind = () => ((window.VGPrefs ? window.VGPrefs.get('pick', {}) : {}).k === 'long' ? 'long' : 'race');
  const pct = (v) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v)}%`;
  /* state of one pick today: [tag text, tag class] */
  const state = (x, k) => {
    const q = stock(x.s), p = q ? q.price : x.l, top = Math.max(x.top, p), stop = top * 0.75, at = x.p * 1.05;
    const t = x.out || (k === 'race' && p <= stop) ? ['ขาย', 'trap'] : held(x.s) > 0 ? ['มีแล้ว ถือไว้', 'skip'] : p <= at ? ['ซื้อได้', 'buy'] : ['เลยจุดซื้อ', 'watch'];
    return { q, p, stop, at, t };
  };
  const card = (x, k) => {
    const { q, p, stop, at, t } = state(x, k), li = el('li', 'pk-i'), b = el(q ? 'button' : 'div', 'pk-b'); if (q) { b.type = 'button'; b.addEventListener('click', () => document.dispatchEvent(new CustomEvent('vg:open', { detail: x.s }))); }
    const h = el('span', 'pk-h'), a = el('span'); a.append(el('b', null, x.s), el('small', null, q ? q.name : '')); h.append(a, el('span', 'by-num', usd(p)), el('span', 'tag by-tag ' + t[1], t[0]));
    const g = el('span', 'pk-g'), c = (n, v) => { const d = el('span'); d.append(el('small', null, n), el('b', null, v)); g.append(d); };
    c('ซื้อไม่เกิน', usd(at)); if (k === 'race') { c('ขายเมื่อต่ำกว่า', usd(stop)); c('ราคา 12 เดือน', pct(x.m12)); } else { c('หนี้เทียบกำไร', `${x.lev} เท่า`); c('ยอดขายโต', pct(x.rg)); }
    b.append(h, g); if (x.out) b.append(el('small', 'pk-n', `ระบบให้ขายแล้วที่ ${usd(x.out.p)} เพราะ${x.out.why}`));
    else if (k === 'long') { const f = B.fair(x.s); if (f != null && f < p) b.append(el('small', 'pk-n', f > 0 ? `ราคาสูงกว่ามูลค่าที่คำนวณได้ (${usd(f)})` : 'คำนวณมูลค่าจากเงินสดไม่ได้')); }
    li.append(b); return li;
  };
  const draw = () => {
    const box = $('pk-out'); if (!box || !box.offsetParent) return; if (!L && !err) { load(); return; } if (err) { box.replaceChildren(el('div', 'empty', err)); return; }
    B.load(); const k = kind(), D = K[k], bs = L[k] || [], cur = bs[bs.length - 1], focus = box.contains(document.activeElement) && document.activeElement.closest('.by-seg'); box.replaceChildren();
    const sg = el('div', 'seg by-seg'); sg.setAttribute('role', 'group'); sg.setAttribute('aria-label', 'เลือกกลุ่มหุ้น'); Object.keys(K).forEach((x) => { const q = el('button', null, K[x].n); q.type = 'button'; q.setAttribute('aria-pressed', String(x === k)); q.addEventListener('click', () => { window.VGPrefs.set('pick', { k: x }); draw(); }); sg.append(q); }); box.append(sg); if (focus) sg.querySelector('[aria-pressed="true"]').focus({ preventScroll: true });
    if (!cur || !cur.it.length) { box.append(head(cur ? mon(cur.m) : 'ยังไม่มีรายชื่อ'), say('เดือนนี้ไม่มีหุ้นผ่านกฎ เอาเงินส่วนนี้ไปซื้อดัชนีแทน')); return; }
    const X = window.VGMix ? window.VGMix.calc() : null, tot = X && !X.wait && X.total ? X.total * D.cap : null, mine = cur.it.reduce((s, x) => s + held(x.s), 0);
    box.append(head(`${cur.it.length} ตัวของเดือน${mon(cur.m)}`), say(D.lead, 'by-lead'), say(D.sum));
    box.append(say(tot == null ? `ซื้อเท่ากันทุกตัว รวมทั้งกลุ่มไม่เกิน ${D.cap * 100}% ของพอร์ต` : `ซื้อเท่ากันทุกตัว ตัวละราว ${baht(tot / cur.it.length)} รวมทั้งกลุ่มไม่เกิน ${baht(tot)} หรือ ${D.cap * 100}% ของพอร์ต${mine > 0 ? ` ตอนนี้มีแล้ว ${baht(mine)}` : ''}`));
    const u = el('ul', 'pk-l'); cur.it.forEach((x) => u.append(card(x, k))); box.append(u);
    box.append(head('ตั้งแต่ซื้อจนถึงขาย'), steps(k === 'race' ? [
      ['ซื้อ', 'ตัวที่ขึ้นป้าย "ซื้อได้" ใส่เงินเท่ากันทุกตัว ตัวที่เลยจุดซื้อแล้วไม่ต้องไล่'],
      ['ถือ', 'ไม่เกิน 12 เดือน เว็บเช็กจุดขายให้ทุกวันหลังตลาดปิด'],
      ['ล็อกกำไร', 'จุดขายขยับขึ้นตามราคาสูงสุด ห่าง 25% เสมอ ราคาขึ้นราว 33% เมื่อไหร่ จุดขายจะเท่าทุน'],
      ['ขาย', 'ขายทั้งตัวเมื่อราคาปิดต่ำกว่าจุดขาย หรือครบ 12 เดือน'],
    ] : [
      ['ซื้อ', 'ตัวที่ขึ้นป้าย "ซื้อได้" ใส่เงินเท่ากันทุกตัว ตัวที่เลยจุดซื้อแล้วไม่ต้องไล่'],
      ['ถือ', 'ได้ถึง 3 ปี ราคาตกอย่างเดียวไม่ต้องขาย'],
      ['ขายหนี', 'ขายทั้งตัวเมื่อขาดทุนทั้งปี หนี้เกิน 4 เท่าของกำไร หรือยอดขายลดเกิน 10%'],
      ['ขายทำกำไร', 'ครบ 3 ปีให้ขาย แล้วซื้อชุดใหม่หรือย้ายไปดัชนี'],
    ]));
    const t = el('table', 'by-cmp'), tr = (c, h) => { const r = el('tr'); c.forEach((x, i) => { const y = el(h || !i ? 'th' : 'td', null, x); if (h || !i) y.scope = h ? 'col' : 'row'; r.append(y); }); return r; };
    t.append(tr([k === 'race' ? 'ถือสูงสุด 12 เดือน' : 'ถือสูงสุด 3 ปี', 'ทั้งหมด', '2562 มา'], 1)); D.res.forEach((r) => t.append(tr(r))); box.append(head('เคยได้ผลแค่ไหน'), t);
    box.append(fold('คัดยังไง', say(`ลงสนาม ${cur.n[0]} ตัว ${D.how.map((x, i) => `${x} เหลือ ${cur.n[i + 1]}`).join(' ')} ${D.sort} ไม่เกิน 3 ตัวต่อหมวด`), say('ลองย้อนหลังทุกเดือนตั้งแต่ปี 2555 หักค่าซื้อขายแล้ว ใช้งบเท่าที่รู้ในวันนั้น แต่ไม่มีหุ้นที่ถูกถอดออกจาก S&P 500 ไปแล้ว ของจริงจึงอาจแย่กว่านี้'), say(k === 'race' ? 'ถ้าข่าวร้ายออกตอนตลาดปิด ราคาอาจเปิดต่ำกว่าจุดขายมาก ขาดทุนจึงเกิน 25% ได้' : 'จุดซื้อและเพดานเงินตั้งไว้คุมความเสี่ยง ไม่ได้ทดสอบ')));
    bs.slice(0, -1).reverse().forEach((b) => { const v = el('ul', 'by-list'); b.it.forEach((x) => { const { p, stop } = state(x, k), z = x.out ? x.out.p : p; v.append(act(x.s, x.out ? `ขายแล้ว ${x.out.why}` : k === 'race' ? `ถืออยู่ ขายเมื่อต่ำกว่า ${usd(stop)}` : 'ถืออยู่ งบยังดี', pct(Math.round((z / x.p - 1) * 100)))); }); box.append(fold(`ชุดเดือน${mon(b.m)}`, v)); });
  };
  let t = 0; const later = () => { clearTimeout(t); t = setTimeout(draw, 60); };
  ['vg:ready', 'vg:data', 'vg:view', 'vg:mix', 'vg:prefs'].forEach((e) => document.addEventListener(e, later));
  /* the list a stock is in this month, so other pages never contradict it */
  const find = (s) => { if (!L) return null; for (const k of Object.keys(K)) { const b = (L[k] || [])[L[k].length - 1], x = b && b.it.find((v) => v.s === s); if (x && !x.out) { const { stop, at } = state(x, k); return { n: K[k].n, why: `อยู่ในรายชื่อ${K[k].n}เดือนนี้ ซื้อไม่เกิน ${usd(at)} ${k === 'race' ? `ขายเมื่อต่ำกว่า ${usd(stop)}` : 'ขายเมื่องบพังหรือครบ 3 ปี'}` }; } } return null; };
  /* for the control panel: both lists of this month, the list a held stock came from, and why it has to be sold now */
  const now = () => (L ? Object.keys(K).map((k) => { const b = (L[k] || [])[L[k].length - 1]; return { k, n: K[k].n, cap: K[k].cap, m: b && b.m, all: b ? b.it.length : 0, ok: b ? b.it.filter((x) => !x.out && state(x, k).t[1] === 'buy').map((x) => x.s) : [] }; }) : []);
  const seek = (s) => { if (L) for (const k of Object.keys(K)) for (const b of [...(L[k] || [])].reverse()) { const x = b.it.find((v) => v.s === s); if (x) return { k, x }; } return null; };
  const group = (s) => { const r = seek(s); return r ? r.k : null; };
  const exit = (s) => { const r = seek(s); if (!r) return null; if (r.x.out) return `อยู่ในรายชื่อ${K[r.k].n} และถึงจุดขายแล้ว เพราะ${r.x.out.why}`; const { p, stop } = state(r.x, r.k); return r.k === 'race' && p <= stop ? `ราคาหลุดจุดขาย ${usd(stop)}` : null; };
  document.addEventListener('vg:ready', load); window.VGLists = { draw, load, fail: () => !!err, find, now, group, exit, K }; later();
})();
