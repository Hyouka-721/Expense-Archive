(function () {
  'use strict';

  var DATA = [];
  var MONTHS_PER_BATCH = 12;
  var shownMonths = MONTHS_PER_BATCH;

  var TZ = 8 * 3600 * 1000;
  function d(ms) { return new Date(ms + TZ); }
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function ymd(ms) { var x = d(ms); return x.getUTCFullYear() + '-' + pad(x.getUTCMonth() + 1) + '-' + pad(x.getUTCDate()); }
  function ym(ms) { var x = d(ms); return x.getUTCFullYear() + ' 年 ' + (x.getUTCMonth() + 1) + ' 月'; }
  function ymKey(ms) { var x = d(ms); return x.getUTCFullYear() + '-' + pad(x.getUTCMonth() + 1); }
  function yearOf(ms) { return d(ms).getUTCFullYear(); }
  function i18n(n) { return Number(n).toLocaleString('zh-CN'); }
  function i18n2(v) { return Number(v).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function cssv(n) { return getComputedStyle(document.documentElement).getPropertyValue(n).trim(); }
  function niceMax(v) {
    if (v <= 0) return 1;
    var mag = Math.pow(10, Math.floor(Math.log(v) / Math.LN10));
    var ms = [1, 1.5, 2, 2.5, 3, 4, 5, 7.5, 10];
    for (var i = 0; i < ms.length; i++) if (v <= ms[i] * mag) return ms[i] * mag;
    return 10 * mag;
  }

  var CAT_CN = {
    meals: '餐饮', transportation: '交通', education: '教育', shopping: '购物', snacks: '零食',
    transfer: '转账', homeFurnishing: '家居', beauty: '美妆', clothing: '服饰', entertainment: '娱乐',
    digital: '数码', dailyNecessities: '日用品', travel: '旅行', medical: '医疗', service: '服务',
    telecommunication: '通讯', billsPayment: '缴费', socialRelations: '人情', other: '其他',
    secondHandTrading: '二手', housing: '住房', 'part-timeIncome': '兼职收入', bonus: '奖金',
    salary: '工资', 'tobacco&alcohol': '烟酒', sports: '运动', insurance: '保险',
    accommodation: '住宿', ticket: '票务', fruit: '水果', groceries: '买菜', coffee: '咖啡'
  };
  function catCn(c) { return CAT_CN[c] || c || '未分类'; }

  /* Stripe 渐变 stops 派生的数据色板；深色下提亮一档 */
  var PALETTE_LIGHT = ['#533afd', '#665efd', '#ea2261', '#f96bee', '#9b6829', '#1c1e54', '#4434d4', '#b9b9f9', '#f5e9d4', '#64748d'];
  var PALETTE_DARK = ['#8b7cff', '#a99dff', '#ff6b9d', '#f96bee', '#f0c878', '#cbd5e1', '#6d5ce0', '#665efd', '#f5e9d4', '#94a3b8'];
  function palette() { return document.documentElement.dataset.theme === 'cinema' ? PALETTE_DARK : PALETTE_LIGHT; }

  var state = { type: 'all', sort: 'time', search: '', cat: '', year: '', view: 'list' };

  /* ---------- 页眉交互 ---------- */
  document.querySelector('.brand-name').addEventListener('click', function () {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  document.getElementById('btn-theme').addEventListener('click', function () {
    var next = document.documentElement.dataset.theme === 'cinema' ? 'cream' : 'cinema';
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('theme', next); } catch (e) {}
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', next === 'cinema' ? '#0a1020' : '#ffffff');
    renderHero();
    if (state.view === 'report') renderReport();
  });

  var btnStats = document.getElementById('btn-stats');
  function switchView(on) {
    state.view = on ? 'report' : 'list';
    btnStats.textContent = on ? '返回列表' : '年度报告';
    btnStats.classList.toggle('is-on', on);
    btnStats.setAttribute('aria-pressed', on ? 'true' : 'false');
    document.getElementById('list').hidden = on;
    document.getElementById('report').hidden = !on;
    document.querySelector('.toolbar').style.display = on ? 'none' : '';
    if (on) renderReport(); else renderList();
  }
  btnStats.addEventListener('click', function () {
    var on = state.view !== 'report';
    switchView(on);
    try { history.replaceState(null, '', on ? '#report' : location.pathname); } catch (e) {}
  });

  /* ---------- 筛选 ---------- */
  document.querySelectorAll('.seg[aria-label="收支筛选"] button').forEach(function (b) {
    b.addEventListener('click', function () {
      document.querySelectorAll('.seg[aria-label="收支筛选"] button').forEach(function (x) {
        x.classList.remove('is-on'); x.setAttribute('aria-pressed', 'false');
      });
      b.classList.add('is-on'); b.setAttribute('aria-pressed', 'true');
      state.type = b.dataset.type; shownMonths = MONTHS_PER_BATCH; renderList();
    });
  });
  document.querySelectorAll('.seg[aria-label="排序"] button').forEach(function (b) {
    b.addEventListener('click', function () {
      document.querySelectorAll('.seg[aria-label="排序"] button').forEach(function (x) {
        x.classList.remove('is-on'); x.setAttribute('aria-pressed', 'false');
      });
      b.classList.add('is-on'); b.setAttribute('aria-pressed', 'true');
      state.sort = b.dataset.sort; shownMonths = MONTHS_PER_BATCH; renderList();
    });
  });
  var searchEl = document.getElementById('f-search'), searchTimer = null;
  searchEl.addEventListener('input', function () {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(function () {
      state.search = searchEl.value.trim(); shownMonths = MONTHS_PER_BATCH; renderList();
    }, 180);
  });
  document.getElementById('f-cat').addEventListener('change', function (e) {
    state.cat = e.target.value; shownMonths = MONTHS_PER_BATCH; renderList();
  });
  document.getElementById('f-year').addEventListener('change', function (e) {
    state.year = e.target.value; shownMonths = MONTHS_PER_BATCH; renderList();
  });

  function filtered() {
    var q = state.search.toLowerCase();
    var list = DATA.filter(function (x) {
      if (state.type === 'exp' && x.y !== 0) return false;
      if (state.type === 'inc' && x.y !== 1) return false;
      if (state.cat && catCn(x.c) !== state.cat) return false;
      if (state.year && String(yearOf(x.t)) !== state.year) return false;
      if (q) {
        var hay = ((x.p || '') + ' ' + (x.r || '') + ' ' + (x.m || '') + ' ' + catCn(x.c)).toLowerCase();
        if (hay.indexOf(q) < 0) return false;
      }
      return true;
    });
    list.sort(state.sort === 'amount'
      ? function (a, b) { return b.a - a.a; }
      : function (a, b) { return b.t - a.t; });
    return list;
  }

  /* ---------- Hero ---------- */
  function renderHero() {
    var exp = [], inc = [];
    DATA.forEach(function (x) { (x.y === 1 ? inc : exp).push(x); });
    var expTotal = exp.reduce(function (s, x) { return s + x.a; }, 0);
    var incTotal = inc.reduce(function (s, x) { return s + x.a; }, 0);
    var now = new Date(Date.now() + TZ);
    var curKey = now.getUTCFullYear() + '-' + pad(now.getUTCMonth() + 1);
    var monthExp = exp.filter(function (x) { return ymKey(x.t) === curKey; });
    var monthSum = monthExp.reduce(function (s, x) { return s + x.a; }, 0);
    var ts = DATA.map(function (x) { return x.t; });
    var days = Math.max(1, Math.round((Math.max.apply(null, ts) - Math.min.apply(null, ts)) / 86400000));
    var parts = i18n2(expTotal).split('.');
    document.getElementById('hero-number').innerHTML =
      '<span class="cur">¥</span>' + parts[0] + (parts[1] ? '<span style="font-size:.42em;letter-spacing:0">.' + parts[1] + '</span>' : '');
    document.getElementById('hero-sub').innerHTML =
      '<span>' + i18n(exp.length) + ' 笔支出</span><span class="dot"></span>' +
      '<span>' + (days / 365.25).toFixed(1) + ' 年</span><span class="dot"></span>' +
      '<span>2018 — 2026</span>';

    var cells = [
      { l: '总收入', v: '¥' + i18n(Math.round(incTotal)), c: 'inc', s: inc.length + ' 笔' },
      { l: '本月支出', v: '¥' + i18n(Math.round(monthSum)), c: '', s: monthExp.length + ' 笔' },
      { l: '净支出', v: '¥' + i18n(Math.round(expTotal - incTotal)), c: '', s: '支出 − 收入' },
      { l: '笔均消费', v: '¥' + (expTotal / Math.max(exp.length, 1)).toFixed(2), c: '', s: '中位约 ¥10' }
    ];
    document.getElementById('hero-side').innerHTML = cells.map(function (x) {
      return '<div class="kpi"><div class="kpi-l">' + x.l + '</div><div class="kpi-v num ' + (x.c || '') + '">' +
        x.v + '</div><div class="kpi-s">' + x.s + '</div></div>';
    }).join('');
  }

  /* ---------- Ledger ---------- */
  function renderList() {
    var list = filtered();
    var host = document.getElementById('list');
    document.getElementById('foot-count').textContent = '共 ' + i18n(list.length) + ' 条';

    if (!list.length) {
      host.innerHTML = '<div class="empty"><div class="empty-t">没有符合条件的记录</div>' +
        '<div class="empty-s">试试清空搜索词，或切换「全部」收支类型</div></div>';
      return;
    }
    var groups = [], curKey = null, cur = null;
    list.forEach(function (x) {
      var k = ymKey(x.t);
      if (k !== curKey) { curKey = k; cur = { ms: x.t, items: [] }; groups.push(cur); }
      cur.items.push(x);
    });
    var WD = ['日', '一', '二', '三', '四', '五', '六'];
    var html = groups.slice(0, shownMonths).map(function (g) {
      var sum = g.items.reduce(function (s, x) { return s + (x.y === 0 ? x.a : -x.a); }, 0);
      var rows = g.items.map(function (x) {
        var isInc = x.y === 1, dt = d(x.t);
        var merchant = x.m || '', goods = x.p || '', note = x.r || '';
        /* 商品名优先做主标题；备注作为主标题的补充；都没有则用商户兜底 */
        var primary = goods || note || merchant || '(未记录)';
        var secondary = '';
        if (goods) {
          secondary = note || merchant;           /* 商品名在上 → 副标题放备注，其次商户 */
        } else if (note && merchant && note !== merchant) {
          secondary = merchant;                    /* 备注在上 → 副标题放商户 */
        }
        return '<div class="tx">' +
          '<div class="tx-date"><b>' + pad(dt.getUTCDate()) + '</b><i>周' + WD[dt.getUTCDay()] + '</i></div>' +
          '<div class="tx-main"><span class="tx-name">' + esc(primary) + '</span>' +
          (secondary ? '<span class="tx-note">' + esc(secondary) + '</span>' : '') + '</div>' +
          '<span class="tx-cat">' + esc(catCn(x.c)) + '</span>' +
          '<span class="tx-amt ' + (isInc ? 'inc' : 'exp') + '">' + (isInc ? '+' : '−') + i18n2(x.a) + '</span>' +
          '</div>';
      }).join('');
      return '<div class="month"><div class="month-head"><span class="month-name">' + ym(g.ms) +
        '</span><span class="month-count">' + g.items.length + ' 笔</span><span class="month-net">' +
        (sum >= 0 ? '支出 <b>¥' : '净收入 <b>¥') + i18n(Math.round(Math.abs(sum))) + '</b></span></div>' + rows + '</div>';
    }).join('');
    if (groups.length > shownMonths) {
      html += '<div class="more"><button type="button" class="pill ghost" id="btn-more">载入更早的账单 · 还有 ' +
        (groups.length - shownMonths) + ' 个月</button></div>';
    }
    host.innerHTML = html;
    var more = document.getElementById('btn-more');
    if (more) more.addEventListener('click', function () { shownMonths += MONTHS_PER_BATCH; renderList(); });
  }

  /* ---------- Report ---------- */
  function agg() {
    var exp = [], inc = [], byYear = {}, byCat = {}, byMonth = {}, byHour = {}, byMerchant = {};
    DATA.forEach(function (x) {
      var y = yearOf(x.t), k = ymKey(x.t), h = d(x.t).getUTCHours();
      var c = catCn(x.c), m = x.m || '(未记录)';
      if (!byYear[y]) byYear[y] = { exp: 0, inc: 0 };
      if (!byHour[h]) byHour[h] = 0;
      if (x.y === 1) { inc.push(x); byYear[y].inc += x.a; }
      else {
        exp.push(x); byYear[y].exp += x.a;
        if (!byCat[c]) byCat[c] = { amount: 0, count: 0 };
        byCat[c].amount += x.a; byCat[c].count++;
        if (!byMonth[k]) byMonth[k] = 0;
        byMonth[k] += x.a;
        if (!byMerchant[m]) byMerchant[m] = { amount: 0, count: 0 };
        byMerchant[m].amount += x.a; byMerchant[m].count++;
        byHour[h]++;
      }
    });
    return {
      exp: exp, inc: inc, byYear: byYear, byCat: byCat, byMonth: byMonth,
      byHour: byHour, byMerchant: byMerchant,
      expTotal: exp.reduce(function (s, x) { return s + x.a; }, 0),
      incTotal: inc.reduce(function (s, x) { return s + x.a; }, 0)
    };
  }

  function svgOpen(w, h) { return '<svg viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="xMidYMid meet" role="img">'; }
  function gridLines(vmax, left, top, pw, ph, fmt, w) {
    var s = '', grid = cssv('--hairline');
    for (var i = 0; i <= 4; i++) {
      var val = vmax * i / 4, y = top + ph - ph * i / 4;
      s += '<line x1="' + left + '" y1="' + y.toFixed(1) + '" x2="' + (w - 12) + '" y2="' + y.toFixed(1) + '" stroke="' + grid + '"/>';
      s += '<text x="' + (left - 7) + '" y="' + (y + 4).toFixed(1) + '" text-anchor="end" class="st-text">' + fmt(val) + '</text>';
    }
    return s;
  }
  function chartYearly(A) {
    var W = 720, H = 260, left = 48, top = 20, pw = W - left - 16, ph = H - top - 38;
    var years = Object.keys(A.byYear).sort();
    var vmax = niceMax(Math.max.apply(null, years.map(function (y) { return Math.max(A.byYear[y].exp, A.byYear[y].inc); })));
    var s = svgOpen(W, H) + gridLines(vmax, left, top, pw, ph, function (v) { return '¥' + (v / 1000).toFixed(0) + 'k'; }, W);
    var expC = cssv('--expense'), incC = cssv('--income');
    var slot = pw / years.length, bw = Math.max(4, slot * 0.26);
    years.forEach(function (y, i) {
      var cx = left + slot * (i + 0.5);
      [['exp', expC], ['inc', incC]].forEach(function (p, j) {
        var v = A.byYear[y][p[0]], h = ph * v / vmax, x = cx - bw - 1 + j * (bw + 2);
        s += '<rect x="' + x.toFixed(1) + '" y="' + (top + ph - h).toFixed(1) + '" width="' + bw.toFixed(1) +
          '" height="' + h.toFixed(1) + '" rx="2" fill="' + p[1] + '" opacity=".88"><title>' + y + ' ' +
          (p[0] === 'exp' ? '支出' : '收入') + ': ¥' + i18n2(v) + '</title></rect>';
      });
      s += '<text x="' + cx.toFixed(1) + '" y="' + (top + ph + 15) + '" text-anchor="middle" class="st-text">' + y + '</text>';
    });
    s += '<rect x="' + (left + 4) + '" y="' + (top - 6) + '" width="10" height="10" rx="2" fill="' + expC + '"/>';
    s += '<text x="' + (left + 18) + '" y="' + (top + 3) + '" class="st-text">支出</text>';
    s += '<rect x="' + (left + 58) + '" y="' + (top - 6) + '" width="10" height="10" rx="2" fill="' + incC + '"/>';
    s += '<text x="' + (left + 72) + '" y="' + (top + 3) + '" class="st-text">收入</text>';
    return s + '</svg>';
  }
  function chartDonut(A) {
    var W = 380, H = 290, cx = 120, cy = 145, r = 92, rw = 38;
    var cats = Object.keys(A.byCat).sort(function (a, b) { return A.byCat[b].amount - A.byCat[a].amount; }).slice(0, 10);
    var s = svgOpen(W, H), ang = -Math.PI / 2, pal = palette();
    cats.forEach(function (name, i) {
      var v = A.byCat[name].amount, frac = v / A.expTotal, sw = frac * 2 * Math.PI;
      var a0 = ang, a1 = ang + sw, lg = sw > Math.PI ? 1 : 0, col = pal[i % pal.length];
      var x0 = cx + r * Math.cos(a0), y0 = cy + r * Math.sin(a0);
      var x1 = cx + r * Math.cos(a1), y1 = cy + r * Math.sin(a1);
      var xi0 = cx + (r - rw) * Math.cos(a1), yi0 = cy + (r - rw) * Math.sin(a1);
      var xi1 = cx + (r - rw) * Math.cos(a0), yi1 = cy + (r - rw) * Math.sin(a0);
      var p = 'M ' + x0.toFixed(1) + ' ' + y0.toFixed(1) + ' A ' + r + ' ' + r + ' 0 ' + lg + ' 1 ' +
        x1.toFixed(1) + ' ' + y1.toFixed(1) + ' L ' + xi0.toFixed(1) + ' ' + yi0.toFixed(1) +
        ' A ' + (r - rw) + ' ' + (r - rw) + ' 0 ' + lg + ' 0 ' + xi1.toFixed(1) + ' ' + yi1.toFixed(1) + ' Z';
      s += '<path d="' + p + '" fill="' + col + '" stroke="' + cssv('--canvas') + '" stroke-width="2"><title>' +
        esc(name) + ': ¥' + i18n2(v) + ' (' + (frac * 100).toFixed(1) + '%)</title></path>';
      ang = a1;
    });
    s += '<text x="' + cx + '" y="' + (cy - 3) + '" text-anchor="middle" font-size="15" font-weight="600" letter-spacing="0" fill="' + cssv('--ink') + '">¥' + (A.expTotal / 10000).toFixed(1) + '万</text>';
    s += '<text x="' + cx + '" y="' + (cy + 14) + '" text-anchor="middle" class="st-text">总支出</text>';
    cats.forEach(function (name, i) {
      var ly = 26 + i * 24;
      s += '<rect x="244" y="' + ly + '" width="9" height="9" rx="2" fill="' + pal[i % pal.length] + '"/>';
      s += '<text x="259" y="' + (ly + 8) + '" class="st-text">' + esc(name) + ' ' + (A.byCat[name].amount / A.expTotal * 100).toFixed(1) + '%</text>';
    });
    return s + '</svg>';
  }
  function chartMonth(A) {
    var W = 440, H = 240, left = 44, top = 18, pw = W - left - 26, ph = H - top - 38;
    var months = Object.keys(A.byMonth).sort(), vals = months.map(function (m) { return A.byMonth[m]; });
    var vmax = niceMax(Math.max.apply(null, vals));
    var s = svgOpen(W, H) + gridLines(vmax, left, top, pw, ph, function (v) { return '¥' + (v / 1000).toFixed(0) + 'k'; }, W);
    var acc = cssv('--accent'), pts = [], n = months.length;
    months.forEach(function (m, i) { pts.push([left + pw * i / Math.max(n - 1, 1), top + ph - ph * A.byMonth[m] / vmax]); });
    var poly = pts.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' ');
    s += '<polygon points="' + left + ',' + (top + ph) + ' ' + poly + ' ' + (left + pw) + ',' + (top + ph) + '" fill="' + acc + '" opacity=".1"/>';
    s += '<polyline points="' + poly + '" fill="none" stroke="' + acc + '" stroke-width="2" stroke-linejoin="round"/>';
    pts.forEach(function (p, i) {
      s += '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="2.4" fill="' + acc + '"><title>' + months[i] + ': ¥' + i18n2(A.byMonth[months[i]]) + '</title></circle>';
      var last = i === n - 1;
      if (i % Math.max(1, Math.floor(n / 8)) === 0 || last)
        s += '<text x="' + p[0].toFixed(1) + '" y="' + (top + ph + 15) + '" text-anchor="' + (last ? 'end' : 'middle') + '" class="st-text">' + months[i].slice(2) + '</text>';
    });
    return s + '</svg>';
  }
  function chartMerchant(A) {
    var list = Object.keys(A.byMerchant).sort(function (a, b) { return A.byMerchant[b].amount - A.byMerchant[a].amount; }).slice(0, 10);
    var W = 440, rh = 27, H = list.length * rh + 18, left = 128, right = 54;
    var mx = Math.max.apply(null, list.map(function (m) { return A.byMerchant[m].amount; }));
    var s = svgOpen(W, H), col = cssv('--accent');
    list.forEach(function (m, i) {
      var y = 6 + i * rh, w = (W - left - right) * A.byMerchant[m].amount / mx;
      var lbl = m.length > 7 ? m.slice(0, 6) + '…' : m;
      s += '<text x="' + (left - 9) + '" y="' + (y + 16) + '" text-anchor="end" class="st-text">' + esc(lbl) + '</text>';
      s += '<rect x="' + left + '" y="' + (y + 5) + '" width="' + w.toFixed(1) + '" height="16" rx="2" fill="' + col + '" opacity=".82"><title>' +
        esc(m) + ': ¥' + i18n2(A.byMerchant[m].amount) + ' / ' + A.byMerchant[m].count + '笔</title></rect>';
      s += '<text x="' + (left + w + 5).toFixed(1) + '" y="' + (y + 17) + '" class="st-text">¥' + (A.byMerchant[m].amount / 1000).toFixed(1) + 'k</text>';
    });
    return s + '</svg>';
  }
  function chartHour(A) {
    var W = 440, H = 220, left = 34, top = 16, pw = W - left - 14, ph = H - top - 36;
    var vals = []; for (var h = 0; h < 24; h++) vals.push(A.byHour[h] || 0);
    var vmax = niceMax(Math.max.apply(null, vals));
    var s = svgOpen(W, H) + gridLines(vmax, left, top, pw, ph, function (v) { return v.toFixed(0); }, W);
    var slot = pw / 24, bw = slot * 0.68, acc = cssv('--accent'), hi = cssv('--expense');
    vals.forEach(function (v, h) {
      var x = left + slot * h + (slot - bw) / 2, bh = ph * v / vmax;
      s += '<rect x="' + x.toFixed(1) + '" y="' + (top + ph - bh).toFixed(1) + '" width="' + bw.toFixed(1) +
        '" height="' + bh.toFixed(1) + '" rx="1.5" fill="' + ((h === 11 || h === 17) ? hi : acc) + '" opacity=".82"><title>' + h + '时: ' + v + '笔</title></rect>';
      s += '<text x="' + (x + bw / 2).toFixed(1) + '" y="' + (top + ph + 14) + '" text-anchor="middle" class="st-text">' + pad(h) + '</text>';
    });
    return s + '</svg>';
  }

  function renderReport() {
    var A = agg();
    var years = Object.keys(A.byYear).sort();
    var peakY = years.reduce(function (a, b) { return A.byYear[b].exp > A.byYear[a].exp ? b : a; }, years[0]);
    var peakH = 0, peakV = 0, second = 0, secondV = 0;
    for (var h = 0; h < 24; h++) {
      if ((A.byHour[h] || 0) > peakV) { secondV = peakV; second = peakH; peakV = A.byHour[h]; peakH = h; }
      else if ((A.byHour[h] || 0) > secondV) { secondV = A.byHour[h]; second = h; }
    }
    var cells = [
      { l: '总支出', v: '¥' + i18n(Math.round(A.expTotal)), c: 'exp' },
      { l: '总收入', v: '¥' + i18n(Math.round(A.incTotal)), c: 'inc' },
      { l: '净支出', v: '¥' + i18n(Math.round(A.expTotal - A.incTotal)), c: '' },
      { l: '笔均消费', v: '¥' + (A.expTotal / Math.max(A.exp.length, 1)).toFixed(2), c: '' },
      { l: '账单条数', v: i18n(DATA.length), c: '' }
    ];
    document.getElementById('report').innerHTML =
      '<div class="rcard"><h3>数据概览</h3><div class="kpi-row">' +
        cells.map(function (m) { return '<div class="kpi-cell"><div class="l">' + m.l + '</div><div class="v num ' + m.c + '">' + m.v + '</div></div>'; }).join('') +
      '</div></div>' +
      '<div class="rcard"><h3>年度收支趋势</h3>' + chartYearly(A) + '</div>' +
      '<div class="rgrid">' +
        '<div class="rcard"><h3>支出分类占比</h3>' + chartDonut(A) + '</div>' +
        '<div class="rcard"><h3>月度消费趋势</h3>' + chartMonth(A) + '</div>' +
      '</div><div class="rgrid">' +
        '<div class="rcard"><h3>商户支出排行</h3>' + chartMerchant(A) + '</div>' +
        '<div class="rcard"><h3>24 小时消费分布</h3>' + chartHour(A) + '</div>' +
      '</div>' +
      '<div class="rcard"><h3>亮点</h3><div class="r-note">支出峰值在 <b>' + peakY + ' 年</b>，共 ¥' + i18n(Math.round(A.byYear[peakY].exp)) +
        '；消费高峰在 <b>' + pad(peakH) + ' 点（' + peakV + ' 笔）</b>与 <b>' + pad(second) + ' 点（' + secondV + ' 笔）</b>，' +
        '正好是午餐与晚餐时段；笔均 ¥' + (A.expTotal / Math.max(A.exp.length, 1)).toFixed(2) + '，中位数约 ¥10，属日常小额高频消费。</div></div>';
  }

  /* ---------- 初始化 ---------- */
  function init() {
    fetch('data/bills.json').then(function (r) { return r.json(); }).then(function (data) {
      DATA = data.items || [];
      DATA.sort(function (a, b) { return b.t - a.t; });
      var ts = DATA.map(function (x) { return x.t; });
      document.getElementById('foot-range').textContent = ymd(Math.min.apply(null, ts)) + ' — ' + ymd(Math.max.apply(null, ts));
      var cats = {}, years = {};
      DATA.forEach(function (x) { cats[catCn(x.c)] = 1; years[yearOf(x.t)] = 1; });
      var sel = document.getElementById('f-cat');
      Object.keys(cats).sort().forEach(function (c) { var o = document.createElement('option'); o.value = c; o.textContent = c; sel.appendChild(o); });
      var selY = document.getElementById('f-year');
      Object.keys(years).sort().reverse().forEach(function (y) { var o = document.createElement('option'); o.value = y; o.textContent = y; selY.appendChild(o); });
      renderHero(); renderList();
      if (location.hash === '#report') switchView(true);
    }).catch(function () {
      document.getElementById('list').innerHTML = '<div class="empty"><div class="empty-t">数据载入失败</div>' +
        '<div class="empty-s">请用 http(s) 打开页面（file:// 下 fetch 会被拦截）</div></div>';
    });
  }
  init();
})();
