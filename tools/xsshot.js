// Visual check of invest → หาหุ้น → ทิศทางโลกและสัญญาณเสริม (#xs) + stock sheet block. Run: node tools/xsshot.js → /tmp/xs*.png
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
  await p.evaluate(() => window.VGNav.open('invest', 'find')); await p.waitForTimeout(3000);
  await p.evaluate(() => { const h = [...document.querySelectorAll('.acc-h')].find((x) => x.textContent.includes('ทิศทางโลก')); if (h && h.getAttribute('aria-expanded') !== 'true') h.click(); });
  await p.waitForTimeout(800);
  await p.evaluate(() => document.getElementById('xs').scrollIntoView()); await p.screenshot({ path: '/tmp/xs1.png' });
  await p.evaluate(() => window.scrollBy(0, 800)); await p.screenshot({ path: '/tmp/xs2.png' });
  await p.evaluate(() => window.scrollBy(0, 800)); await p.screenshot({ path: '/tmp/xs3.png' });
  await p.evaluate(() => document.querySelector('.xs-row') && document.querySelector('.xs-row').click()); await p.waitForTimeout(600);
  await p.evaluate(() => { const g = document.querySelector('.xs-blk'); if (g) g.scrollIntoView(); }); await p.screenshot({ path: '/tmp/xs4.png' });
  console.log('picks chips', await p.evaluate(() => [...document.querySelectorAll('#pick-list .tag')].filter((t) => t.textContent.startsWith('เสริม')).length));
  await b.close();
})();
