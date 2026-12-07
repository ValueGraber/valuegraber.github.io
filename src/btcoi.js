/* invest → BTC → page `boi` and invest → ทอง → page `xoi` (window.VGBoi). BTC / gold (XAUUSDT) open interest from Binance USDT-M futures (public, CORS ok):
   fapi/v1/klines 1h×200 + 1d×25, futures/data/openInterestHist 1h×200, fapi/v1/openInterest (now).
   State = price vs OI over 24 h (±2% OI, price flat < 1%). Signals from the EA project:
   OI101 = 1h close beyond 48-bar mean ± 2 SD while OI 24 h > +2% → SL 1.5 SD, TP 3 SD, 72 h;
   flush = price 24 h < −3% and OI 24 h < −3% → buy, hold 24 h, SL 4%.
   Daily SD map (OI102) = today's 00:00 UTC open ± k × open × stdev(20 daily log returns); bias = OI 24 h before the open > +2% → side of price.
   Runs only while the page is shown; refreshes every 60 s. Prices are Binance futures, not Exness. */
(() => {
  const $ = (id) => document.getElementById(id);
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const F = 'https://fapi.binance.com';
  /* one module, two pages: `boi` (cat BTC) and `xoi` (cat ทอง) share the sections boi/boisd/boilearn */
  const CFG = {
    boi: { s: 'BTCUSDT', name: 'BTC', d: 0, unit: 'BTC', fP: 3, fO: 3, fSL: 4, pd: 1,
      crowd: { lo: 0.85, loT: 'ทดสอบแล้ว 24 ชม. ถัดไปราคาเฉลี่ย +0.32%', hi: 2.1, hiMax: 99, hiT: 'ทดสอบแล้ว 24 ชม. ถัดไปราคาเฉลี่ย −0.50%' },
      period: 'BTC แท่ง 1 ชม. ปี 2023 ถึง ธ.ค. 2026', base: '+0.11%',
      reg: [['+0.25%', 'pos'], ['−0.24%', 'neg'], ['+0.25% (ขึ้น 56%)', 'pos'], ['+0.19%', '']],
      sys: [['หลุดกรอบ 2SD + OI ยืนยัน', 'ชนะ 42% เฉลี่ย +1.6%/เดือน ที่เสี่ยง 1% ต่อไม้ DD −21% (2023 +28%, 2024 +44%, 2025 +20%, 2026 −3%)'],
        ['OI ร่วง → Buy', 'ชนะ 58% PF 1.77 เกิดไม่บ่อย (98 ครั้งใน 4 ปี)'],
        ['กรอบ SD รายวัน เพิ่มไม้ที่ +1 ทิศตาม OI', 'เฉลี่ย +0.9%/เดือน DD −15% ปี 2025–2026 ไม่บวก'],
        ['กริดสวนเทรนด์ และขายที่ +1 รอกลับ SD0', 'ขาดทุนทุกแบบที่ลอง']] },
    xoi: { s: 'XAUUSDT', name: 'ทอง', d: 2, unit: 'oz', fP: 1.5, fO: 3, fSL: 1.5, pd: 2,
      crowd: { lo: 1.6, loT: 'ทดสอบแล้ว 24 ชม. ถัดไปราคาเฉลี่ย +0.29% (ขึ้น 63%)', hi: 2.2, hiMax: 2.8, hiT: 'ทดสอบแล้ว 24 ชม. ถัดไปราคาเฉลี่ย −0.28% (ขึ้นแค่ 39%)' },
      period: 'ทอง XAUUSDT แท่ง 1 ชม. ธ.ค. 2025 ถึง ธ.ค. 2026 (Binance เพิ่งเปิดสัญญานี้ มีข้อมูลแค่ปีเดียว)', base: '−0.02%',
      reg: [['+0.17% (ขึ้น 60%)', 'pos'], ['−0.08%', 'neg'], ['+0.05% (ขึ้น 55%)', 'pos'], ['+0.01%', '']],
      sys: [['หลุดกรอบ 2SD + OI ยืนยัน', 'ชนะ 40% PF 1.23 ทั้งปี +30% ที่เสี่ยง 1% ต่อไม้ DD −12% (ไม่กรอง OI ได้ใกล้กันแต่ DD −25%)'],
        ['OI ร่วง → Buy (ราคาลงเกิน 1.5% OI ลดเกิน 3%)', 'ชนะ 55% PF 1.57 แต่มีแค่ 31 ครั้งในปี'],
        ['กรอบ SD รายวัน เพิ่มไม้ที่ +1 ทิศตาม OI', 'PF 1.31 ทั้งปี +16% DD −15%'],
        ['เข้า SD0 ทุกวันไม่เลือกทิศ หรือแก้ไม้ที่ −1', 'ขาดทุน']] },
  };
  const key = () => (document.body.dataset.page === 'xoi' ? 'xoi' : 'boi');
  let C = CFG.boi;
  const num = (v, d = 0) => (v == null || !isFinite(v) ? '–' : (+v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }));
  const pct = (v, d = 2) => (v == null || !isFinite(v) ? '–' : (v > 0 ? '+' : '') + v.toFixed(d) + '%');
  const hm = (t) => new Date(t).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Bangkok' });
  const dm = (t) => new Date(t).toLocaleString('th-TH', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Bangkok' });
  const TH = 2, FLAT = 1;
  let D = null, busy = false, err = '', timer = 0; const CACHE = {};

  const get = async (p) => { const r = await fetch(F + p); if (!r.ok) throw new Error('Binance ' + r.status); return r.json(); };

  async function load() {
    if (busy) return; busy = true; const k = key(), S = CFG[k].s;
    try {
      const [k1, kd, oh, on] = await Promise.all([
        get(`/fapi/v1/klines?symbol=${S}&interval=1h&limit=200`),
        get(`/fapi/v1/klines?symbol=${S}&interval=1d&limit=25`),
        get(`/futures/data/openInterestHist?symbol=${S}&period=1h&limit=200`),
        get(`/fapi/v1/openInterest?symbol=${S}`)]);
      const ls = await get(`/futures/data/globalLongShortAccountRatio?symbol=${S}&period=5m&limit=1`).catch(() => null);
      const bars = k1.map((x) => ({ t: +x[0], o: +x[1], h: +x[2], l: +x[3], c: +x[4] }));
      const days = kd.map((x) => ({ t: +x[0], o: +x[1], c: +x[4] }));
      const oi = oh.map((x) => ({ t: +x.timestamp, v: +x.sumOpenInterest })).sort((a, b) => a.t - b.t);
      CACHE[k] = calc(bars, days, oi, { t: +on.time || Date.now(), v: +on.openInterest }, CFG[k]);
      if (ls && ls[0]) CACHE[k].crowd = { r: +ls[0].longShortRatio, l: +ls[0].longAccount * 100, t: +ls[0].timestamp }; if (k === key()) D = CACHE[k];
      err = '';
    } catch (e) { err = 'โหลดข้อมูลจาก Binance ไม่ได้ (' + (e.message || e) + ')'; }
    busy = false; if (k === key()) draw();
  }

  const oiAt = (oi, t) => { let v = null; for (const p of oi) { if (p.t <= t) v = p.v; else break; } return v; };
  const bands = (cl) => { const m = cl.reduce((a, b) => a + b, 0) / cl.length; return { m, sd: Math.sqrt(cl.reduce((a, b) => a + (b - m) ** 2, 0) / cl.length) }; };

  function state(p, o) {
    if (Math.abs(p) < FLAT && o > TH) return { k: 'build', n: 'ราคานิ่ง + OI ไต่ขึ้น', m: 'มีคนอัดออเดอร์ค้าง รอราคาหลุดกรอบแล้วตามทางนั้น', c: '' };
    if (p > 0 && o > TH) return { k: 'pu', n: 'ราคาขึ้น + OI เพิ่ม', m: 'Buy ใหม่ไหลเข้า เทรนด์ขึ้นแข็ง', c: 'pos' };
    if (p < 0 && o > TH) return { k: 'pd', n: 'ราคาลง + OI เพิ่ม', m: 'Sell ใหม่ไหลเข้า ขาลงแข็ง งด Buy', c: 'neg' };
    if (p < 0 && o < -TH) return { k: 'flush', n: 'ราคาลง + OI ลด', m: 'คนถือ Buy โดนล้าง มักใกล้เด้ง หาจังหวะ Buy', c: 'pos' };
    if (p > 0 && o < -TH) return { k: 'cover', n: 'ราคาขึ้น + OI ลด', m: 'ฝั่ง Sell แค่ปิดหนี เทรนด์อ่อน อย่าไล่ Buy', c: '' };
    return { k: 'flat', n: `OI นิ่ง (ไม่เกิน ±${TH}%)`, m: 'ยังไม่มีสัญญาณชัด รอ', c: '' };
  }

  function calc(bars, days, oi, now, cf = CFG.boi) {
    const n = bars.length, last = bars[n - 1];
    const pNow = last.c, p24 = bars[n - 25].c;
    const oi24 = oiAt(oi, now.t - 864e5);
    const dp = (pNow / p24 - 1) * 100, doi = oi24 ? (now.v / oi24 - 1) * 100 : null;
    const st = state(dp, doi == null ? 0 : doi);
    // OI101 on the last closed 1h bar
    const c1 = bars[n - 2];
    const bS = bands(bars.slice(n - 50, n - 2).map((b) => b.c));
    const bN = bands(bars.slice(n - 49, n - 1).map((b) => b.c));
    const tClose = c1.t + 3600e3;
    const oiC = oiAt(oi, tClose), oiC24 = oiAt(oi, tClose - 864e5);
    const doiC = oiC && oiC24 ? (oiC / oiC24 - 1) * 100 : doi;
    let dir = 0;
    if (doiC != null && doiC > TH) { if (c1.c > bS.m + 2 * bS.sd) dir = 1; else if (c1.c < bS.m - 2 * bS.sd) dir = -1; }
    const bo = { dir, at: tClose, e: c1.c, sl: c1.c - dir * 1.5 * bS.sd, tp: c1.c + dir * 3 * bS.sd, doi: doiC, up: bN.m + 2 * bN.sd, dn: bN.m - 2 * bN.sd, mid: bN.m, sd: bN.sd };
    const flush = dp < -cf.fP && doi != null && doi < -cf.fO;
    // daily SD map
    const L = days.length - 1, today = days[L];
    const r = []; for (let j = L - 20; j < L; j++) r.push(Math.log(days[j].c / days[j - 1].c));
    const mu = r.reduce((a, b) => a + b, 0) / r.length;
    const sig = Math.sqrt(r.reduce((a, b) => a + (b - mu) ** 2, 0) / (r.length - 1));
    const sd1 = today.o * sig;
    const oD = oiAt(oi, today.t), oD24 = oiAt(oi, today.t - 864e5);
    const bdoi = oD && oD24 ? (oD / oD24 - 1) * 100 : null;
    const bdp = (days[L - 1].c / days[L - 1].o - 1) * 100;
    const bias = bdoi != null && bdoi > TH ? (bdp > 0 ? 1 : -1) : 0;
    const sdMap = { t: today.t, o: today.o, sd: sd1, sig: sig * 100, at: (pNow - today.o) / sd1, bias, bdoi, bdp };
    return { at: Date.now(), pNow, dp, doi, oiNow: now.v, st, bo, flush, sdMap, k: bars, bars: bars.slice(-72), oi: oi.filter((p) => p.t >= bars[n - 72].t) };
  }

  /* ---------- drawing ---------- */
  function strip() {
    const s = $('boi-strip'); if (!s) return; s.replaceChildren();
    const cell = (k, v, h, c) => { const d = el('div'); d.append(el('div', 'k', k), el('div', 'v' + (c ? ' ' + c : ''), v), el('div', 'h', h || '')); s.append(d); };
    cell('ราคา ' + C.name, D ? '$' + num(D.pNow, C.d) : '–', D ? 'Binance futures · ' + hm(D.at) : '');
    cell('ราคา 24 ชม.', D ? pct(D.dp) : '–', '', D && D.dp >= 0 ? 'pos' : 'neg');
    cell('OI 24 ชม.', D ? pct(D.doi) : '–', 'เงินไหลเข้า (+) หรือออก (−)', D && D.doi >= 0 ? 'pos' : 'neg');
    cell('OI ตอนนี้', D ? num(D.oiNow, 0) + ' ' + C.unit : '–', D ? `ราว $${num(D.oiNow * D.pNow / 1e6, 0)} ล้าน ที่ยังเปิดค้าง` : '');
  }

  function chart() {
    const box = $('boi-chart'); if (!box || !D) return;
    const W = Math.max(300, box.clientWidth || 600), H = 220, pl = 8, pr = 8, pt = 12, pb = 22;
    const B = D.bars, O = D.oi, t0 = B[0].t, t1 = B[B.length - 1].t + 3600e3;
    const x = (t) => pl + ((t - t0) / (t1 - t0)) * (W - pl - pr);
    const ext = (a) => { let lo = Math.min(...a), hi = Math.max(...a); if (hi === lo) hi = lo + 1; const pad = (hi - lo) * 0.08; return [lo - pad, hi + pad]; };
    const [pl0, ph0] = ext(B.map((b) => b.c)), [ol0, oh0] = ext(O.map((p) => p.v));
    const yP = (v) => pt + (1 - (v - pl0) / (ph0 - pl0)) * (H - pt - pb);
    const yO = (v) => pt + (1 - (v - ol0) / (oh0 - ol0)) * (H - pt - pb);
    const path = (pts) => pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('');
    const x24 = x(D.at - 864e5);
    let g = '';
    const step = W < 600 ? 432e5 : 216e5;
    for (let t = Math.ceil(t0 / step) * step; t < t1; t += step) {
      const xx = x(t).toFixed(1);
      g += `<line x1="${xx}" x2="${xx}" y1="${pt}" y2="${H - pb}" stroke="var(--chart-grid)" stroke-width="1"/>`;
      g += `<text x="${xx}" y="${H - 6}" font-size="11" text-anchor="middle" fill="var(--ink-3)">${new Date(t).toLocaleString('th-TH', { day: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Bangkok' })}</text>`;
    }
    g += `<line x1="${x24.toFixed(1)}" x2="${x24.toFixed(1)}" y1="${pt}" y2="${H - pb}" stroke="var(--ochre)" stroke-dasharray="4 4"/>`;
    g += `<text x="${(x24 + 4).toFixed(1)}" y="${pt + 10}" font-size="11" fill="var(--ochre)">24 ชม.ก่อน</text>`;
    g += `<path d="${path(B.map((b) => [x(b.t + 3600e3), yP(b.c)]))}" fill="none" stroke="var(--ink-3)" stroke-width="1.5"/>`;
    g += `<path d="${path(O.map((p) => [x(p.t), yO(p.v)]))}" fill="none" stroke="var(--accent)" stroke-width="2"/>`;
    box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" role="img" aria-label="กราฟ OI เทียบราคา 72 ชั่วโมง">${g}</svg>`;
  }

  function stateCard() {
    const b = $('boi-state'); if (!b) return; b.replaceChildren();
    if (!D) { b.append(el('p', 'pf-hint', err || 'กำลังโหลด…')); return; }
    const h = el('div', 'boi-st-n ' + D.st.c, D.st.n);
    b.append(h, el('div', 'boi-st-m', D.st.m));
    const sig = el('div', 'boi-sigs');
    const bo = D.bo;
    const r1 = el('div', 'boi-sig');
    r1.append(el('b', '', 'หลุดกรอบ 2SD + OI ยืนยัน'));
    if (bo.dir) {
      r1.append(el('div', bo.dir > 0 ? 'pos' : 'neg', `${bo.dir > 0 ? 'Buy' : 'Sell'} แถว $${num(bo.e, C.d)} (แท่งปิด ${hm(bo.at)})`),
        el('div', 'pf-hint', `SL $${num(bo.sl, C.d)} · TP $${num(bo.tp, C.d)} · ถือไม่เกิน 72 ชม.`));
    } else {
      r1.append(el('div', 'pf-hint', `ยังไม่มี · แท่ง 1 ชม. ต้องปิดเหนือ $${num(bo.up, C.d)} หรือใต้ $${num(bo.dn, C.d)} และ OI 24 ชม. เพิ่มเกิน ${TH}% (ตอนนี้ ${pct(bo.doi, 1)})`));
    }
    const r2 = el('div', 'boi-sig');
    r2.append(el('b', '', 'OI ร่วง (Buy เด้ง)'));
    r2.append(D.flush ? el('div', 'pos', `มีสัญญาณ: Buy ถือ 24 ชม. SL ${C.fSL}%`) : el('div', 'pf-hint', `ยังไม่มี · ต้องราคาลงเกิน ${C.fP}% และ OI ลดเกิน ${C.fO}% ใน 24 ชม.`));
    sig.append(r1, r2);
    b.append(sig);
    if (err) b.append(el('p', 'pf-hint neg', err + ' · แสดงข้อมูลล่าสุดที่โหลดได้'));
  }

  function sdCard() {
    const b = $('boi-sd'); if (!b) return; b.replaceChildren();
    if (!D) { b.append(el('p', 'pf-hint', err || 'กำลังโหลด…')); return; }
    const s = D.sdMap;
    b.append(el('p', 'pf-hint', `SD0 = ราคาเปิด ${dm(s.t)} · 1SD = ${s.sig.toFixed(2)}% ของราคา ($${num(s.sd, C.d)}) จากความผันผวน 20 วัน`));
    const t = el('table', 'tbl boi-lv'); const tb = el('tbody');
    const hd = el('tr'); hd.append(el('th', 'l', 'ระดับ'), el('th', '', 'ราคา'), el('th', 'l', s.bias < 0 ? 'แผน (ทิศ Sell)' : 'แผน (ทิศ Buy)')); t.append(hd);
    const plan = { 2: 'TP ไม้ทั้งหมด', 1: 'เปิดเพิ่ม 1 ไม้ ย้าย SL มาที่ SD0', 0: 'เข้าไม้แรก', '-1': 'SL ถ้ายังไม่ได้เพิ่มไม้', '-2': '' };
    for (const k of [2, 1, 0, -1, -2]) {
      const tr = el('tr'); const here = s.at >= k - 0.5 && s.at < k + 0.5;
      if (here) tr.className = 'here';
      const kk = s.bias < 0 ? -k : k;
      tr.append(el('td', 'l', (k > 0 ? '+' : '') + k + 'SD' + (here ? ' ◀ ราคาอยู่ตรงนี้' : '')), el('td', '', '$' + num(s.o + k * s.sd, C.d)), el('td', 'l', s.bias < 0 ? (plan[kk] || '').replace('Buy', 'Sell') : plan[k] || ''));
      tb.append(tr);
    }
    t.append(tb);
    const wrap = el('div', 'scroll'); wrap.append(t); b.append(wrap);
    const bias = s.bias > 0 ? 'วันนี้ทิศ Buy' : s.bias < 0 ? 'วันนี้ทิศ Sell' : 'วันนี้ไม่เทรด: OI ก่อนเปิดวันไม่ได้เพิ่มเกิน 2%';
    b.append(el('div', 'boi-bias ' + (s.bias > 0 ? 'pos' : s.bias < 0 ? 'neg' : ''), bias),
      el('p', 'pf-hint', `ตอนนี้ราคาอยู่ ${s.at >= 0 ? '+' : ''}${s.at.toFixed(2)}SD · เมื่อวาน ราคา ${pct(s.bdp, 1)} OI ${pct(s.bdoi, 1)} · ปิดทุกไม้ตอนจบวัน (07:00 ไทย)`));
  }

  /* ---------- price chart: lightweight-charts 4.2.3 (same build as เทรดทอง), pending setups drawn as TradingView-style
     long/short boxes on a canvas over the chart (green = entry→TP, red = entry→SL), crowd arrow = Binance global long/short
     account ratio (5 m). Live last candle over the futures kline websocket while the page is shown. Times shifted +7 h so the axis reads Thai time. */
  const LWURL = 'https://cdn.jsdelivr.net/npm/lightweight-charts@4.2.3/dist/lightweight-charts.standalone.production.js';
  const cssv = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const tt = (ms) => Math.floor(ms / 1000) + 7 * 3600;
  let lw = 'none', LWC = null, mode = 'bo', ws = null, wsKey = '';
  function loadLW() {
    if (window.LightweightCharts) { lw = 'ok'; return; }
    if (lw !== 'none') return; lw = 'load';
    const sc = document.createElement('script'); sc.src = LWURL;
    sc.onload = () => { lw = window.LightweightCharts ? 'ok' : 'fail'; pchart(); };
    sc.onerror = () => { lw = 'fail'; pchart(); };
    document.head.append(sc);
  }
  const fmtP = (v) => '$' + num(v, C.d);

  function plans() {
    const P = [], lines = []; if (!D) return { P, lines };
    const b = D.bo, s = D.sdMap, last = D.k[D.k.length - 1];
    if (mode === 'bo') {
      const ok = b.doi != null && b.doi > TH;
      if (b.dir) P.push({ n: (b.dir > 0 ? 'Buy' : 'Sell') + ' ตามสัญญาณ', d: b.dir, e: b.e, tp: b.tp, sl: b.sl, t0: tt(b.at - 3600e3), on: true });
      else {
        P.push({ n: 'Buy Stop', d: 1, e: b.up, tp: b.up + 3 * b.sd, sl: b.up - 1.5 * b.sd, t0: tt(last.t), on: ok });
        P.push({ n: 'Sell Stop', d: -1, e: b.dn, tp: b.dn - 3 * b.sd, sl: b.dn + 1.5 * b.sd, t0: tt(last.t), on: ok });
      }
      lines.push([b.mid, 'เส้นกลาง']);
    } else {
      for (const k of [2, 1, 0, -1, -2]) lines.push([s.o + k * s.sd, (k > 0 ? '+' : '') + k + 'SD']);
      const d = s.bias;
      if (d) P.push({ n: (d > 0 ? 'Buy' : 'Sell') + ' ที่ SD0', d, e: s.o, tp: s.o + 2 * d * s.sd, sl: s.o - d * s.sd, add: s.o + d * s.sd, t0: tt(s.t), on: true });
    }
    return { P, lines };
  }

  function crowdBox() {
    const b = $('boi-crowd'); if (!b) return; b.replaceChildren();
    const c = D && D.crowd; if (!c) { b.append(el('span', 'pf-hint', 'ยังไม่มีข้อมูลสัดส่วน Long/Short')); return; }
    const up = c.r >= 1, cf = C.crowd;
    b.append(el('span', 'boi-arrow ' + (up ? 'pos' : 'neg'), up ? '▲' : '▼'),
      el('b', '', `คนส่วนใหญ่ถือ ${up ? 'Long' : 'Short'} ${(up ? c.l : 100 - c.l).toFixed(0)}%`));
    let note = 'สัดส่วนอยู่ในช่วงปกติ ยังบอกทิศไม่ได้';
    if (c.r < cf.lo) note = `สัดส่วนคนถือ Short สูงกว่าปกติของ ${C.name} ราคามักเด้งขึ้นสวนฝูงชน · ${cf.loT}`;
    else if (c.r > cf.hi && c.r <= cf.hiMax) note = `สัดส่วนคนถือ Long สูงกว่าปกติของ ${C.name} ราคามักย่อลงสวนฝูงชน · ${cf.hiT}`;
    b.append(el('div', 'pf-hint', `Long/Short = ${c.r.toFixed(2)} · ${note}`));
  }

  function pchart() {
    const box = $('boi-pc'); if (!box || !D) return;
    crowdBox();
    if (lw !== 'ok') { loadLW(); if (lw !== 'ok') { if (!LWC) box.textContent = lw === 'fail' ? 'โหลดกราฟไม่ได้ ดูตาราง SD และสัญญาณด้านบนแทน' : 'กำลังโหลดกราฟ…'; return; } }
    const L = window.LightweightCharts, kk = key();
    if (!LWC || LWC.k !== kk || !box.contains(LWC.wrap)) {
      if (LWC) { try { LWC.ch.remove(); } catch (e) { /* gone */ } LWC.ro.disconnect(); }
      box.replaceChildren(); const wrap = el('div', 'boi-pcw'); const cv = el('canvas', 'boi-ov'); wrap.append(cv); box.append(wrap);
      const up = cssv('--jade'), dn = cssv('--brick');
      const ch = L.createChart(wrap, { autoSize: true,
        layout: { background: { type: 'solid', color: cssv('--surface') || '#fff' }, textColor: cssv('--ink-3') || '#667', fontFamily: 'Chivo Mono, ui-monospace, monospace', fontSize: 11 },
        grid: { vertLines: { color: cssv('--chart-grid') }, horzLines: { color: cssv('--chart-grid') } },
        rightPriceScale: { borderColor: cssv('--line'), minimumWidth: 66 }, timeScale: { borderColor: cssv('--line'), timeVisible: true, secondsVisible: false, rightOffset: 16 },
        crosshair: { mode: L.CrosshairMode.Normal }, localization: { priceFormatter: (p) => p.toFixed(C.pd) } });
      const cs = ch.addCandlestickSeries({ upColor: up, downColor: dn, wickUpColor: up, wickDownColor: dn, borderVisible: false,
        priceFormat: { type: 'price', precision: C.pd, minMove: 1 / 10 ** C.pd } });
      LWC = { k: kk, ch, cs, cv, wrap, lv: [], P: [], pls: [], up, dn };
      cs.applyOptions({ autoscaleInfoProvider: (orig) => { const r = orig(); if (!r || !LWC.lv.length) return r;
        return { priceRange: { minValue: Math.min(r.priceRange.minValue, ...LWC.lv), maxValue: Math.max(r.priceRange.maxValue, ...LWC.lv) }, margins: r.margins }; } });
      ch.timeScale().subscribeVisibleLogicalRangeChange(() => requestAnimationFrame(overlay));
      LWC.ro = new ResizeObserver(() => requestAnimationFrame(overlay)); LWC.ro.observe(wrap);
      cs.setData(D.k.map((b) => ({ time: tt(b.t), open: b.o, high: b.h, low: b.l, close: b.c })));
      const nb = wrap.clientWidth < 600 ? 36 : 72; ch.timeScale().setVisibleLogicalRange({ from: D.k.length - nb, to: D.k.length + (wrap.clientWidth < 600 ? 14 : 16) });
    } else LWC.cs.setData(D.k.map((b) => ({ time: tt(b.t), open: b.o, high: b.h, low: b.l, close: b.c })));
    const { P, lines } = plans();
    LWC.P = P;
    LWC.pls.forEach((p) => LWC.cs.removePriceLine(p)); LWC.pls = [];
    lines.forEach(([p, t]) => LWC.pls.push(LWC.cs.createPriceLine({ price: p, color: cssv('--ink-3'), lineWidth: 1, lineStyle: L.LineStyle.Dotted, axisLabelVisible: false, title: t })));
    LWC.lv = P.flatMap((p) => [p.tp, p.sl, p.e]);
    const c = D.crowd, lt = tt(D.k[D.k.length - 1].t);
    LWC.cs.setMarkers(c ? [{ time: lt, position: c.r >= 1 ? 'belowBar' : 'aboveBar', color: c.r >= 1 ? LWC.up : LWC.dn, shape: c.r >= 1 ? 'arrowUp' : 'arrowDown',
      text: `${c.r >= 1 ? 'Long ' + c.l.toFixed(0) : 'Short ' + (100 - c.l).toFixed(0)}%`, size: 2 }] : []);
    requestAnimationFrame(overlay);
    live();
  }

  function overlay() {
    if (!LWC || !LWC.wrap.isConnected) return;
    const { ch, cs, cv, wrap } = LWC; const W = wrap.clientWidth, H = wrap.clientHeight, dpr = window.devicePixelRatio || 1;
    cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px';
    const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    const right = W - ch.priceScale('right').width(), bottom = H - ch.timeScale().height();
    g.save(); g.beginPath(); g.rect(0, 0, right, bottom); g.clip();
    g.font = '600 12px system-ui, sans-serif'; g.textBaseline = 'middle';
    for (const p of LWC.P) {
      let x0 = ch.timeScale().timeToCoordinate(p.t0); if (x0 == null) x0 = 0; x0 = Math.max(0, Math.min(x0, right - 175));
      const ye = cs.priceToCoordinate(p.e), yt = cs.priceToCoordinate(p.tp), ys = cs.priceToCoordinate(p.sl);
      if (ye == null || yt == null || ys == null || x0 >= right) continue;
      g.globalAlpha = p.on ? 0.22 : 0.09;
      g.fillStyle = LWC.up; g.fillRect(x0, Math.min(ye, yt), right - x0, Math.abs(yt - ye));
      g.fillStyle = LWC.dn; g.fillRect(x0, Math.min(ye, ys), right - x0, Math.abs(ys - ye));
      g.globalAlpha = p.on ? 1 : 0.55;
      g.strokeStyle = cssv('--ink'); g.lineWidth = 1.5; g.setLineDash(p.on ? [] : [5, 4]);
      g.beginPath(); g.moveTo(x0, ye); g.lineTo(right, ye); g.stroke();
      if (p.add != null) { const ya = cs.priceToCoordinate(p.add); if (ya != null) { g.setLineDash([3, 3]); g.beginPath(); g.moveTo(x0, ya); g.lineTo(right, ya); g.stroke();
        g.fillStyle = cssv('--ink'); g.fillText('เพิ่มไม้ ' + fmtP(p.add) + ' (SL→SD0)', x0 + 6, ya - 9); } }
      g.setLineDash([]);
      const lab = (txt, y, col, dy) => { g.fillStyle = col; g.fillText(txt, x0 + 6, y + dy); };
      lab((p.d > 0 ? '▲ ' : '▼ ') + p.n + ' ' + fmtP(p.e) + (p.on ? '' : ' (รอ OI)'), ye, cssv('--ink'), p.d > 0 ? -10 : 10);
      lab('TP ' + fmtP(p.tp), yt, LWC.up, p.d > 0 ? 10 : -10);
      lab('SL ' + fmtP(p.sl), ys, LWC.dn, p.d > 0 ? -10 : 10);
      g.globalAlpha = 1;
    }
    g.restore();
  }

  /* live last candle: futures kline stream for the shown asset */
  function live() {
    const want = shown() && LWC ? CFG[key()].s.toLowerCase() : '';
    if (want === wsKey && ws) return;
    if (ws) { try { ws.close(); } catch (e) { /* closed */ } ws = null; } wsKey = '';
    if (!want || typeof WebSocket === 'undefined') return;
    try { ws = new WebSocket(`wss://fstream.binance.com/market/ws/${want}@kline_1h`); } catch (e) { ws = null; return; }
    wsKey = want; const mine = ws;
    ws.onmessage = (ev) => {
      if (mine !== ws || !LWC || !D) return;
      let m; try { m = JSON.parse(ev.data).k; } catch (e) { return; } if (!m) return;
      const bar = { t: +m.t, o: +m.o, h: +m.h, l: +m.l, c: +m.c };
      const last = D.k[D.k.length - 1];
      if (bar.t === last.t) Object.assign(last, bar); else if (bar.t > last.t) D.k.push(bar); else return;
      try { LWC.cs.update({ time: tt(bar.t), open: bar.o, high: bar.h, low: bar.l, close: bar.c }); } catch (e) { return; }
      D.pNow = bar.c; const v = document.querySelector('#boi-strip > div .v'); if (v) v.textContent = '$' + num(bar.c, C.d);
    };
    ws.onclose = () => { if (mine === ws) { ws = null; wsKey = ''; } };
  }

  function learn() {
    const b = $('boi-learnbox'); if (!b) return; b.replaceChildren();
    b.append(el('p', '', `ทดสอบกับ ${C.period} ดูราคาและ OI ย้อนหลัง 24 ชม. แล้ววัดผล 24 ชม. ถัดไป (ปกติเฉลี่ย ${C.base})`));
    const t = el('table', 'tbl boi-learn'); t.style.minWidth = '0';
    const hd = el('tr'); hd.append(el('th', 'l', 'ราคา / OI'), el('th', 'l', 'ความหมาย'), el('th', '', '24 ชม. ถัดไป')); t.append(hd);
    [['ขึ้น / เพิ่ม', 'Buy ใหม่เข้า เทรนด์ขึ้นแข็ง'], ['ลง / เพิ่ม', 'Sell ใหม่เข้า ขาลงแข็ง'], ['ลง / ลด', 'Buy โดนล้าง ใกล้เด้ง'], ['ขึ้น / ลด', 'Sell ปิดหนี เทรนด์อ่อน']].forEach((r, i) => {
      const tr = el('tr'); tr.append(el('td', 'l', r[0]), el('td', 'l', r[1]), el('td', C.reg[i][1], C.reg[i][0])); t.append(tr); });
    const w = el('div', 'scroll'); w.append(t);
    const ul = el('ul'); for (const [h, x] of C.sys) { const li = el('li'); li.append(el('b', '', h), document.createTextNode(' ' + x)); ul.append(li); }
    b.append(w, el('h4', '', 'ระบบที่ผ่านการทดสอบ'), ul, el('p', '', 'OI บอกแค่เงินไหลเข้าหรือออก ใช้เป็นตัวกรองทิศ ไม่ใช่สัญญาณเดี่ยว'));
  }
  function draw() { const ti = $('boi-title'); if (ti) ti.textContent = C.name + ': อ่าน OI'; strip(); stateCard(); pchart(); chart(); sdCard(); learn(); }

  const shown = () => (document.body.dataset.page === 'boi' || document.body.dataset.page === 'xoi') && document.visibilityState === 'visible';
  function tickOn() {
    clearInterval(timer); timer = 0;
    if (!shown()) { live(); return; }
    C = CFG[key()]; D = CACHE[key()] || null;
    if (!D || Date.now() - D.at > 50e3) { draw(); load(); } else draw();
    timer = setInterval(() => { if (shown()) load(); else { clearInterval(timer); timer = 0; } }, 60e3);
  }
  document.addEventListener('vg:view', () => setTimeout(tickOn, 30));
  document.addEventListener('visibilitychange', tickOn);
  window.addEventListener('resize', () => { if (shown() && D) chart(); });
  document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('#boi-mode button[data-m]'); if (!b) return;
    mode = b.dataset.m; document.querySelectorAll('#boi-mode button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); if (D) pchart(); });
  window.VGBoi = { load, _calc: calc, get data() { return D; } };
})();
