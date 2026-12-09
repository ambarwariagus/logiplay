// Headless runtime smoke test: serves dist, drives Chrome via CDP,
// and plays Grid CT, Pattern Bridge, Math Balance, Logic Sorter, and Adaptive Mode.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const PORT = 4173;
const DEBUG_PORT = 9333;
const rawPrefix = (process.env.PREFIX || '').trim();
const PREFIX = rawPrefix ? `/${rawPrefix.replace(/^\/+|\/+$/g, '')}` : '';

const CHROME_CANDIDATES = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
];
const chromePath = CHROME_CANDIDATES.find((p) => fs.existsSync(p));
if (!chromePath) throw new Error('No Chrome/Edge found');

const MIME = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json',
  '.json': 'application/json',
};

const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (PREFIX) {
    if (!p.startsWith(`${PREFIX}/`) && p !== PREFIX) {
      res.writeHead(404);
      res.end('not found');
      return;
    }
    p = p.slice(PREFIX.length) || '/';
  }
  if (p === '/') p = '/index.html';
  const file = path.join(dist, p);
  fs.readFile(file, (err, buf) => {
    if (err) {
      res.writeHead(404);
      res.end('not found');
      return;
    }
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' });
    res.end(buf);
  });
});

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  await new Promise((r) => server.listen(PORT, r));

  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'logiplay-chrome-'));
  const chrome = spawn(
    chromePath,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-sandbox',
      '--no-first-run',
      '--no-default-browser-check',
      `--remote-debugging-port=${DEBUG_PORT}`,
      `--user-data-dir=${userDataDir}`,
      'about:blank',
    ],
    { stdio: 'ignore' },
  );

  let ws;
  const exceptions = [];
  try {
    let target;
    for (let i = 0; i < 100; i++) {
      try {
        const res = await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/list`);
        const list = await res.json();
        target = list.find((t) => t.type === 'page');
        if (target) break;
      } catch {
        /* not up yet */
      }
      await sleep(100);
    }
    if (!target) throw new Error('DevTools target not found');

    ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      ws.onopen = resolve;
      ws.onerror = () => reject(new Error('ws error'));
    });

    let id = 0;
    const pending = new Map();
    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.method === 'Runtime.exceptionThrown') {
        exceptions.push(msg.params.exceptionDetails?.text ?? 'exception');
      }
      if (msg.id && pending.has(msg.id)) {
        const { resolve, reject } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) reject(new Error(JSON.stringify(msg.error)));
        else resolve(msg.result);
      }
    };
    const send = (method, params = {}) =>
      new Promise((resolve, reject) => {
        const mid = ++id;
        pending.set(mid, { resolve, reject });
        ws.send(JSON.stringify({ id: mid, method, params }));
      });
    const evaluate = async (expression) => {
      const r = await send('Runtime.evaluate', {
        expression,
        returnByValue: true,
        awaitPromise: true,
      });
      return r.result?.value;
    };
    const waitFor = async (expression, timeout = 8000) => {
      const start = Date.now();
      while (Date.now() - start < timeout) {
        try {
          if (await evaluate(expression)) return true;
        } catch {
          /* ignore */
        }
        await sleep(150);
      }
      throw new Error(`timeout waiting: ${expression}`);
    };

    const returnToMap = async () => {
      await evaluate(`document.querySelector('.success-actions .ctrl:not(.play)')?.click()`);
      await waitFor(`document.querySelectorAll('.world-card').length === 6`);
    };

    await send('Page.enable');
    await send('Runtime.enable');
    await send('Page.navigate', { url: `http://127.0.0.1:${PORT}${PREFIX}/` });

    // 1. Adventure map renders 6 worlds, 33 curated levels, adaptive hero button.
    await waitFor(`document.querySelectorAll('.level-card').length === 33`);
    const worlds = await evaluate(`document.querySelectorAll('.world-card').length`);
    const hasAdaptiveBtn = await evaluate(`!!document.querySelector('.adaptive-hero-btn')`);
    console.log(`map: worlds=${worlds} levels=33 adaptiveBtn=${hasAdaptiveBtn}`);
    if (worlds !== 6 || !hasAdaptiveBtn) throw new Error('map layout mismatch');

    // 2. Grid CT level 1 (t1-1) + verify every cell has uniform size regardless of icons/robot
    await evaluate(`document.querySelector('[data-challenge-id="t1-1"]').click()`);
    await waitFor(`document.querySelectorAll('.palette .block-btn').length >= 1`);
    const cellCheck = await evaluate(`(() => {
      const rects = [...document.querySelectorAll('.board .cell')].map((el) => el.getBoundingClientRect());
      const widths = rects.map((r) => r.width);
      const heights = rects.map((r) => r.height);
      const dw = Math.max(...widths) - Math.min(...widths);
      const dh = Math.max(...heights) - Math.min(...heights);
      return { count: rects.length, minW: Math.min(...widths), dw, dh };
    })()`);
    console.log(`grid cells: count=${cellCheck.count} minW=${cellCheck.minW.toFixed(1)} dw=${cellCheck.dw.toFixed(2)} dh=${cellCheck.dh.toFixed(2)}`);
    if (cellCheck.minW < 20 || cellCheck.dw > 1 || cellCheck.dh > 1) {
      throw new Error(`grid cells not uniform: ${JSON.stringify(cellCheck)}`);
    }
    for (let i = 0; i < 3; i++) {
      await evaluate(`document.querySelectorAll('.palette .block-btn')[0].click()`);
      await sleep(100);
    }
    await evaluate(`document.querySelector('.ctrl.play').click()`);
    await waitFor(`!!document.querySelector('.overlay')`, 10000);
    const gridTitle = await evaluate(`document.querySelector('.success-title')?.textContent`);
    const gridStars = await evaluate(`document.querySelectorAll('.success-card .star.on').length`);
    console.log(`grid t1-1: title="${gridTitle}" stars=${gridStars}`);
    if (gridTitle !== 'Hebat!' || gridStars !== 3) throw new Error('grid level 1 failed');

    // 3. Pattern Bridge level 1 (p-1)
    await returnToMap();
    await evaluate(`document.querySelector('[data-challenge-id="p-1"]').click()`);
    await waitFor(`!!document.querySelector('[data-id="square-1"]')`);
    await evaluate(`document.querySelector('[data-id="square-1"]').click()`);
    await waitFor(`!!document.querySelector('.overlay')`, 8000);
    console.log('pattern p-1: OK');

    // 4. Math Balance level 1 (b-1)
    await returnToMap();
    await evaluate(`document.querySelector('[data-challenge-id="b-1"]').click()`);
    await waitFor(`!!document.querySelector('[data-value="2"]')`);
    await evaluate(`document.querySelector('[data-value="2"]').click()`);
    await waitFor(`!!document.querySelector('.overlay')`, 8000);
    console.log('balance b-1: OK');

    // 5. Logic Sort level 1 (l-1)
    await returnToMap();
    await evaluate(`document.querySelector('[data-challenge-id="l-1"]').click()`);
    await waitFor(`!!document.querySelector('.logic-sort')`);
    for (let i = 0; i < 4; i++) {
      const targetBin = await evaluate(`document.querySelector('.logic-sort')?.getAttribute('data-target')`);
      if (!targetBin) throw new Error('missing data-target on logic sort');
      await evaluate(`document.querySelector('[data-bin="${targetBin}"]').click()`);
      await sleep(150);
    }
    await waitFor(`!!document.querySelector('.overlay')`, 8000);
    console.log('logic l-1: OK');

    // 6. Adaptive Adventure Mode opens cleanly
    await returnToMap();
    await evaluate(`document.querySelector('.adaptive-hero-btn').click()`);
    await waitFor(`document.querySelector('.play-screen')?.getAttribute('data-mode') === 'adaptive'`);
    const adaptiveKind = await evaluate(`document.querySelector('.play-screen')?.getAttribute('data-kind')`);
    console.log(`adaptive mode: opened kind=${adaptiveKind}`);

    if (exceptions.length > 0) throw new Error(`runtime exceptions: ${exceptions.join('; ')}`);
    console.log('RUNTIME OK');
  } finally {
    try {
      ws?.close();
    } catch {
      /* ignore */
    }
    chrome.kill();
    server.close();
  }
}

main().then(
  () => process.exit(0),
  (err) => {
    console.error('RUNTIME FAIL:', err.message);
    process.exit(1);
  },
);
