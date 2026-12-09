// Headless runtime smoke test: serves dist, drives Chrome via CDP,
// and plays level 1 to a successful finish. Exits non-zero on failure.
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
    // Wait for the DevTools endpoint.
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

    await send('Page.enable');
    await send('Runtime.enable');
    await send('Page.navigate', { url: `http://127.0.0.1:${PORT}${PREFIX}/` });

    // Map renders: 18 level cards across 5 topics.
    await waitFor(`document.querySelectorAll('.level-card').length === 18`);
    const topics = await evaluate(`document.querySelectorAll('.topic-section').length`);
    const avatars = await evaluate(`document.querySelectorAll('.avatar').length`);
    console.log(`map: topics=${topics} levels=18 avatars=${avatars}`);

    // Enter level 1.
    await evaluate(`document.querySelectorAll('.level-card')[0].click()`);
    await waitFor(`document.querySelectorAll('.palette .block-btn').length >= 1`);

    // Add three "forward" blocks (level 1 palette has only forward).
    for (let i = 0; i < 3; i++) {
      await evaluate(`document.querySelectorAll('.palette .block-btn')[0].click()`);
      await sleep(120);
    }
    const blockCount = await evaluate(`document.querySelectorAll('.program .node').length`);
    console.log(`program blocks: ${blockCount}`);

    // Run and wait for the success overlay.
    await evaluate(`document.querySelector('.ctrl.play').click()`);
    await waitFor(`!!document.querySelector('.overlay')`, 10000);

    const title = await evaluate(`document.querySelector('.success-title')?.textContent`);
    const stars = await evaluate(`document.querySelectorAll('.success-card .star.on').length`);
    console.log(`success: title="${title}" stars=${stars}`);

    if (title !== 'Hebat!') throw new Error('success overlay missing "Hebat!"');
    if (stars !== 3) throw new Error(`expected 3 stars, got ${stars}`);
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