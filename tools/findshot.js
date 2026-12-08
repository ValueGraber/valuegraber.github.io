const { chromium } = require('playwright'); const path = require('path'); const fs = require('fs');
const docs = path.resolve('/home/claude/vi-scanner/docs'); const tools='/home/claude/vi-scanner/tools';
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, colorScheme: process.argv[2]||'dark' });
  await ctx.route('**/*', (r) => { const u = r.request().url();
    if (u.includes('gstatic.com/firebasejs/')) return r.fulfill({ body: fs.readFileSync(path.join(tools, 'mockfb', u.split('/').pop())), contentType: 'application/javascript' });
    if (u.startsWith('http://t/')) { const f = path.join(docs, new URL(u).pathname); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
      let body = fs.readFileSync(f); if (f.endsWith('.html')) body = body.toString().replace(/const FB = \{[^;]*\};/, "const FB = {apiKey:'x'};");
      return r.fulfill({ body, contentType: f.endsWith('json') ? 'application/json' : 'text/html' }); }
    return r.abort(); });
  const p = await ctx.newPage(); p.on('pageerror', (e) => console.log('ERR', e.message));
  await p.goto('http://t/index.html'); await p.waitForTimeout(1500);
  await p.evaluate(() => window.VGNav.open('invest', 'find')); await p.waitForTimeout(3500);
  const info = await p.evaluate(() => [...document.querySelectorAll('#view-scan [data-sub], #view-scan .acc')].filter(e=>e.offsetParent).map(e => (e.id||e.className).slice(0,30)+' '+Math.round(e.getBoundingClientRect().height)));
  console.log(info.join('\n')); console.log('doc', await p.evaluate(()=>document.documentElement.scrollHeight));
  await p.screenshot({ path: '/tmp/f_full.png', fullPage: true });
  for (let i=0;i<4;i++){ await p.evaluate((i)=>window.scrollTo(0,i*780),i); await p.screenshot({ path: `/tmp/f${i}.png` }); }
  await p.evaluate(() => { const h = [...document.querySelectorAll('.acc-h')].find((x) => x.textContent.includes('ทิศทางโลก')); if (h) h.click(); });
  await p.waitForTimeout(1500); await p.evaluate(() => document.getElementById('xs').scrollIntoView()); await p.screenshot({ path: '/tmp/fx.png' });
  console.log('xs open', await p.evaluate(()=>Math.round(document.getElementById('xs').getBoundingClientRect().height)));
  await b.close();
})();
