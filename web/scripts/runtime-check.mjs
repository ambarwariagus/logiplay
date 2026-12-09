// Headless runtime smoke test (Opsi A): drives Chrome via CDP and tests
// 6 worlds, 41 levels, 4 pillar meters, uniform grid cells, Grid CT, Pattern, Balance, Fraction, Measure, Chart, Logic & Adaptive Mode.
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
      await waitFor(`document.querySelectorAll('.world-card').length === 10`);
    };

    await send('Page.enable');
    await send('Runtime.enable');
    await send('Page.navigate', { url: `http://127.0.0.1:${PORT}${PREFIX}/` });

    // 1. Adventure map renders 3 chapters, 10 pure worlds (incl. Pulau Percabangan), 56 levels, 4 domain meters.
    await waitFor(`document.querySelectorAll('.level-card').length === 56`);
    const chapters = await evaluate(`document.querySelectorAll('.chapter-group').length`);
    const worlds = await evaluate(`document.querySelectorAll('.world-card').length`);
    const meters = await evaluate(`document.querySelectorAll('.domain-meter').length`);
    const hasAdaptiveBtn = await evaluate(`!!document.querySelector('.adaptive-hero-btn')`);
    console.log(`map: chapters=${chapters} worlds=${worlds} levels=56 meters=${meters} adaptiveBtn=${hasAdaptiveBtn}`);
    if (chapters !== 3 || worlds !== 10 || meters !== 4 || !hasAdaptiveBtn) throw new Error('map layout mismatch');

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

    // 3. Pattern Bridge (p-1)
    await returnToMap();
    await evaluate(`document.querySelector('[data-challenge-id="p-1"]').click()`);
    await waitFor(`!!document.querySelector('[data-id="square-1"]')`);
    await evaluate(`document.querySelector('[data-id="square-1"]').click()`);
    await waitFor(`!!document.querySelector('.overlay')`, 8000);
    console.log('pattern p-1: OK');

    // 4. Math Balance (b-1), Fraction (m-1), Measure (m-2)
    await returnToMap();
    await evaluate(`document.querySelector('[data-challenge-id="b-1"]').click()`);
    await waitFor(`!!document.querySelector('[data-value="2"]')`);
    await evaluate(`document.querySelector('[data-value="2"]').click()`);
    await waitFor(`!!document.querySelector('.overlay')`, 8000);
    console.log('math balance b-1: OK');

    await returnToMap();
    await evaluate(`document.querySelector('[data-challenge-id="m-1"]').click()`);
    await waitFor(`!!document.querySelector('[data-slice="0"]')`);
    await evaluate(`document.querySelector('[data-slice="0"]').click()`);
    await sleep(100);
    await evaluate(`document.querySelector('.md-check-btn').click()`);
    await waitFor(`!!document.querySelector('.overlay')`, 8000);
    console.log('math fraction m-1: OK');

    await returnToMap();
    await evaluate(`document.querySelector('[data-challenge-id="m-2"]').click()`);
    await waitFor(`!!document.querySelector('[data-cup="c200"]')`);
    await evaluate(`document.querySelector('[data-cup="c200"]').click()`);
    await sleep(100);
    await evaluate(`document.querySelector('[data-cup="c200"]').click()`);
    await sleep(100);
    await evaluate(`document.querySelector('[data-cup="c100"]').click()`);
    await waitFor(`!!document.querySelector('.overlay')`, 8000);
    console.log('math measure m-2: OK');

    // 5. Data Chart (dc-1) & Logic Sort (l-1)
    await returnToMap();
    await evaluate(`document.querySelector('[data-challenge-id="dc-1"]').click()`);
    await waitFor(`!!document.querySelector('[data-id="apel"]')`);
    await evaluate(`document.querySelector('[data-id="apel"]').click()`);
    await waitFor(`!!document.querySelector('.overlay')`, 8000);
    console.log('data chart dc-1: OK');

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
    console.log('logic sort l-1: OK');

    // 6. Adaptive Conditionals Mode via Pulau Percabangan works cleanly
    await returnToMap();
    await evaluate(`document.querySelector('[data-world="percabangan"] .world-adapt-btn').click()`);
    await waitFor(`document.querySelector('.play-screen')?.getAttribute('data-mode') === 'adaptive'`);
    const hasCondBlock = await evaluate(`!!document.querySelector('.block-btn.kind-if, .block-btn.kind-ifelse')`);
    console.log(`adaptive conditionals: hasCondBlock=${hasCondBlock}`);
    if (!hasCondBlock) throw new Error('adaptive conditionals missing if/ifelse block');

    // 7. iPad responsive viewport audit: verify NO action buttons clip below viewport on
    //    iPad Landscape with Safari toolbar (1024x660) AND iPad Portrait (768x920).
    const ipadViewports = [
      { name: 'iPad-Landscape-Safari', width: 1024, height: 660 },
      { name: 'iPad-Portrait-Safari', width: 768, height: 920 },
    ];
    const sampleLevels = [
      { id: 't1-1', btnSel: '.controls .ctrl, .palette .block-btn' },
      { id: 't3-4', btnSel: '.tabs .tab, .controls .ctrl, .palette .block-btn' },
      { id: 't4-4', btnSel: '.controls .ctrl, .palette .block-btn' },
      { id: 'b-1', btnSel: '.choices .choice-btn' },
      { id: 'p-1', btnSel: '.choices .choice-btn' },
      { id: 'm-1', btnSel: '.md-actions .ctrl, .frac-slice' },
      { id: 'm-2', btnSel: '.measure-controls button' },
      { id: 'dc-1', btnSel: '.choices .choice-btn' },
      { id: 'l-1', btnSel: '.sort-bins .bin-btn' },
      { id: 'd-2', btnSel: '.candidate-grid .cand-card' },
    ];
    for (const vp of ipadViewports) {
      await send('Emulation.setDeviceMetricsOverride', {
        width: vp.width,
        height: vp.height,
        deviceScaleFactor: 2,
        mobile: true,
      });
      for (const lv of sampleLevels) {
        await evaluate(`document.querySelector('.topbar .icon-btn')?.click()`);
        await waitFor(`document.querySelectorAll('.world-card').length === 10`);
        await evaluate(`document.querySelector('[data-challenge-id="${lv.id}"]').click()`);
        await waitFor(`document.querySelectorAll('${lv.btnSel}').length >= 1`);
        await sleep(120);
        const clip = await evaluate(`(() => {
          const vh = window.innerHeight;
          const btns = [...document.querySelectorAll('${lv.btnSel}')];
          const maxBottom = Math.max(...btns.map((b) => b.getBoundingClientRect().bottom));
          const minTop = Math.min(...btns.map((b) => b.getBoundingClientRect().top));
          return { vh, count: btns.length, minTop: Math.round(minTop), maxBottom: Math.round(maxBottom) };
        })()`);
        if (clip.maxBottom > clip.vh + 2 || clip.minTop < 0) {
          throw new Error(`${vp.name} clipped on ${lv.id}: ${JSON.stringify(clip)}`);
        }
        // For robot grid levels, add blocks (incl. repeat + ifelse on t4-4) and assert ZERO visual overlaps!
        if (lv.id === 't4-4' || lv.id === 't3-4' || lv.id === 't1-1') {
          if (lv.id === 't4-4') {
            await evaluate(`document.querySelector('.block-btn.kind-repeat')?.click()`);
            await sleep(60);
            await evaluate(`document.querySelector('.focus-btn')?.click()`);
            await sleep(60);
            await evaluate(`document.querySelector('.block-btn.kind-ifelse')?.click()`);
            await sleep(60);
            await evaluate(`document.querySelector('.block-btn.kind-forward')?.click()`);
            await sleep(80);
          }
          const overlap = await evaluate(`(() => {
            const intersects = (a, b) => {
              const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left);
              const oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
              return ox > 1 && oy > 1 ? { ox: Math.round(ox), oy: Math.round(oy) } : null;
            };
            // 1. Sections (.program, .palette, .controls, .tabs) must not overlap each other
            const sections = ['.tabs', '.program', '.palette', '.controls']
              .map((sel) => ({ sel, el: document.querySelector('.panel ' + sel) }))
              .filter((x) => x.el);
            for (let i = 0; i < sections.length; i++) {
              const a = sections[i].el.getBoundingClientRect();
              for (let j = i + 1; j < sections.length; j++) {
                const b = sections[j].el.getBoundingClientRect();
                const hit = intersects(a, b);
                if (hit) return { where: 'sections', a: sections[i].sel, b: sections[j].sel, ...hit };
              }
            }
            // 2. Non-scrolled buttons (.tabs, .palette, .controls) must never overlap each other
            const outerBtns = [...document.querySelectorAll('.panel .tabs button, .panel .palette button, .panel .controls button')];
            for (let i = 0; i < outerBtns.length; i++) {
              const a = outerBtns[i].getBoundingClientRect();
              for (let j = i + 1; j < outerBtns.length; j++) {
                const b = outerBtns[j].getBoundingClientRect();
                const hit = intersects(a, b);
                if (hit) return { where: 'outer', a: outerBtns[i].textContent?.trim(), b: outerBtns[j].textContent?.trim(), ...hit };
              }
            }
            // 3. Buttons inside .program must never overlap each other
            const progBtns = [...document.querySelectorAll('.panel .program button')];
            for (let i = 0; i < progBtns.length; i++) {
              const a = progBtns[i].getBoundingClientRect();
              for (let j = i + 1; j < progBtns.length; j++) {
                const b = progBtns[j].getBoundingClientRect();
                const hit = intersects(a, b);
                if (hit) return { where: 'program', a: progBtns[i].textContent?.trim(), b: progBtns[j].textContent?.trim(), ...hit };
              }
            }
            return null;
          })()`);
          if (overlap) {
            throw new Error(`${vp.name} button overlap on ${lv.id}: ${JSON.stringify(overlap)}`);
          }
        }
      }
      console.log(`responsive ${vp.name} (${vp.width}x${vp.height}): all mechanics fit & 0 button overlaps!`);
    }
    await send('Emulation.clearDeviceMetricsOverride');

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
