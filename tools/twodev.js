// Two-device sync test: two Playwright contexts (computer + phone) share one Node-side Firestore (mockfb2, polling onSnapshot).
// Run: node tools/twodev.js   Expect: every device ends with the same ids, 'ตรงกันทุกเครื่อง' on both chips, 0 idle writes, no errors.
const { chromium } = require('playwright'); const path = require('path'); const fs = require('fs');
const docs = path.join(__dirname, '..', 'docs'); const T = __dirname;
const store = {}; let writes = 0;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  const mk = async (w, h, name, seed) => {
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    await ctx.exposeBinding('__fs', (src, op, p, d) => { if (op === 'get') return store[p] == null ? null : store[p]; if (op === 'set') { store[p] = d; writes++; return null; } if (op === 'del') { delete store[p]; return null; } });
    await ctx.addInitScript((seed) => { if (!localStorage.getItem('mockuser')) { localStorage.setItem('mockuser', JSON.stringify({ uid: 'u1', email: 'mon@x.com' })); if (seed) localStorage.setItem('valuegrab-portfolio-v1', JSON.stringify({ tx: seed, targets: {}, band: 5 })); } }, seed || null);
    await ctx.route('**/*', (r) => { const u = r.request().url();
      if (u.includes('gstatic.com/firebasejs/')) return r.fulfill({ body: fs.readFileSync((u.includes('firestore') ? path.join(T, 'mockfb2', 'firebase-firestore.js') : path.join(T, 'mockfb', u.split('/').pop()))), contentType: 'application/javascript' });
      if (u.includes('d3.min.js')) return r.fulfill({ body: fs.readFileSync(T + '/node_modules/d3/dist/d3.min.js'), contentType: 'application/javascript' });
      if (u.startsWith('http://t/')) { const f = path.join(docs, new URL(u).pathname); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
        let body = fs.readFileSync(f); if (f.endsWith('.html')) body = body.toString().replace(/const FB = \{[^;]*\};/, "const FB = {apiKey:'x'};");
        return r.fulfill({ body, contentType: f.endsWith('json') ? 'application/json' : 'text/html' }); }
      return r.abort(); });
    const p = await ctx.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(name + ': ' + e.message)); p.on('dialog', (d) => { console.log(name, 'DIALOG', d.message().slice(0, 80)); d.accept(); });
    await p.goto('http://t/index.html'); return { ctx, p };
  };
  const chip = (p) => p.evaluate(() => document.getElementById('sy-t').textContent);
  const codes = (p) => p.evaluate(() => { document.getElementById('sy-panel').hidden = false; window.VGSyncDraw(); return [...document.querySelectorAll('#sy-panel .sy-row')].map((r) => r.textContent).join(' | '); });
  const addBuy = (p, id, sym) => p.evaluate(([id, sym]) => { const d = window.VGPort.get(); window.VGPort.replace({ ...d, tx: [...d.tx, { id, type: 'buy', sym, shares: 1, price: 100, fee: 0, date: '2026-12-01', cur: 'usd' }] }); window.VGSync.push('portfolios'); }, [id, sym]);
  const n = (p) => p.evaluate(() => window.VGPort.get().tx.map((t) => t.id).sort().join(','));
  const A = await mk(1366, 900, 'A'); await sleep(2500);
  await addBuy(A.p, 'a1', 'AAPL'); await sleep(1500);
  const B = await mk(390, 844, 'B'); await sleep(4000);
  console.log('B after open:', await n(B.p), '| chips', await chip(A.p), '/', await chip(B.p));
  await addBuy(B.p, 'b1', 'MSFT'); await sleep(4000);
  console.log('A gets b1:', await n(A.p));
  await sleep(6000);
  console.log('chips after settle:', await chip(A.p), '/', await chip(B.p));
  console.log('A panel:', await codes(A.p)); console.log('B panel:', await codes(B.p));
  // money on A
  await A.p.evaluate(() => { const M = window.VGMoney.get(); window.VGMoney.replace({ ...M, entries: [...M.entries, { id: 'm1', kind: 'out', amount: 50, cat: 'อาหาร', date: '2026-12-02' }] }); window.VGSync.push('money'); });
  await sleep(5000); console.log('B money entries:', await B.p.evaluate(() => window.VGMoney.get().entries.map((e) => e.id).join(',')));
  // idle write count
  await sleep(6000); const w0 = writes; await sleep(20000); console.log('idle writes in 20s:', writes - w0);
  console.log('chips idle:', await chip(A.p), '/', await chip(B.p));
  // two tabs on A
  const A2 = await A.ctx.newPage(); A2.on('pageerror', (e) => console.log('A2 err', e.message)); A2.on('dialog', (d) => d.accept()); await A2.goto('http://t/index.html'); await sleep(4000);
  await addBuy(A.p, 'a2', 'NVDA'); await sleep(1500);
  console.log('A2 sees a2 via storage:', await n(A2));
  await addBuy(A2, 'a3', 'AMZN'); await sleep(5000);
  console.log('cloud tx:', JSON.parse(store['portfolios/u1']).tx.map((t) => t.id).sort().join(','), '| B:', await n(B.p));
  // settings kept in their own storage keys (gold weekly budget) travel with the money doc
  await A.p.evaluate(() => { localStorage.setItem('valuegrab-spotset-v1', JSON.stringify({ week: 2500, tpct: 15, res: 0 })); document.dispatchEvent(new Event('vg:loc')); });
  await sleep(5000); console.log('B gold weekly budget:', await B.p.evaluate(() => JSON.parse(localStorage.getItem('valuegrab-spotset-v1') || '{}').week));
  await sleep(12000); console.log('chips final:', await chip(A.p), '/', await chip(B.p));
  // whiteboard: a delete on A disappears on B; stale junk on B (never edited there) is replaced by the account copy on reopen
  await A.p.evaluate(() => { const d = window.VGPort.get(); window.VGPort.replace({ ...d, tx: d.tx.filter((t) => t.id !== 'a3') }); window.VGSync.push('portfolios'); });
  await sleep(4000); console.log('B after A deletes a3:', await n(B.p));
  await B.p.evaluate(() => { const d = JSON.parse(localStorage.getItem('valuegrab-portfolio-v1')); d.tx.push({ id: 'junk', type: 'buy', sym: 'OLD', shares: 1, price: 1, fee: 0, date: '2020-01-01', cur: 'usd' }); localStorage.setItem('valuegrab-portfolio-v1', JSON.stringify(d)); });
  await B.p.reload(); await sleep(5000);
  console.log('B after reopen with stale junk:', await n(B.p), '| cloud:', JSON.parse(store['portfolios/u1']).tx.map((t) => t.id).sort().join(','));
  await sleep(10000); console.log('chips whiteboard:', await chip(A.p), '/', await chip(B.p));
  // a device that had data under another account signs in here: asked, OK = its records join the account
  const C = await mk(390, 844, 'C', [{ id: 'c1', type: 'buy', sym: 'KO', shares: 1, price: 60, fee: 0, date: '2026-11-01', cur: 'usd' }]); await sleep(6000);
  console.log('after C (old data) signs in — A:', await n(A.p), '| C:', await n(C.p));
  // version detector
  await B.p.evaluate(() => { window.VG_LATEST = 'zzzzzz1234'; document.dispatchEvent(new Event('vg:ver')); }); await sleep(800);
  console.log('B chip on new version:', await chip(B.p));
  // other device reports old version: fake a note
  await sleep(1000);
  console.log('errors:', [...A.p.errs, ...B.p.errs]);
  await A.p.evaluate(() => { document.getElementById('sy-panel').hidden = false; window.VGSyncDraw(); window.scrollTo(0, 0); });
  await A.p.screenshot({ path: '/tmp/twodev-a.png', clip: { x: 0, y: 0, width: 1366, height: 520 } });
  await B.p.evaluate(() => { document.getElementById('sy-panel').hidden = false; window.VGSyncDraw(); window.scrollTo(0, 0); });
  await B.p.screenshot({ path: '/tmp/twodev-b.png' });
  await b.close();
})();
