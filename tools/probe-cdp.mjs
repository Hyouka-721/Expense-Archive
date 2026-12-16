/**
 * CDP 探针：用 Chrome DevTools Protocol 直接驱动 headless Chrome
 *  - 真实限速（Network.emulateNetworkConditions）模拟线上 3–9 KB/s 慢网
 *  - 直接在页面里 evaluate，不用 iframe 虚拟时钟竞态
 *  - 读 performance 资源、Cache Storage、控制台报错、横向溢出
 *  - 截图存盘
 *
 * 用法：node tools/probe-cdp.mjs [--page index.html] [--profile DIR] [--throttle 8192] [--shot out.png]
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9333 + (Number(process.env.CDP_PORT_OFFSET) || 0);
const BASE = process.env.BASE || 'http://127.0.0.1:8899';

const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const PAGE = arg('page', 'index.html');
const PROFILE = arg('profile', `C:/Users/33329/AppData/Local/Temp/pf_cdp_${PAGE.replace(/\W/g, '_')}`);
const THROTTLE = Number(arg('throttle', '0'));           // bytes/s，0 = 不限速
const LATENCY = Number(arg('latency', '0'));            // ms
const SHOT = arg('shot', '');
const WIDTH = Number(arg('w', '390'));
const HEIGHT = Number(arg('h', '844'));

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

async function main() {
  fs.mkdirSync(PROFILE, { recursive: true });
  const chrome = spawn(CHROME, [
    '--headless=new', '--disable-gpu', '--no-sandbox', '--no-first-run', '--no-default-browser-check',
    '--disable-extensions', '--disable-background-networking', '--hide-scrollbars',
    `--remote-debugging-port=${PORT}`, `--user-data-dir=${PROFILE}`, 'about:blank'
  ], { stdio: ['ignore', 'ignore', 'ignore'] });

  let wsUrl = null;
  for (let i = 0; i < 80; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${PORT}/json/version`);
      const j = await r.json();
      wsUrl = j.webSocketDebuggerUrl; break;
    } catch (e) { await sleep(250); }
  }
  if (!wsUrl) { chrome.kill(); throw new Error('Chrome 未能启动调试端口'); }

  // 建一个新标签页
  let target = null;
  for (let i = 0; i < 40; i++) {
    try {
      /* 必须是 about:blank：若指向站点根目录会先预热一次 HTTP 缓存，"冷启动"就测不准了 */
      const r = await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: 'PUT' });
      target = await r.json(); break;
    } catch (e) { await sleep(200); }
  }
  if (!target) { chrome.kill(); throw new Error('无法创建标签页'); }

  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });

  let id = 0;
  const pending = new Map();
  const events = [];
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(JSON.stringify(m.error))) : p.res(m.result); }
    else if (m.method) events.push(m);
  };
  const send = (method, params = {}) => new Promise((res, rej) => {
    const mid = ++id; pending.set(mid, { res, rej });
    ws.send(JSON.stringify({ id: mid, method, params }));
    setTimeout(() => { if (pending.has(mid)) { pending.delete(mid); rej(new Error('timeout ' + method)); } }, 120000);
  });

  const consoleErrors = [];
  const consoleAll = [];

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Network.enable');
  await send('Log.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: WIDTH, height: HEIGHT, deviceScaleFactor: 2, mobile: true });

  /* --theme cream|cinema：在每次文档加载前预设主题，head 里的 initTheme 脚本即可读到 */
  const THEME = arg('theme', '');
  if (THEME === 'cream' || THEME === 'cinema') {
    await send('Page.addScriptToEvaluateOnNewDocument', {
      source: "try{localStorage.setItem('theme','" + THEME + "')}catch(e){}"
    });
  }

  /* --blockdata 1：屏蔽一切账单数据请求。若页面仍能渲染 → 数据只能来自 Cache Storage */
  if (arg('blockdata', '') === '1') {
    await send('Network.setBlockedURLs', { urls: ['*bills*.json*'] });
  }

  if (THROTTLE > 0) {
    await send('Network.emulateNetworkConditions', {
      offline: false, latency: LATENCY,
      downloadThroughput: THROTTLE, uploadThroughput: THROTTLE * 2
    });
  }

  const evalJS0 = async (expr) => {
    const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true });
    return r.exceptionDetails ? null : r.result.value;
  };
  const evalJS = async (expr, awaitPromise = false) => {
    const r = await send('Runtime.evaluate', { expression: expr, awaitPromise, returnByValue: true });
    if (r.exceptionDetails) return { __err: r.exceptionDetails.exception?.description || r.exceptionDetails.text };
    return r.result.value;
  };

  const t0 = Date.now();
  await send('Page.navigate', { url: `${BASE}/${PAGE}` });
  await sleep(300);

  /* --earlyshot：不等渲染，立刻抓一张（用来看加载骨架屏） */
  if (arg('earlyshot', '')) {
    await sleep(Number(arg('earlyshot', '1200')));
    const r = await send('Page.captureScreenshot', { format: 'png' });
    fs.mkdirSync(path.dirname(arg('earlyshot')), { recursive: true });
    fs.writeFileSync(arg('earlyshot'), Buffer.from(r.data, 'base64'));
    const sk = await evalJS0(`(function(){return {boot: !!document.querySelector('.boot'), bootHtml: (document.querySelector('.boot')||{}).innerHTML ? document.querySelector('.boot').innerHTML.length : 0}})()`);
    console.log('EARLYSHOT', JSON.stringify(sk));
  }


  /* 轮询等待渲染完成 */
  const readyExpr = PAGE.includes('index') ? `!!document.querySelector('.month-card')`
    : PAGE.includes('analysis') ? `!!document.querySelector('#donut-chart path[data-cat]')`
    : `!!document.querySelector('.day-item')`;
  const waitReady = async (budgetMs, base) => {
    const b = base == null ? t0 : base;
    let ready = false, waited = 0;
    while (waited < budgetMs) {
      await sleep(120);
      waited = Date.now() - b;
      try { ready = await evalJS(readyExpr); } catch (e) {}
      if (ready) break;
    }
    return ready;
  };
  let ready = await waitReady(120000, t0);
  let renderMs = Date.now() - t0;
  let phase2 = null;

  /* 模式 2：清空 HTTP 缓存后重载 —— 若渲染仍很快，说明命中的是 Cache Storage（SWR）而非 HTTP 缓存 */
  if (arg('coldhttp', '') === '1') {
    await sleep(800);
    await send('Network.clearBrowserCache');
    const t1 = Date.now();
    await send('Page.reload', { ignoreCache: false });
    await sleep(250);
    const ready2 = await waitReady(120000, t1);
    const renderMs2 = Date.now() - t1;
    await sleep(600);
    const ents2 = await evalJS(`performance.getEntriesByType('resource').filter(function(e){return /bills/.test(e.name)}).map(function(e){return {name:e.name.split('/').pop().split('?')[0],encoded:e.encodedBodySize,transfer:e.transferSize,dur:Math.round(e.duration),end:Math.round(e.responseEnd)}})`);
    phase2 = { ready2, renderMs2, resources: ents2 };
  }

  await sleep(600);

  const probe = await evalJS(`(function(){
    var out = {};
    var ents = performance.getEntriesByType('resource');
    out.resources = ents.filter(function(e){return /bills/.test(e.name)}).map(function(e){
      return { name: e.name.split('/').pop().split('?')[0], encoded: e.encodedBodySize, transfer: e.transferSize,
               dur: Math.round(e.duration), start: Math.round(e.startTime), end: Math.round(e.responseEnd) };
    });
    out.nav = (function(){var n=performance.getEntriesByType('navigation')[0];
      return n ? {domContentLoaded: Math.round(n.domContentLoadedEventEnd), load: Math.round(n.loadEventEnd),
                  ttfb: Math.round(n.responseStart), transfer: n.transferSize, encoded: n.encodedBodySize} : null;})();
    out.bootPresent = !!document.querySelector('.boot');
    out.overflow = document.documentElement.scrollWidth - document.documentElement.clientWidth;
    var q = function(s){return document.querySelectorAll(s).length};
    out.counts = { month_card:q('.month-card'), day_group:q('.day-group'), day_item:q('.day-item'),
                   slices:q('#donut-chart path[data-cat]'), donut_text:q('#donut-chart text'),
                   st_row:q('.st-row'), trend_rect:q('#trend-chart rect') };
    function txt(s){var e=document.querySelector(s);return e?e.textContent.trim():null}
    out.text = { title: document.title,
      recent: txt('#recent-title'), home_count: txt('#home-count'), left: txt('#left-value'), right: txt('#right-value'),
      first_nm: txt('.day-item .info .nm'), first_sub: txt('.day-item .info .sub'),
      mb_title: txt('.mb-title'), period_total: txt('#period-total'), struct_title: txt('#struct-title'),
      st_first: txt('.st-row .st-name'), foot: txt('#foot-range') };
    return out;
  })()`);

  const cacheInfo = await evalJS(`(async function(){
    try{
      var c = await caches.open('xb-bills-v1');
      var r = await c.match('data/bills.min.json?v=1');
      if(!r) return {entry:false};
      var txt = await r.text();
      return { entry:true, bytes: txt.length, v: (JSON.parse(txt)||{}).v };
    }catch(e){ return {entry:false, err:String(e)} }
  })()`, true);

  /* 自检：限速是否真的生效（no-store 强制走网络计时） */
  let throttleSelfCheck = null;
  if (THROTTLE > 0) {
    throttleSelfCheck = await evalJS(`(async function(){
      try{
        var t = performance.now();
        var r = await fetch('data/bills.min.json?probe=' + Date.now(), { cache: 'no-store' });
        var b = await r.arrayBuffer();
        var ms = performance.now() - t;
        return { ms: Math.round(ms), bytes: b.byteLength, bytesPerSec: Math.round(b.byteLength / (ms/1000)) };
      }catch(e){ return { err: String(e) } }
    })()`, true);
  }

  for (const e of events) {
    if (e.method === 'Runtime.exceptionThrown') {
      consoleErrors.push(e.params.exceptionDetails?.exception?.description || e.params.exceptionDetails?.text || 'exception');
    }
    if (e.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(e.params.type)) {
      consoleAll.push(e.params.type + ': ' + e.params.args.map(a => a.value ?? a.description ?? a.type).join(' '));
    }
    if (e.method === 'Log.entryAdded' && e.params.entry.level === 'error') {
      consoleErrors.push('[log] ' + e.params.entry.text);
    }
  }

  /* --eval：渲染后执行一段交互脚本，结果放进 report.custom */
  let custom = null;
  const EV = arg('eval', '');
  if (EV) {
    const code = fs.readFileSync(EV, 'utf8');
    await sleep(Number(arg('evalwait', '600')));
    custom = await evalJS(code, true);
  }

  /* --shot：放在 eval 之后，便于截取悬停/交互后的状态（无 eval 时行为不变） */
  let shotPath = '';
  if (SHOT) {
    const r = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
    fs.mkdirSync(path.dirname(SHOT), { recursive: true });
    fs.writeFileSync(SHOT, Buffer.from(r.data, 'base64'));
    shotPath = SHOT;
  }

  const report = {
    page: PAGE, profile: PROFILE, throttle: THROTTLE ? THROTTLE + ' B/s' : 'none',
    renderMs, ready, probe, cache: cacheInfo, phase2, throttleSelfCheck, custom,
    consoleErrors, consoleWarnings: consoleAll
  };
  console.log(JSON.stringify(report, null, 2));

  ws.close();
  chrome.kill();
  await sleep(300);
  process.exit(0);
}

main().catch(e => { console.error('PROBE FAIL:', e.message); process.exit(1); });
