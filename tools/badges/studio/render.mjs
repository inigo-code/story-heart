// node render.mjs <out folder> [names] [size] [samples] [turns] [set]   Renders the badges in Chrome on the graphics card (path traced; nothing to install).
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { fileURLToPath, pathToFileURL } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const [out, names = 'all', size = '384', spp = '160', turns = '0', set = 'badges.mjs'] = process.argv.slice(2);
const { BACKS, OBJECTS, MATS, scene } = await import(`./${set}`);
const CH = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'].find(fs.existsSync);
const port = 9700 + Math.floor(Math.random() * 200); const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'ph3d-'));
const ch = spawn(CH, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, '--no-first-run', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--force_high_performance_gpu', pathToFileURL(path.join(here, 'studio.html')).href], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let t; for (let i = 0; i < 60 && !t; i++) { try { t = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((x) => x.type === 'page' && x.url.includes('studio')); } catch {} await sleep(200); }
const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r)); let n = 0; const w = new Map();
ws.onmessage = (e) => { const m = JSON.parse(e.data); w.get(m.id)?.(m); w.delete(m.id); };
const ev = async (x) => { const r = await new Promise((res) => { const id = ++n; w.set(id, res); ws.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression: x, awaitPromise: true, returnByValue: true } })); }); if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description ?? 'failed'); return r.result?.result?.value; };
await sleep(500); console.log(await ev('gpu()')); fs.mkdirSync(out, { recursive: true });
for (const k of names === 'all' ? [...Object.keys(OBJECTS), ...BACKS] : names.split(',')) {
  const o = scene(k); const H = +size; const W = Math.round(H * (o.aspect ?? 1));
  for (const turn of turns.split(',').map(Number)) {
    const s = Date.now();
    try { const url = await ev(`render(${JSON.stringify(k)},${JSON.stringify(o)},${JSON.stringify(MATS)},${W},${H},${spp},${turn})`); const f = turns === '0' ? k : `${k}_${String(turn).replace('-', 'm')}`; fs.writeFileSync(path.join(out, f + '.png'), Buffer.from(url.split(',')[1], 'base64')); console.log(f, Date.now() - s, 'ms'); } catch (e) { console.log(k, 'FAILED', e.message.slice(0, 500)); }
  }
}
ws.close(); ch.kill(); await sleep(400); try { fs.rmSync(prof, { recursive: true, force: true }); } catch {} process.exit(0);
