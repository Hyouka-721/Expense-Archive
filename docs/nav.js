/* nav.js — 总览 / 明细 / 分析：同页栏目切换（无整页刷新）
   原理：预取另外两页 → 点击时只替换内容区 → 重跑该页渲染脚本 → 更新地址栏。
   保留独立 URL / 深链参数 / 前进后退，但不再重新下载 HTML、CSS、shared.js 和账单数据。 */
(function () {
  'use strict';

  var PAGES = ['index.html', 'expense.html', 'analysis.html'];
  var cache = {};        // 页面名 -> { html, scripts, title }
  var pending = {};      // 页面名 -> Promise
  var scrollPos = {};    // 页面名 -> 离开时的滚动位置
  var current = location.pathname.split('/').pop() || 'index.html';
  if (PAGES.indexOf(current) < 0) return;   /* 非站点页面不接管 */

  function pagePath(href) {
    if (!href || href.charAt(0) === '#') return '';
    try {
      var u = new URL(href, location.href);
      if (u.origin !== location.origin) return '';
      var p = u.pathname.split('/').pop();
      return PAGES.indexOf(p) >= 0 ? p : '';
    } catch (e) { return ''; }
  }

  function prefetch(p) {
    if (cache[p]) return Promise.resolve(cache[p]);
    if (pending[p]) return pending[p];
    pending[p] = fetch(p, { cache: 'force-cache' }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.text();
    }).then(function (html) {
      var doc = new DOMParser().parseFromString(html, 'text/html');
      var box = document.createElement('div');
      box.innerHTML = doc.body.innerHTML;
      var scripts = [];
      Array.prototype.forEach.call(box.querySelectorAll('script'), function (s) {
        scripts.push(s.textContent || '');
        s.parentNode.removeChild(s);   /* 内联脚本不会随 innerHTML 执行，下面手动跑 */
      });
      cache[p] = { html: box.innerHTML, scripts: scripts, title: doc.title };
      delete pending[p];
      return cache[p];
    })['catch'](function () {
      delete pending[p];
      return null;
    });
    return pending[p];
  }

  function runScripts(list) {
    list.forEach(function (code) {
      if (!code || !code.trim()) return;   /* 跳过 <script src="shared.js"> */
      try { new Function(code)(); }
      catch (e) { console.error('[nav] 页面脚本执行失败', e); }
    });
  }

  var RANK = { 'index.html': 0, 'expense.html': 1, 'analysis.html': 2 };

  function motionOK() {
    return !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  /* 切到「后面的」栏目：新页从右进、旧页往左退；返回时方向反过来 */
  function apply(p) {
    var forward = (RANK[p] || 0) >= (RANK[current] || 0);
    var root = document.documentElement;
    root.style.setProperty('--xb-enter-x', forward ? '18px' : '-18px');
    root.style.setProperty('--xb-exit-x', forward ? '-12px' : '12px');

    var useVT = typeof document.startViewTransition === 'function' && motionOK();
    root.classList.add(useVT ? 'nav-vt' : 'nav-fallback');
    if (useVT) {
      try { document.startViewTransition(function () { paint(p); }); return; }
      catch (e) {}   /* 连续快速点击时 VT 可能互斥，退回直接渲染 */
    }
    paint(p);
  }

  function paint(p) {
    current = p;
    var c = cache[p];
    document.body.innerHTML = c.html;
    document.title = c.title;
    /* 先更新地址再跑脚本：expense.html 会读 location.search 的 ?cat= / ?period= */
    runScripts(c.scripts);
    var y = scrollPos[p] || 0;
    window.scrollTo(0, y);
    if (window.XB && XB.ensureBackTop) XB.ensureBackTop();   /* body 被替换后重新挂回回到顶部按钮 */
    var on = document.querySelector('.page-switch a.is-on');
    if (on && on.focus) { try { on.focus({ preventScroll: true }); } catch (e) {} }
  }

  function commit(p, url) {
    history.pushState({ xb: 1 }, '', url);
    apply(p);
  }

  document.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
    var p = pagePath(a.getAttribute('href'));
    if (!p) return;
    e.preventDefault();
    var url = new URL(a.href, location.href).href;
    if (p === current) {
      if (url !== location.href) history.pushState({ xb: 1 }, '', url);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    scrollPos[current] = window.scrollY;
    if (cache[p]) { commit(p, url); return; }
    prefetch(p).then(function (c) {
      if (c) commit(p, url);
      else location.href = url;   /* 预取失败则退回普通整页跳转，功能不丢 */
    });
  });

  /* 鼠标靠近导航就提前取，真正点击时通常已是同步切换 */
  document.addEventListener('pointerover', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a) return;
    var p = pagePath(a.getAttribute('href'));
    if (p && p !== current) prefetch(p);
  });

  window.addEventListener('popstate', function () {
    var p = location.pathname.split('/').pop() || 'index.html';
    if (PAGES.indexOf(p) < 0) { location.reload(); return; }
    if (p === current) { window.scrollTo(0, scrollPos[p] || 0); return; }
    scrollPos[current] = window.scrollY;
    prefetch(p).then(function (c) { if (c) apply(p); else location.reload(); });
  });

  /* 首屏空闲后把另外两页备好，之后切换几乎为零等待 */
  function warm() {
    PAGES.forEach(function (p) { if (p !== current) prefetch(p); });
  }
  if (window.requestIdleCallback) requestIdleCallback(warm, { timeout: 1500 });
  else setTimeout(warm, 600);
})();
