// Visual check of invest → BTC OI with mocked Binance futures data. Run: node tools/boishot.js → /tmp/boi-*.png
const { chromium } = require('playwright'); const path = require('path'); const fs = require('fs');
const docs = path.join(path.resolve(__dirname, '..'), 'docs');
const now = Math.floor(Date.now() / 3600e3) * 3600e3;
let p = 90000, o = 100000; const k1 = [], oi = [];
for (let i = 199; i >= 0; i--) { const t = now - i * 3600e3; const drift = i < 24 ? -0.002 : 0.0004; const c = p * (1 + drift + (Math.sin(i) * 0.002)); k1.push([t, '' + p, '' + Math.max(p, c) * 1.002, '' + Math.min(p, c) * 0.998, '' + c]); p = c; o *= i < 24 ? 0.997 : 1.0006; oi.push({ timestamp: t, sumOpenInterest: '' + o }); }
const kd = []; let q = 80000; for (let i = 24; i >= 0; i--) { const t = Math.floor(now / 864e5) * 864e5 - i * 864e5; const c = q * (1 + Math.sin(i * 1.7) * 0.025); kd.push([t, '' + q, '0', '0', '' + c]); q = c; }
kd[kd.length - 1][1] = '' + (p * 1.01);
(async () => {
  const b = await chromium.launch();
  for (const [w, h, name, scheme] of [[1366, 900, 'desktop', 'light'], [390, 844, 'mobile', 'dark']]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, colorScheme: scheme });
    await ctx.route('**/*', (r) => {
      const u = r.request().url();
      if (u.includes('gstatic.com/firebasejs/')) return r.fulfill({ body: fs.readFileSync(path.join(__dirname, 'mockfb', u.split('/').pop())), contentType: 'application/javascript' });
      if (u.includes('fapi.binance.com')) {
        let body = u.includes('globalLongShort') ? [{ longShortRatio: '2.4', longAccount: '0.706', timestamp: Date.now() }] : u.includes('interval=1h') ? k1 : u.includes('interval=1d') ? kd : u.includes('openInterestHist') ? oi : { openInterest: '' + o, time: Date.now() };
        return r.fulfill({ body: JSON.stringify(body), contentType: 'application/json', headers: { 'access-control-allow-origin': '*' } });
      }
      const lwp = path.join(__dirname, 'node_modules/lightweight-charts/dist/lightweight-charts.standalone.production.js');
      if (u.includes('lightweight-charts') && fs.existsSync(lwp)) return r.fulfill({ body: fs.readFileSync(lwp), contentType: 'application/javascript' });
      if (u.startsWith('http://t/')) {
        const f = path.join(docs, new URL(u).pathname); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
        let body = fs.readFileSync(f); if (f.endsWith('.html')) body = body.toString().replace(/const FB = \{[^;]*\};/, "const FB = {apiKey:'x'};");
        return r.fulfill({ body, contentType: f.endsWith('json') ? 'application/json' : 'text/html' });
      }
      return r.abort();
    });
    const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(e.message));
    await pg.goto('http://t/index.html'); await pg.waitForTimeout(1200);
    await pg.evaluate(() => window.VGNav.open('invest', 'xoi')); await pg.waitForTimeout(1500); 
    const pgk = process.env.PAGE || 'boi'; await pg.evaluate((k) => window.VGNav.open('invest', k), pgk); await pg.waitForTimeout(1500);
    for (const hh of await pg.$$('.acc-h:not([hidden])[aria-expanded="false"]')) { await hh.evaluate((e) => e.click()); await pg.waitForTimeout(150); }
    await pg.waitForTimeout(500);
    await pg.screenshot({ path: `/tmp/${process.env.PAGE || 'boi'}-${name}.png`, fullPage: true });
    await pg.evaluate(() => { window.VGBoi.data.sdMap.bias = 1; document.querySelector('#boi-mode button[data-m=sd]').click(); }); await pg.waitForTimeout(600);
    const pc = await pg.$('#boi-pc'); if (pc) await pc.screenshot({ path: `/tmp/${process.env.PAGE || 'boi'}-${name}-sd.png` });
    console.log(name, errs.length ? errs : 'no errors', JSON.stringify(await pg.evaluate(() => { const d = window.VGBoi.data; return d && { st: d.st.n, dp: d.dp.toFixed(2), doi: d.doi.toFixed(2), flush: d.flush, bias: d.sdMap.bias, at: d.sdMap.at.toFixed(2) }; })));
    await ctx.close();
  }
  await b.close();
})();
