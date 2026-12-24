/* invest (window.VGWin): the monthly-saving simulator. Its controls and result (#wn-out) sit on the control panel, the levers (#wn-lev) on the plan page. Also a live race of every asset class
   (docs/race.json from tools/race.py), the audit of 34 ways to make money (2026-12-24) and a cap for risky money. Never places orders.
   sim(): 2,000 paths of 24-month blocks drawn from real US stock months, seed 19, shifted so stocks grow g % a year; cash 1.6 % a year.
   MKT = US market total return per month × 1000, 192701–202610, from Kenneth French Data Library (minus 0.05 % a year). Settings: VGPrefs.win {start, add, years, target, g}. */
(() => {
  const $ = (id) => document.getElementById(id);
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const svg = (t, a) => { const e = document.createElementNS('http://www.w3.org/2000/svg', t); Object.entries(a).forEach(([k, v]) => e.setAttribute(k, v)); return e; };
  const MKT = '2 44 4 7 57 -21 75 23 50 -41 68 24 -3 -15 91 45 17 -46 9 70 31 18 123 4 49 1 -6 17 -59 102 47 87 -52 -197 -125 15 59 27 74 -18 -14 -158 43 3 -126 -88 -28 -76 65 109 -64 -100 -133 139 -66 4 -291 80 -89 -135 -13 57 -111 -180 -206 -8 336 371 -29 -132 -59 44 12 -153 31 388 214 131 -96 120 -106 -84 100 18 126 -25 1 -18 -73 27 -109 56 -2 -17 83 4 -35 -20 -37 91 35 59 76 26 26 70 49 46 69 25 10 -82 52 24 67 10 10 71 33 2 34 11 -2 -73 -8 -42 89 -49 -136 -96 -83 -43 5 59 -239 145 -39 239 73 -27 8 78 -18 42 -60 35 -120 -2 68 -54 102 -67 169 -6 -37 30 -24 15 21 2 -220 67 32 22 24 30 -16 7 -42 -15 8 -54 13 58 58 -2 -9 -53 -20 -49 8 -25 -66 -44 60 27 35 18 26 68 1 51 71 62 61 8 57 18 -48 13 24 -12 -59 63 17 4 25 -17 51 55 -15 16 0 2 17 41 20 62 -39 78 17 4 -22 62 48 39 54 12 62 -58 59 42 39 -39 -27 -65 -102 -14 0 50 13 -11 -17 -48 -10 53 41 -17 -5 25 -20 30 -39 -44 81 36 73 -1 -51 2 -30 60 -93 33 2 -29 40 -19 -30 1 55 26 31 31 18 51 17 15 12 39 43 -59 14 48 50 -2 27 55 57 14 -22 51 -23 -24 72 45 9 -23 6 33 17 -24 44 -50 35 40 11 -6 -18 -4 61 31 -1 -1 -12 -26 7 -17 26 -44 4 48 28 2 53 17 37 43 31 11 50 -24 64 -17 94 55 6 30 -1 33 12 65 19 4 -2 -25 72 17 -28 40 68 5 -50 37 50 -30 -50 7 5 34 -34 -19 23 45 37 -6 9 -49 -58 -41 25 -37 49 -13 32 31 25 29 44 19 49 28 32 54 9 12 5 39 19 -1 34 -12 -46 15 18 29 -66 14 -12 -15 33 23 -22 32 -58 -5 49 49 64 38 31 5 26 -29 30 28 -19 28 47 0 -37 20 -5 -64 -85 -83 65 24 -50 2 111 12 52 -22 33 47 20 -18 -2 53 -14 27 -5 20 24 18 16 3 16 15 19 -12 29 8 3 3 37 8 -9 33 -4 -50 17 29 31 28 4 15 11 -8 -20 25 -53 -10 -12 -75 -6 43 18 6 86 12 44 43 -39 26 50 -7 35 -27 8 34 -36 -34 6 94 27 10 -22 17 44 8 58 -36 -8 -53 31 21 3 -68 -64 51 -23 57 -32 -20 -75 57 -4 -105 -63 -52 74 51 48 -18 50 62 52 18 44 34 -38 4 -41 42 -4 -40 0 92 27 31 8 5 15 -22 -4 35 -7 9 50 10 -29 -45 -9 -51 -25 -11 57 -31 55 -1 -122 14 5 1 -22 -44 -40 -22 -74 -87 -110 166 -39 -28 143 60 31 47 56 53 -62 -24 -36 58 30 -12 126 7 28 -11 -10 44 -7 -1 25 -20 8 61 -36 -16 -9 5 -11 52 -13 -13 1 -40 44 7 -56 -10 33 85 22 -13 57 42 -8 -113 33 17 49 -28 66 7 -13 47 17 62 -1 -72 63 28 64 -4 -117 52 61 36 69 24 30 20 105 -32 -40 18 48 -11 13 -10 -2 -58 -59 60 44 -28 -24 -49 -9 43 -29 -22 -21 119 17 120 53 12 42 32 35 75 11 38 -33 2 17 -26 28 -11 -12 -39 13 3 -51 26 -19 112 1 1 -11 24 86 18 -2 -3 57 19 -1 -6 -40 47 71 45 13 77 55 -9 50 15 -60 65 -82 51 16 -28 129 48 21 -17 5 43 43 39 -22 -226 -74 73 44 52 -18 10 2 52 -7 -26 40 18 -16 21 67 -17 22 49 42 -7 78 21 -1 -30 17 18 -72 17 25 -28 91 -5 -13 -94 -56 -12 70 31 51 78 31 2 41 -46 47 28 -12 17 -38 113 -2 13 -22 15 5 -21 40 -22 14 12 43 18 11 3 25 -28 31 5 -1 39 1 16 -16 19 31 -24 -46 9 8 -28 30 45 -19 18 -36 13 22 40 27 25 33 31 41 10 38 -11 44 14 27 17 12 25 28 -7 -55 32 54 13 67 -13 55 -1 -47 45 71 45 77 -37 58 -34 33 18 5 74 52 12 -27 36 -20 -157 66 74 65 66 39 -37 39 48 -21 52 -31 -9 -24 65 38 82 -43 28 56 -60 -39 50 -21 75 -49 -21 -103 18 39 -97 -68 83 9 -17 -19 -62 -89 27 78 18 -12 -21 45 -50 -11 -70 -80 7 -101 81 62 -56 -26 -19 11 82 60 14 23 23 -12 61 14 43 22 14 -13 -18 12 18 -41 3 18 16 48 37 -26 21 -17 -24 39 8 41 -10 7 -18 38 2 34 1 19 11 -31 1 -4 25 22 36 21 12 18 -16 11 39 37 -15 -33 14 36 20 -44 -7 -61 -29 -8 48 21 -82 -5 18 -92 -172 -77 18 -81 -101 90 102 52 4 78 33 41 -26 57 28 -34 34 63 20 -79 -56 69 -48 95 39 6 68 20 35 4 29 -13 -18 -24 -60 -76 113 -3 8 50 44 31 -8 -62 39 8 25 27 -18 8 12 55 12 40 15 28 -12 57 -27 37 42 31 28 -33 47 4 -2 20 26 -20 42 -20 25 26 -1 -31 61 -11 6 14 -15 16 -60 -31 78 6 -21 -57 -1 69 9 18 0 39 5 3 -20 49 18 19 35 2 11 11 8 19 2 25 23 31 10 58 -35 -22 5 29 7 34 37 3 -74 19 -94 86 36 13 42 -67 72 14 -23 16 23 41 30 1 -80 -132 136 56 24 58 76 -37 -21 124 46 -1 28 32 49 3 27 14 29 -44 67 -16 32 -61 -23 31 -94 -3 -84 96 -36 -91 81 49 -60 70 -22 30 10 8 69 36 -19 -48 -27 93 53 11 54 32 -42 48 32 16 21 21 -5 69 -28 32 -21 -60 -4 66 53 24 21 38 24 2 1 15 -9 -50 103 54 -7 -12 31 -7 -9'.split(' ').map((x) => x / 1000);
  const CASH = 0.016, FEE = 0.001, N = 2000, BLK = 24, DEF = { start: '', add: '', years: 15, target: '', g: 7 };
  const GEO = Math.exp(MKT.reduce((s, r) => s + Math.log1p(r), 0) / MKT.length * 12);
  const baht = (v) => (v == null || !isFinite(v) ? '–' : (v < 0 ? '-' : '') + Math.round(Math.abs(v)).toLocaleString('th-TH') + ' บาท');
  const short = (v) => (Math.abs(v) >= 1e6 ? (v / 1e6).toFixed(Math.abs(v) >= 1e7 ? 0 : 2) + ' ล้าน' : Math.abs(v) >= 1e4 ? Math.round(v / 1e3) + ' พัน' : Math.round(v).toLocaleString('th-TH'));
  const rb = (v) => baht(Math.abs(v) >= 1e5 ? Math.round(v / 1e3) * 1e3 : Math.round(v / 100) * 100); /* simulated money: no false precision */
  /* the goal page used to keep its own target and monthly amount (VGPrefs.goal): use them until new ones are typed here */
  const get = () => { const P = window.VGPrefs, w = { ...DEF, ...(P ? P.get('win', {}) : {}) }, o = P ? P.get('goal', {}) || {} : {}; if (w.target === '' && +o.t > 0) w.target = +o.t; if (w.add === '' && +o.m > 0 && P.get('goal', null)) w.add = +o.m; return w; };
  const put = (o) => { window.VGPrefs.set('win', o); document.dispatchEvent(new Event('vg:mix')); };

  /* same random months for every scenario, so differences come from the choice and not from luck */
  let PICK = null;
  const picks = (months) => {
    if (PICK && PICK.months >= months) return PICK;
    let a = 19; const rnd = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const nb = Math.ceil(480 / BLK), p = new Uint16Array(N * nb); for (let i = 0; i < p.length; i++) p[i] = Math.floor(rnd() * MKT.length); PICK = { months: 480, nb, p }; return PICK;
  };
  const sim = ({ start, add, years, share, g = 7, fee = FEE, target = 0 }, yearly) => {
    const months = Math.round(years * 12), P = picks(months), L = MKT.length, k = Math.pow((1 + g / 100) / GEO, 1 / 12), c = Math.pow(1 + CASH, 1 / 12) - 1, f = 1 - fee / 12;
    const out = new Float64Array(N), Y = yearly ? Array.from({ length: years }, () => new Float64Array(N)) : null;
    for (let i = 0; i < N; i++) {
      let w = start;
      for (let m = 0; m < months; m++) { const r = (1 + MKT[(P.p[i * P.nb + Math.floor(m / BLK)] + m % BLK) % L]) * k - 1; w = (w + add) * (1 + share * r + (1 - share) * c) * f; if (Y && (m + 1) % 12 === 0) Y[(m + 1) / 12 - 1][i] = w; }
      out[i] = w;
    }
    const q = (a, z) => a[Math.min(N - 1, Math.floor(z * N))], paid = start + add * months; out.sort();
    let hit = 0, loss = 0; for (let i = 0; i < N; i++) { if (out[i] >= target) hit++; if (out[i] < paid) loss++; }
    return { p10: q(out, 0.1), p50: q(out, 0.5), p90: q(out, 0.9), hit: hit / N, loss: loss / N, paid, years: Y ? Y.map((a) => { a.sort(); return [q(a, 0.1), q(a, 0.5), q(a, 0.9)]; }) : null };
  };
  const base = () => {
    const s = get(), X = window.VGMix ? window.VGMix.calc() : null, auto = X && !X.wait ? X.stock + X.cash : 0, n = (v, d) => (v !== '' && isFinite(+v) && +v >= 0 ? +v : d);
    return { s, auto, start: auto, add: n(s.add, (X && +X.s.add) || 1000), years: Math.min(40, Math.max(1, Math.round(n(s.years, 15)))), target: n(s.target, 1e6), share: X ? X.s.share / 100 : 0.7, g: s.g };
  };
  /* result for the current settings, kept until a setting or the value of the money changes */
  let key0 = '', res0 = null;
  const now = () => { const b = base(), k = [Math.round(b.start), b.add, b.years, b.target, b.share, b.g].join(); if (k !== key0) { res0 = sim(b, true); key0 = k; } return { b, r: res0 }; };
  const levers = (b) => {
    const r0 = sim(b), L = [['ลงเพิ่มเดือนละ 1,000 บาท', { add: b.add + 1000 }], ['ลงต่ออีก 5 ปี', { years: b.years + 5 }, b.years <= 35], ['เติมก้อนเดียว 10,000 บาทวันนี้', { start: b.start + 10000 }],
      ['ถือหุ้น 100% แทนแผนเดิม', { share: 1 }, b.share < 1], ['เลือกหุ้นเก่งกว่าตลาดปีละ 1% ทุกปี', { g: b.g + 1 }], ['จ่ายค่าธรรมเนียมแพงขึ้นปีละ 1%', { fee: FEE + 0.01 }]];
    return { r0, list: L.filter((x) => x[2] !== false).map(([n, o]) => { const r = sim({ ...b, ...o }); return { n, r, d: r.p50 - r0.p50, bad: r.p10 - r0.p10 }; }).sort((x, y) => y.d - x.d) };
  };

  const chart = (r, b, W) => {
    const H = Math.round(Math.max(210, Math.min(290, W * 0.6))), l = 4, rt = 84, t = 14, bt = 26, Y = [[b.start, b.start, b.start], ...r.years], n = Y.length - 1, top = Math.max(...Y.map((v) => v[2])) * 1.04 || 1, nice = [1, 2, 2.5, 5, 10].map((q) => q * Math.pow(10, Math.floor(Math.log10(top / 3)))).find((q) => top / q <= 4);
    const x = (i) => l + (W - l - rt) * i / n, y = (v) => H - bt - (H - bt - t) * v / top, line = (j) => Y.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v[j]).toFixed(1)}`).join('');
    const box = el('div', 'wn-chart'), s = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `อีก ${b.years} ปี ค่ากลาง ${baht(r.p50)} โชคไม่ดี ${baht(r.p10)} โชคดี ${baht(r.p90)} เงินที่ลงเอง ${baht(r.paid)}` });
    const ys = [0, 1, 2, 3, 4].map((k) => k * nice).filter((v) => v <= top); ys.forEach((v) => { s.append(svg('line', { x1: l, x2: W - rt, y1: y(v), y2: y(v), class: 'wn-grid' })); if (v) { const q = svg('text', { x: l, y: y(v) - 5, class: 'wn-ax' }); q.textContent = short(v); s.append(q); } });
    s.append(svg('path', { d: line(2) + Y.map((v, i) => `L${x(n - i).toFixed(1)},${y(Y[n - i][0]).toFixed(1)}`).join('') + 'Z', class: 'wn-band' }));
    s.append(svg('path', { d: `M${x(0)},${y(b.start)}L${x(n)},${y(r.paid)}`, class: 'wn-paid' }), svg('path', { d: line(1), class: 'wn-mid' }));
    const step = n <= 10 ? 2 : n <= 20 ? 5 : 10; for (let i = 0; i <= n; i += step) { const q = svg('text', { x: x(i), y: H - 6, class: 'wn-ax', 'text-anchor': i ? 'middle' : 'start' }); q.textContent = i ? `ปี ${i}` : 'วันนี้'; s.append(q); }
    const lab = [[r.p90, 'โชคดี'], [r.p50, 'ค่ากลาง'], [r.p10, 'โชคไม่ดี'], [r.paid, 'เงินที่ลงเอง']].map(([v, k]) => ({ v, k, y: y(v) + 5 })).sort((p, q) => p.y - q.y); for (let i = 1; i < lab.length; i++) lab[i].y = Math.max(lab[i].y, lab[i - 1].y + 19);
    const over = lab[lab.length - 1].y - (H - bt + 4); if (over > 0) for (let i = lab.length - 1; i >= 0; i--) lab[i].y = Math.min(lab[i].y, i === lab.length - 1 ? H - bt + 4 : lab[i + 1].y - 19);
    lab.forEach((q) => { const e = svg('text', { x: W - rt + 8, y: q.y, class: 'wn-lab' + (q.k === 'ค่ากลาง' ? ' b' : '') }); e.textContent = q.k; s.append(e); });
    const cr = svg('line', { y1: t, y2: H - bt, class: 'wn-cross', visibility: 'hidden' }), dot = svg('circle', { r: 5, class: 'wn-dot', visibility: 'hidden' }); s.append(cr, dot); const tip = el('div', 'wn-tip'); tip.hidden = true;
    const move = (e) => { const R = s.getBoundingClientRect(), i = Math.max(0, Math.min(n, Math.round(((e.clientX - R.left) / R.width * W - l) / (W - l - rt) * n))), v = Y[i];
      cr.setAttribute('x1', x(i)); cr.setAttribute('x2', x(i)); dot.setAttribute('cx', x(i)); dot.setAttribute('cy', y(v[1])); [cr, dot].forEach((q) => q.setAttribute('visibility', 'visible'));
      tip.replaceChildren(el('b', null, i ? `ปีที่ ${i}` : 'วันนี้'), el('span', null, `ค่ากลาง ${rb(v[1])}`), el('span', null, `ช่วง ${short(v[0])} – ${short(v[2])}`), el('span', null, `ลงเอง ${baht(b.start + b.add * 12 * i)}`)); tip.hidden = false;
      const px = x(i) / W * R.width; tip.style.left = Math.max(0, Math.min(R.width - tip.offsetWidth, px + (px > R.width / 2 ? -tip.offsetWidth - 10 : 10))) + 'px'; };
    const out = () => { tip.hidden = true; [cr, dot].forEach((q) => q.setAttribute('visibility', 'hidden')); };
    s.addEventListener('pointermove', move); s.addEventListener('pointerdown', move); s.addEventListener('pointerleave', out); box.append(s, tip);
    const dt = el('details', 'wn-tab'), tb = el('table'), hd = el('tr'); ['ปี', 'โชคไม่ดี', 'ค่ากลาง', 'โชคดี', 'ลงเอง'].forEach((h) => hd.append(el('th', null, h))); tb.append(hd);
    Y.forEach((v, i) => { if (!i || (i % step && i !== n)) return; const tr = el('tr'); [i, short(v[0]), short(v[1]), short(v[2]), short(b.start + b.add * 12 * i)].forEach((q) => tr.append(el('td', null, String(q)))); tb.append(tr); }); dt.append(el('summary', null, 'ดูเป็นตาราง'), tb); return [box, dt];
  };

  const odds = (v) => (v < 0.005 ? 'ไม่ถึง 1%' : v > 0.995 ? 'เกิน 99%' : Math.round(v * 100) + '%');
  const fill = (e) => e.style.setProperty('--v', (e.value - e.min) / (e.max - e.min) * 100 + '%');
  const draw = () => {
    const box = $('wn-out'); if (!box || !box.offsetParent) return; const { b, r } = now(), busy = document.activeElement;
    [['wn-add', b.add], ['wn-years', b.years], ['wn-target', b.target]].forEach(([id, v]) => { if (busy !== $(id)) $(id).value = v; });
    [['wn-add-r', b.add], ['wn-years-r', b.years], ['wn-g', b.g]].forEach(([id, v]) => { const e = $(id); if (busy !== e) e.value = v; fill(e); }); $('wn-g-o').textContent = b.g + '%'; $('wn-g').setAttribute('aria-valuetext', `ปีละ ${b.g}%`); $('wn-years-r').setAttribute('aria-valuetext', `${b.years} ปี`); $('wn-add-r').setAttribute('aria-valuetext', baht(b.add));
    box.replaceChildren(); if (!b.start && !b.add) { box.append(el('div', 'empty', 'ใส่เงินที่ลงต่อเดือน แล้วจะเห็นว่าเงินโตได้แค่ไหน')); return; }
    const p = el('p', 'cp-lead', `อีก ${b.years} ปี ค่ากลางมีราว`); p.style.margin = '12px 0 0'; box.append(p, el('div', 'cp-big', rb(r.p50))); chart(r, b, Math.max(280, Math.min(560, box.clientWidth || 340))).forEach((q) => box.append(q));
    const d = el('dl', 'cp-kv'), row = (k, v, c) => { const x = el('div', c), z = el('dd'); z.append(el('span', 'cp-n', v)); x.append(el('dt', null, k), z); d.append(x); };
    row('เงินที่ลงเองทั้งหมด', baht(r.paid)); row('กำไรค่ากลาง', rb(r.p50 - r.paid)); row('ถ้าโชคไม่ดี (1 ใน 10) เหลือไม่เกิน', rb(r.p10)); row('โอกาสได้น้อยกว่าที่ลง', Math.round(r.loss * 100) + '%'); row(`โอกาสถึง ${baht(b.target)}`, odds(r.hit), 'sum'); box.append(d); $('cp-live').replaceChildren(el('span', null, `อีก ${b.years} ปี ถึงเป้า ${odds(r.hit)}`), el('b', null, rb(r.p50)));
    box.append(el('p', 'cp-say', `จำลอง 2,000 ครั้ง หักค่าธรรมเนียมแล้ว ยังไม่หักภาษี ถ้าเงินเฟ้อปีละ 2% ค่ากลางนี้จะซื้อของได้เท่ากับ ${rb(r.p50 / Math.pow(1.02, b.years))} ในวันนี้`));
  };
  const drawLev = () => {
    const box = $('wn-lev'); if (!box || !box.offsetParent) return; box.replaceChildren(); const b = base(); if (!b.start && !b.add) { box.append(el('div', 'empty', 'ใส่เงินที่ลงต่อเดือนในแผงควบคุมก่อน')); return; }
    const { r0, list } = levers(b); box.append(el('p', 'mx-lead', `แผนตอนนี้: หุ้น ${Math.round(b.share * 100)}% ลงเดือนละ ${baht(b.add)} นาน ${b.years} ปี ค่ากลาง ${rb(r0.p50)} ถ้าเปลี่ยนทีละอย่างจะได้เพิ่มหรือลดเท่านี้`));
    const mx = Math.max(...list.map((q) => Math.abs(q.d)), 1); list.forEach((q) => { const d = el('div', 'wn-l' + (q.d < 0 ? ' neg' : '')), h = el('div', 'wn-lh'); h.append(el('span', null, q.n), el('b', null, (q.d >= 0 ? '+' : '−') + rb(Math.abs(q.d)))); const t = el('div', 'wn-lb'), i = el('i'); i.style.width = Math.max(1, Math.abs(q.d) / mx * 100) + '%'; t.append(i);
      d.append(h, t, el('small', null, `โอกาสถึงเป้า ${Math.round(q.r.hit * 100)}% · กรณีโชคไม่ดี ${q.bad >= 0 ? '+' : '−'}${rb(Math.abs(q.bad))}`)); box.append(d); });
  };

  /* live race */
  const RN = { SPY: ['หุ้นใหญ่สหรัฐ 500 ตัว', 'ตัวเทียบ'], VT: ['หุ้นทั้งโลก', ''], QQQ: ['หุ้น Nasdaq 100', ''], AVUV: ['หุ้นเล็กราคาถูก สหรัฐ', ''], MTUM: ['หุ้นโมเมนตัม สหรัฐ', ''], GDE: ['หุ้น 90 + ทอง 90 ในกองเดียว', ''], SPMO: ['หุ้นโมเมนตัมใน S&P 500', ''], EFA: ['หุ้นประเทศพัฒนาแล้วนอกสหรัฐ', ''], EEM: ['หุ้นตลาดเกิดใหม่', ''], THD: ['หุ้นไทย', ''], VNQ: ['อสังหาฯ สหรัฐ', ''], TLT: ['พันธบัตรยาวสหรัฐ', ''], GLD: ['ทอง', ''], SLV: ['เงิน (โลหะ)', ''], DBC: ['น้ำมันและสินค้าโภคภัณฑ์', ''], 'BTC-USD': ['Bitcoin', ''], 'ETH-USD': ['Ethereum', ''], SSO: ['หุ้นสหรัฐ 2 เท่า', 'เสี่ยงสูงมาก'], DBMF: ['กองตามเทรนด์ทุกสินทรัพย์', ''] };
  let RACE = null, rErr = '', key = '', loading = false;
  const load = () => { if (RACE || loading) return; loading = true; fetch('race.json?v=' + ((window.VG && window.VG.updated) || Date.now())).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).then((j) => { RACE = j; rErr = ''; }).catch(() => { rErr = 'โหลดผลแข่งไม่ได้ ลองใหม่อีกครั้ง'; }).finally(() => { loading = false; drawRace(); }); };
  const pct = (v) => (v == null ? '–' : (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(1) + '%');
  const drawRace = () => {
    const box = $('wn-race'); if (!box || !box.offsetParent) return; if (!RACE && !rErr) { load(); box.replaceChildren(el('div', 'loading', 'กำลังโหลด…')); return; } box.replaceChildren(); if (!key && RACE) key = RACE.asOf > RACE.base ? 'b' : 'y1'; if (rErr) { box.append(el('div', 'empty', rErr)); return; }
    const KS = [['b', 'ตั้งแต่เริ่มแข่ง'], ['m1', '1 เดือน'], ['m3', '3 เดือน'], ['y1', '1 ปี'], ['y5', '5 ปี (ต่อปี)']], seg = el('div', 'seg wn-seg'); seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'ช่วงเวลา');
    KS.forEach(([k, n]) => { const q = el('button', null, n); q.type = 'button'; q.setAttribute('aria-pressed', String(k === key)); q.addEventListener('click', () => { key = k; drawRace(); }); seg.append(q); }); box.append(seg);
    const d = (x) => new Date(x + 'T00:00:00').toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' }), spy = RACE.r.SPY[key];
    box.append(el('p', 'pf-hint', `ผลตอบแทนรวมปันผลเป็นดอลลาร์ ถึง ${d(RACE.asOf)} · เริ่มแข่ง ${d(RACE.base)}`));
    if (key === 'b' && RACE.asOf <= RACE.base) box.append(el('div', 'empty', 'เพิ่งเริ่มแข่ง ผลแรกจะขึ้นหลังตลาดสหรัฐปิดวันทำการถัดไป กดดูช่วงอื่นได้'));
    else Object.entries(RACE.r).filter(([, v]) => v[key] != null).sort((x, y) => y[1][key] - x[1][key]).forEach(([k, v], i) => { const r = el('div', 'wn-r' + (k === 'SPY' ? ' me' : '')), a = el('div'), z = el('div', 'wn-rv'), n = RN[k] || [k, ''];
      a.append(el('b', null, `${i + 1}. ${n[0]}`), el('small', null, [k.replace('-USD', ''), n[1], `จากจุดสูงสุดในปี ${pct(v.dd)}`].filter(Boolean).join(' · '))); z.append(el('b', v[key] >= 0 ? 'pos' : 'neg', pct(v[key])), el('small', null, k === 'SPY' ? 'ตัวเทียบ' : v[key] > spy ? 'ชนะ S&P 500' : v[key] < spy ? 'แพ้ S&P 500' : 'เท่ากัน')); r.append(a, z); box.append(r); });
    box.append(el('p', 'pf-hint', 'ใช้ดูว่าอะไรชนะจริงเมื่อเวลาผ่านไป ไม่ใช่สัญญาณซื้อ ตัวที่นำช่วงสั้นมักไม่ใช่ตัวที่นำช่วงถัดไป การสลับตามตัวแรงสุดเคยทดสอบแล้วแพ้ดัชนี'));
  };

  /* audit 2026-12-24. t: near = beats the market on some checks only, lose = behind, watch = ahead of SPY since launch but picked with hindsight */
  const TAG = { near: 'ยังไม่ครบ', lose: 'ไม่ผ่าน', watch: 'น่าติดตาม' };
  const WAYS = [
    ['near', 'หุ้นเล็กราคาถูก', 'ตั้งแต่ปี 2536 ปีละ 11.4% เทียบตลาด 10.8% แต่ถ้าต้นทุนเป็นสองเท่าจะแพ้ กองจริง VBR ได้ 9.5% แพ้ S&P 500 ที่ 10.5%'],
    ['near', 'ตลาด 50% + หุ้นเล็กราคาถูก 25% + โมเมนตัม 25%', 'ปีละ 11.3% เทียบ 10.8% ชนะ 86% ของช่วง 10 ปี และชนะนอกสหรัฐด้วย แต่ถ้าต้นทุนเป็นสองเท่าจะแพ้เล็กน้อย (10.7%)'],
    ['near', 'หุ้นใหญ่โมเมนตัมสูง', 'ปีละ 11.2% เทียบ 10.8% กองจริง MTUM 13.9% เทียบ 13.8% ถ้าต้นทุนเป็นสองเท่าจะแพ้'],
    ['near', 'หุ้นเล็กโมเมนตัมสูง', 'ปีละ 12.4% เทียบ 10.8% แต่กองจริง XSMO ได้ 8.6% เทียบ 10.8%'],
    ['near', 'โมเมนตัมแรงสุด 10%', 'ปีละ 12.2% เทียบ 10.8% แต่ต้องซื้อขายบ่อย ถ้าต้นทุนเป็นสองเท่าเหลือ 9.9%'],
    ['near', 'หุ้นใหญ่กำไรดี', 'ปีละ 11.8% เทียบ 10.8% แต่กองจริง SPHQ ได้ 9.8% เทียบ 10.8%'],
    ['near', 'หุ้นเล็กกำไรดี', 'ปีละ 11.4% เทียบ 10.8% ถ้าต้นทุนเป็นสองเท่าจะแพ้'],
    ['near', 'หุ้นใหญ่ราคาถูก', 'ปีละ 11.3% เทียบ 10.8% แต่กองจริง VTV ได้ 9.6% เทียบ 10.5%'],
    ['near', 'หุ้นสหรัฐ 1.5 เท่า (กู้มาซื้อ)', 'ปีละ 12.6% เทียบ 10.8% แต่เคยลงลึกสุด 95% และแพ้ในตลาดนอกสหรัฐ'],
    ['near', 'หุ้นสหรัฐ 2 เท่า (SSO)', 'กองจริงตั้งแต่ปี 2549 ปีละ 14.8% เทียบ 10.9% แต่เคยลง 81% จำลองถึงปี 2469 เคยลง 98% และแพ้นอกสหรัฐ'],
    ['near', '2 เท่าเฉพาะตอนเหนือเส้น 200 วัน', 'ปีละ 12.0% เทียบ 10.8% ลงลึกสุด 64% แต่ถ้าต้นทุนเป็นสองเท่าเหลือ 9.1%'],
    ['lose', 'ถือหุ้นเฉพาะตอนเหนือเส้น 200 วัน', 'ปีละ 7.6% เทียบ 10.8% ลงลึกสุดแค่ 37% ช่วยลดความเสี่ยง แต่ไม่เพิ่มกำไร'],
    ['near', 'ขายหุ้นช่วง พ.ค.–ต.ค.', 'สหรัฐแพ้ทั้งสองช่วง (7.6% เทียบ 10.8%) ชนะเฉพาะนอกสหรัฐ'],
    ['lose', 'ถือหุ้นเฉพาะช่วงเปลี่ยนเดือน', 'ปีละ 3.2% เทียบ 10.8% ค่าซื้อขายกินกำไรหมด'],
    ['watch', 'Bitcoin', 'ตั้งแต่ ต.ค. 2557 ปีละ 51.3% เทียบ S&P 500 13.2% แต่เคยลง 76% ครึ่งหลังเหลือปีละ 27.2% และเลือกมาเพราะรู้แล้วว่าดัง'],
    ['watch', 'หุ้นสหรัฐ 3 เท่า (UPRO)', 'ปีละ 31% ตั้งแต่ปี 2552 ซึ่งเริ่มหลังตลาดพังพอดี ถ้าจำลองช่วงปี 2543 – ก.พ. 2552 เงิน 100,000 เหลือราว 3,000'],
    ['watch', 'Nasdaq 3 เท่า (TQQQ)', 'ปีละ 38.3% ตั้งแต่ปี 2553 เคยลง 79% และไม่เคยเจอตลาดพังยาวแบบปี 2543'],
    ['lose', 'Nasdaq 100 (QQQ)', 'ตั้งแต่ปี 2542 ปีละ 10.3% เทียบ 8.4% แต่ครึ่งแรกแพ้ และเคยลง 81%'],
    ['lose', 'ทอง', 'ปีละ 9.5% เทียบ 10.7% ใกล้เคียงหุ้น แต่ครึ่งหลังแพ้'], ['lose', 'เงิน (โลหะ)', 'ปีละ 5.1% เทียบ 10.7% เคยลง 72%'], ['lose', 'น้ำมันและสินค้าโภคภัณฑ์', 'ปีละ 2.3% เทียบ 10.8%'],
    ['lose', 'หุ้นตลาดเกิดใหม่', 'ปีละ 9.2% เทียบ 11.2%'], ['lose', 'หุ้นประเทศพัฒนาแล้วนอกสหรัฐ', 'ปีละ 6.3% เทียบ 9.6%'], ['lose', 'อสังหาฯ สหรัฐ', 'ปีละ 7.4% เทียบ 10.9%'], ['lose', 'พันธบัตรยาวสหรัฐ', 'ปีละ 3.5% เทียบ 10.9%'],
    ['lose', 'Ethereum', 'ตั้งแต่ปลายปี 2560 ปีละ 15.7% เทียบ 13.7% แต่ครึ่งหลังติดลบปีละ 3.4% และเคยลง 90%'],
    ['lose', 'ขายออปชั่นเก็บเงิน (XYLD)', 'ปีละ 7.8% เทียบ 13.9%'], ['lose', 'ขายออปชั่นเก็บเงิน (QYLD)', 'ปีละ 7.7% เทียบ 13.1%'], ['lose', 'ขายออปชั่นเก็บเงิน (JEPI)', 'ปีละ 10.6% เทียบ 16.1% ลงลึกสุดแค่ 13%'],
    ['lose', 'กองตามเทรนด์ (DBMF)', 'ปีละ 9.1% เทียบ 15.6%'], ['lose', 'กองตามเทรนด์ (KMLM)', 'ปีละ 5.1% เทียบ 13.5%'], ['lose', 'กองตามเทรนด์ (WTMF)', 'ปีละ 1.1% เทียบ 13.6%'],
    ['lose', 'เก็บค่า funding ของ BTC', 'ปี 2564 ได้ 20.2% แต่ปี 2569 เหลือ 2.0% แพ้ดอกเบี้ยพันธบัตรสั้นสหรัฐ 3.0% (นับแค่ถึง ต.ค.) และเสี่ยงเว็บเทรดล้ม'], ['lose', 'เก็บค่า funding ของ ETH', 'ปี 2564 ได้ 24.8% แต่ปี 2569 เหลือ 1.3% แพ้ดอกเบี้ยพันธบัตรสั้นสหรัฐ 3.0% (นับแค่ถึง ต.ค.)'],
  ];
  let wf = 'all';
  const drawWays = () => {
    const box = $('wn-ways'); if (!box) return; box.replaceChildren(); const seg = el('div', 'seg wn-seg'); seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'กรองผลทดสอบ'); const cnt = (k) => WAYS.filter((w) => k === 'all' || w[0] === k).length;
    [['all', 'ทั้งหมด'], ['near', TAG.near], ['watch', TAG.watch], ['lose', TAG.lose]].forEach(([k, n]) => { const q = el('button', null, `${n} ${cnt(k)}`); q.type = 'button'; q.setAttribute('aria-pressed', String(k === wf)); q.addEventListener('click', () => { wf = k; drawWays(); }); seg.append(q); }); box.append(seg);
    WAYS.filter((w) => wf === 'all' || w[0] === wf).forEach(([k, n, t]) => { const d = el('div', 'mx-t'), h = el('b', null, n); h.append(' ', el('span', 'wn-tag ' + k, TAG[k])); d.append(h, el('span', null, t)); box.append(d); });
  };
  const drawSat = () => {
    const box = $('wn-sat'); if (!box || !box.offsetParent) return; box.replaceChildren(); const b = base(), cap = b.start * 0.05;
    if (!b.start) { box.append(el('div', 'empty', 'ใส่เงินเริ่มต้นหรือบันทึกพอร์ตก่อน แล้วจะคำนวณเพดานให้')); return; }
    box.append(el('p', 'mx-sub', 'รวมทุกตัวไม่เกิน 5% ของเงินลงทุน คือ'), el('div', 'mx-big', baht(cap)));
    [['Bitcoin', 0.76, 'รายเดือน ตั้งแต่ปี 2557'], ['หุ้นสหรัฐ 2 เท่า (SSO)', 0.81, 'รายเดือน ตั้งแต่ปี 2549'], ['หุ้นสหรัฐ 3 เท่า', 0.97, 'จำลองปี 2543 – ก.พ. 2552']].forEach(([n, x, w]) => { const d = el('div', 'mx-t'); d.append(el('b', null, n), el('span', null, `เคยลงลึกสุด ${Math.round(x * 100)}% (${w}) เงิน ${baht(cap)} จะเหลือ ${baht(cap * (1 - x))}`)); box.append(d); });
  };
  const all = () => { draw(); drawLev(); drawRace(); drawSat(); }; let tm = 0; const later = () => { clearTimeout(tm); tm = setTimeout(all, 120); };
  const setup = () => {
    if (!$('wn-out')) return;
    const set = (k, v) => put({ ...get(), [k]: v === '' || !(+v >= 0) ? '' : +v });
    [['wn-add', 'add'], ['wn-years', 'years'], ['wn-target', 'target'], ['wn-add-r', 'add'], ['wn-years-r', 'years'], ['wn-g', 'g']].forEach(([id, k]) => $(id).addEventListener('input', () => { if ($(id).type === 'range') fill($(id)); set(k, $(id).value); }));
    drawWays(); let rw = innerWidth; window.addEventListener('resize', () => { if (innerWidth !== rw) { rw = innerWidth; later(); } }); ['vg:ready', 'vg:data', 'vg:view', 'vg:prefs', 'vg:mix'].forEach((e) => document.addEventListener(e, later)); document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('.acc-h')) later(); }); later();
  };
  window.VGWin = { sim, levers, now, rb, fill, odds, WAYS };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setup); else setup();
})();
