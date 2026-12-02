const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  for (const n of process.argv.slice(2)) {
    const p = await b.newPage({ viewport: { width: 1376, height: 1200 }, deviceScaleFactor: 1 });
    const errs = []; p.on('pageerror', e => errs.push(String(e)));
    await p.goto('file://' + __dirname + '/' + n + '.html', { waitUntil: 'networkidle' });
    await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(800);
    const h = await p.evaluate(() => document.querySelector('.board').scrollHeight);
    await p.setViewportSize({ width: 1376, height: h });
    await p.screenshot({ path: __dirname + '/' + n + '.png' });
    console.log(n, h, errs.join(' | ') || 'ok');
  }
  await b.close();
})();
