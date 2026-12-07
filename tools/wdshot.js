// Visual check of invest → แผน DCA → DCA รายสัปดาห์ (#wd). Run: node tools/wdshot.js → /tmp/wd.png
const { chromium } = require('playwright'); const path = require('path'); const fs = require('fs');
const docs = path.resolve(__dirname, '../docs');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.route('**/*', (r) => { const u = r.request().url();
    if (u.includes('gstatic.com/firebasejs/')) return r.fulfill({ body: fs.readFileSync(path.join(__dirname, 'mockfb', u.split('/').pop())), contentType: 'application/javascript' });
    if (u.startsWith('http://t/')) { const f = path.join(docs, new URL(u).pathname); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
      let body = fs.readFileSync(f); if (f.endsWith('.html')) body = body.toString().replace(/const FB = \{[^;]*\};/, "const FB = {apiKey:'x'};");
      return r.fulfill({ body, contentType: f.endsWith('json') ? 'application/json' : 'text/html' }); }
    return r.abort(); });
  const p = await ctx.newPage(); p.on('pageerror', (e) => console.log('ERR', e.message));
  await p.goto('http://t/index.html'); await p.waitForTimeout(1500);
  await p.evaluate(() => { localStorage.setItem('vg-wdca-v1', JSON.stringify({ amt: 50, cur: 'THB', syms: ['SPY', 'MSFT', 'NVDA'] })); document.dispatchEvent(new Event('vg:locin')); });
  await p.evaluate(() => window.VGNav.open('invest', 'find')); await p.waitForTimeout(2500);
  await p.evaluate(() => document.getElementById('wd').scrollIntoView());
  console.log(JSON.stringify((await p.evaluate(() => window.VGWdca._compute().map((r) => ({ s: r.s, t: r.t && r.t.sc, vi: r.vi.g, m: r.m, amt: r.amt, bt: r.bt }))))));
  await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(300); await p.evaluate(() => document.getElementById('pick-list').scrollIntoView()); await p.screenshot({ path: '/tmp/wd.png', fullPage: false }); await p.evaluate(() => document.getElementById('wd').scrollIntoView()); await p.evaluate(() => window.scrollBy(0, 700)); await p.screenshot({ path: '/tmp/wd2.png' });
  await b.close();
})();
