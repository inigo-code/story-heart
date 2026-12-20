// Pictures of parts of an HTML page, drawn by headless Edge (Tamil is shaped properly there), for make_picturebooks.py:
//     node shots.mjs <page.html> <plan.json>
// plan.json: { width, height, scale, mobile, boxes: [[x, y, w, h, 'out.png'], …], steps: ['javascript', …] }. The page says
// `window.ready = true` when it's done. With `steps`, each is run (and waited for) before the box of the same number.
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const [page, planFile] = process.argv.slice(2);
const plan = JSON.parse(readFileSync(planFile, 'utf8'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const profile = mkdtempSync(join(tmpdir(), 'shots-'));
const port = 9300 + Math.floor(Math.random() * 600);
const edge = spawn(EDGE, ['--headless=new', '--edge-skip-compat-layer-relaunch', '--disable-gpu', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--allow-file-access-from-files', 'about:blank'], { stdio: 'ignore' });
try {
  let target;
  for (let i = 0; i < 80 && !target; i++) {
    await sleep(250);
    target = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json()).then((l) => l.find((p) => p.type === 'page')).catch(() => undefined);
  }
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  const waiting = new Map();
  let n = 0;
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.method === 'Runtime.exceptionThrown') console.error(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
    waiting.get(m.id)?.(m.result ?? m.error);
  };
  const send = (method, params = {}) => new Promise((r) => (waiting.set(++n, r), ws.send(JSON.stringify({ id: n, method, params }))));
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: plan.width, height: plan.height, deviceScaleFactor: plan.scale ?? 1, mobile: !!plan.mobile });
  await send('Page.navigate', { url: pathToFileURL(resolve(page)).href });
  let ready = false;
  for (let i = 0; i < 240 && !ready; i++) {
    await sleep(250);
    ready = (await send('Runtime.evaluate', { expression: 'window.ready === true' })).result?.value === true;
  }
  if (!ready) throw new Error('the page never finished');
  for (const [i, [x, y, width, height, out]] of plan.boxes.entries()) {
    if (plan.steps?.[i]) {
      const r = await send('Runtime.evaluate', { expression: plan.steps[i], awaitPromise: true });
      if (r.exceptionDetails) console.error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    }
    const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: !plan.steps, clip: { x, y, width, height, scale: 1 } });
    writeFileSync(out, Buffer.from(shot.data, 'base64'));
  }
} finally {
  // Edge starts itself again as another process, which killing the first doesn't end: it's asked to close, or dozens pile up.
  const all = await fetch(`http://127.0.0.1:${port}/json/version`).then((r) => r.json()).catch(() => undefined);
  if (all) {
    const ws = new WebSocket(all.webSocketDebuggerUrl);
    await new Promise((r) => ((ws.onopen = () => ws.send('{"id":1,"method":"Browser.close"}')), (ws.onclose = r), (ws.onerror = r), setTimeout(r, 5000)));
  }
  spawnSync('taskkill', ['/T', '/F', '/PID', String(edge.pid)], { stdio: 'ignore' });
  await sleep(500);
  try {
    rmSync(profile, { recursive: true, force: true });
  } catch {
    // The browser may still hold a file; it's in the temp folder.
  }
}
process.exit(0);
