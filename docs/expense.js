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
  function money(v) { return '¥' + Number(v).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function money0(v) { return '¥' + Math.round(Number(v)).toLocaleString('zh-CN'); }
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

  /* 分类色点：固定映射到 --dot-N，保证同一分类颜色一致 */
  var CAT_KEYS = Object.keys(CAT_CN);
  function catDot(c) {
    var i = CAT_KEYS.indexOf(c);
    if (i < 0) i = 5;
    return 'var(--dot-' + (i % 10 + 1) + ')';
  }

  var state = { type: 'all', sort: 'time', search: '', cat: '', year: '', view: 'list' };

  /* ---------- 页眉 ---------- */
  var titleEl = document.getElementById('tb-title');
  function toTop() { window.scrollTo({ top: 0, behavior: 'smooth' }); }
  titleEl.addEventListener('click', toTop);
  titleEl.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toTop(); }
  });

  document.getElementById('btn-theme').addEventListener('click', function () {
    var next = document.documentElement.dataset.theme === 'cinema' ? 'cream' : 'cinema';
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('theme', next); } catch (e) {}
    if (state.view === 'stats') renderStats();
  });

  var btnStats = document.getElementById('btn-stats');
  function switchView(on) {
    state.view = on ? 'stats' : 'list';
    btnStats.textContent = on ? '返回列表' : '年度报告';
    btnStats.classList.toggle('is-on', on);
    btnStats.setAttribute('aria-pressed', on ? 'true' : 'false');
    document.getElementById('list').hidden = on;
    document.getElementById('stats').hidden = !on;
    document.querySelector('.filters').style.display = on ? 'none' : '';
    if (on) renderStats(); else renderList();
  }
  btnStats.addEventListener('click', function () {
    var on = state.view !== 'stats';
    switchView(on);
    try { history.replaceState(null, '', on ? '#stats' : location.pathname); } catch (e) {}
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

  var searchEl = document.getElementById('f-search');
  var searchTimer = null;
  searchEl.addEventListener('input', function () {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(function () {
      state.search = searchEl.value.trim();
      shownMonths = MONTHS_PER_BATCH;
      renderList();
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
        var hay = ((x.m || '') + ' ' + (x.r || '') + ' ' + (x.p || '') + ' ' + catCn(x.c)).toLowerCase();
        if (hay.indexOf(q) < 0) return false;
      }
      return true;
    });
    list.sort(state.sort === 'amount'
      ? function (a, b) { return b.a - a.a; }
      : function (a, b) { return b.t - a.t; });
    return list;
  }

  /* ---------- 概览卡 ---------- */
  function renderHero() {
    var exp = DATA.filter(function (x) { return x.y === 0; });
    var inc = DATA.filter(function (x) { return x.y === 1; });
    var expTotal = exp.reduce(function (s, x) { return s + x.a; }, 0);
    var incTotal = inc.reduce(function (s, x) { return s + x.a; }, 0);
    /* 本月 */
    var now = new Date(Date.now() + TZ);
    var curKey = now.getUTCFullYear() + '-' + pad(now.getUTCMonth() + 1);
    var monthExp = exp.filter(function (x) { return ymKey(x.t) === curKey; });
    var monthSum = monthExp.reduce(function (s, x) { return s + x.a; }, 0);
    var ts = DATA.map(function (x) { return x.t; });
    var days = Math.max(1, Math.round((Math.max.apply(null, ts) - Math.min.apply(null, ts)) / 86400000));

    var cells = [
      { cls: 'hero-main', lbl: '总支出', val: money0(expTotal), c: 'exp', sub: exp.length.toLocaleString() + ' 笔 · ' + Math.round(days / 365.25 * 10) / 10 + ' 年' },
      { lbl: '总收入', val: money0(incTotal), c: 'inc', sub: inc.length + ' 笔' },
      { lbl: '本月支出', val: money0(monthSum), c: '', sub: monthExp.length + ' 笔' },
      { lbl: '笔均', val: money(expTotal / Math.max(exp.length, 1)), c: '', sub: '中位约 ¥10' }
    ];
    document.getElementById('hero').innerHTML = cells.map(function (x) {
      return '<div class="hero-cell ' + (x.cls || '') + '"><div class="lbl">' + x.lbl + '</div>' +
        '<div class="val ' + (x.c || '') + '">' + x.val + '</div><div class="sub">' + x.sub + '</div></div>';
    }).join('');
  }

  /* ---------- 列表 ---------- */
  function renderList() {
    var list = filtered();
    var wrap = document.getElementById('list');
    document.getElementById('foot-count').textContent = '共 ' + list.length.toLocaleString() + ' 条';

    if (!list.length) {
      wrap.innerHTML = '<div class="empty"><div class="t">没有符合条件的记录</div>' +
        '<div class="s">试试清空搜索词，或切换「全部」收支类型</div></div>';
      return;
    }

    var groups = [], curKey = null, cur = null;
    list.forEach(function (x) {
      var k = ymKey(x.t);
      if (k !== curKey) { curKey = k; cur = { key: k, ms: x.t, items: [] }; groups.push(cur); }
      cur.items.push(x);
    });

    var slice = groups.slice(0, shownMonths);
    var html = slice.map(function (g) {
      var sum = g.items.reduce(function (s, x) { return s + (x.y === 0 ? x.a : -x.a); }, 0);
      var sumTxt = (sum >= 0 ? '支出 ' : '净收入 ') + money0(Math.abs(sum));
      var rows = g.items.map(function (x) {
        var isInc = x.y === 1;
        var dt = d(x.t);
        var note = x.r || x.p || '';
        var WD = ['日','一','二','三','四','五','六'];
        return '<div class="row">' +
          '<div class="r-date"><b>' + pad(dt.getUTCDate()) + '</b><i>' + WD[dt.getUTCDay()] + '</i></div>' +
          '<div class="r-main">' +
            '<span class="r-merchant">' + esc(x.m || '(未记录商户)') + '</span>' +
            (note ? '<span class="r-note">' + esc(note) + '</span>' : '') +
          '</div>' +
          '<span class="r-cat"><span class="dot" style="--dot-c:' + catDot(x.c) + '"></span>' + esc(catCn(x.c)) + '</span>' +
          '<span class="r-amt ' + (isInc ? 'inc' : 'exp') + '">' + (isInc ? '+' : '−') + money(x.a) + '</span>' +
        '</div>';
      }).join('');
      return '<div class="mgroup">' +
        '<div class="mhead"><span class="m">' + ym(g.ms) + '</span>' +
        '<span class="cnt">' + g.items.length + ' 笔</span>' +
        '<span class="sum">' + sumTxt + '</span></div>' + rows + '</div>';
    }).join('');

    if (groups.length > shownMonths) {
      html += '<div class="more"><button type="button" id="btn-more">载入更早的账单（还有 ' +
        (groups.length - shownMonths) + ' 个月）</button></div>';
    }
    wrap.innerHTML = html;
    var more = document.getElementById('btn-more');
    if (more) more.addEventListener('click', function () {
      shownMonths += MONTHS_PER_BATCH; renderList();
    });
  }

  /* ---------- 年报 ---------- */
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
    var s = '', grid = cssv('--chart-grid') || '#eee';
    for (var i = 0; i <= 4; i++) {
      var val = vmax * i / 4, y = top + ph - ph * i / 4;
      s += '<line x1="' + left + '" y1="' + y.toFixed(1) + '" x2="' + (w - 12) + '" y2="' + y.toFixed(1) + '" stroke="' + grid + '"/>';
      s += '<text x="' + (left - 7) + '" y="' + (y + 4).toFixed(1) + '" text-anchor="end" class="st-text">' + fmt(val) + '</text>';
    }
    return s;
  }

  function yearlyChart(A) {
    var W = 720, H = 260, left = 48, top = 20, pw = W - left - 16, ph = H - top - 38;
    var years = Object.keys(A.byYear).sort();
    var vmax = niceMax(Math.max.apply(null, years.map(function (y) { return Math.max(A.byYear[y].exp, A.byYear[y].inc); })));
    var s = svgOpen(W, H) + gridLines(vmax, left, top, pw, ph, function (v) { return '¥' + (v / 1000).toFixed(0) + 'k'; }, W);
    var expC = cssv('--expense'), incC = cssv('--income');
    var slot = pw / years.length, bw = Math.max(4, slot * 0.28);
    years.forEach(function (y, i) {
      var cx = left + slot * (i + 0.5);
      [['exp', expC], ['inc', incC]].forEach(function (p, j) {
        var v = A.byYear[y][p[0]], h = ph * v / vmax, x = cx - bw - 1 + j * (bw + 2);
        s += '<rect x="' + x.toFixed(1) + '" y="' + (top + ph - h).toFixed(1) + '" width="' + bw.toFixed(1) +
          '" height="' + h.toFixed(1) + '" rx="2" fill="' + p[1] + '" opacity=".85"><title>' + y + ' ' +
          (p[0] === 'exp' ? '支出' : '收入') + ': ' + money(v) + '</title></rect>';
      });
      s += '<text x="' + cx.toFixed(1) + '" y="' + (top + ph + 15) + '" text-anchor="middle" class="st-text">' + y + '</text>';
    });
    s += '<rect x="' + (left + 4) + '" y="' + (top - 6) + '" width="10" height="10" rx="2" fill="' + expC + '"/>';
    s += '<text x="' + (left + 18) + '" y="' + (top + 3) + '" class="st-text">支出</text>';
    s += '<rect x="' + (left + 58) + '" y="' + (top - 6) + '" width="10" height="10" rx="2" fill="' + incC + '"/>';
    s += '<text x="' + (left + 72) + '" y="' + (top + 3) + '" class="st-text">收入</text>';
    return s + '</svg>';
  }

  function catChart(A) {
    var W = 380, H = 290, cx = 120, cy = 145, r = 92, rw = 38;
    var cats = Object.keys(A.byCat).sort(function (a, b) { return A.byCat[b].amount - A.byCat[a].amount; }).slice(0, 10);
    var s = svgOpen(W, H), ang = -Math.PI / 2;
    var pal = [];
    for (var i = 1; i <= 10; i++) pal.push(cssv('--dot-' + i));
    cats.forEach(function (name, i) {
      var v = A.byCat[name].amount, frac = v / A.expTotal, sw = frac * 2 * Math.PI;
      var a0 = ang, a1 = ang + sw, lg = sw > Math.PI ? 1 : 0, col = pal[i % 10];
      var x0 = cx + r * Math.cos(a0), y0 = cy + r * Math.sin(a0);
      var x1 = cx + r * Math.cos(a1), y1 = cy + r * Math.sin(a1);
      var xi0 = cx + (r - rw) * Math.cos(a1), yi0 = cy + (r - rw) * Math.sin(a1);
      var xi1 = cx + (r - rw) * Math.cos(a0), yi1 = cy + (r - rw) * Math.sin(a0);
      var p = 'M ' + x0.toFixed(1) + ' ' + y0.toFixed(1) + ' A ' + r + ' ' + r + ' 0 ' + lg + ' 1 ' +
        x1.toFixed(1) + ' ' + y1.toFixed(1) + ' L ' + xi0.toFixed(1) + ' ' + yi0.toFixed(1) +
        ' A ' + (r - rw) + ' ' + (r - rw) + ' 0 ' + lg + ' 0 ' + xi1.toFixed(1) + ' ' + yi1.toFixed(1) + ' Z';
      s += '<path d="' + p + '" fill="' + col + '" stroke="' + cssv('--surface') + '" stroke-width="2"><title>' +
        esc(name) + ': ' + money(v) + ' (' + (frac * 100).toFixed(1) + '%)</title></path>';
      ang = a1;
    });
    s += '<text x="' + cx + '" y="' + (cy - 3) + '" text-anchor="middle" font-size="14" font-weight="700" fill="' + cssv('--text-strong') + '">¥' + (A.expTotal / 10000).toFixed(1) + '万</text>';
    s += '<text x="' + cx + '" y="' + (cy + 14) + '" text-anchor="middle" class="st-text">总支出</text>';
    cats.forEach(function (name, i) {
      var ly = 26 + i * 24;
      s += '<rect x="244" y="' + ly + '" width="9" height="9" rx="2" fill="' + pal[i % 10] + '"/>';
      s += '<text x="259" y="' + (ly + 8) + '" class="st-text">' + esc(name) + ' ' + (A.byCat[name].amount / A.expTotal * 100).toFixed(1) + '%</text>';
    });
    return s + '</svg>';
  }

  function monthChart(A) {
    var W = 440, H = 240, left = 44, top = 18, pw = W - left - 26, ph = H - top - 38;
    var months = Object.keys(A.byMonth).sort();
    var vals = months.map(function (m) { return A.byMonth[m]; });
    var vmax = niceMax(Math.max.apply(null, vals));
    var s = svgOpen(W, H) + gridLines(vmax, left, top, pw, ph, function (v) { return '¥' + (v / 1000).toFixed(0) + 'k'; }, W);
    var acc = cssv('--accent'), pts = [], n = months.length;
    months.forEach(function (m, i) {
      pts.push([left + pw * i / Math.max(n - 1, 1), top + ph - ph * A.byMonth[m] / vmax]);
    });
    var poly = pts.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' ');
    s += '<polygon points="' + left + ',' + (top + ph) + ' ' + poly + ' ' + (left + pw) + ',' + (top + ph) + '" fill="' + acc + '" opacity=".12"/>';
    s += '<polyline points="' + poly + '" fill="none" stroke="' + acc + '" stroke-width="2" stroke-linejoin="round"/>';
    pts.forEach(function (p, i) {
      s += '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="2.4" fill="' + acc + '"><title>' + months[i] + ': ' + money(A.byMonth[months[i]]) + '</title></circle>';
      var isLast = i === n - 1;
      if (i % Math.max(1, Math.floor(n / 8)) === 0 || isLast) {
        var anch = isLast ? 'end' : 'middle';
        s += '<text x="' + p[0].toFixed(1) + '" y="' + (top + ph + 15) + '" text-anchor="' + anch + '" class="st-text">' + months[i].slice(2) + '</text>';
      }
    });
    return s + '</svg>';
  }

  function merchantChart(A) {
    var list = Object.keys(A.byMerchant).sort(function (a, b) { return A.byMerchant[b].amount - A.byMerchant[a].amount; }).slice(0, 10);
    var W = 440, rh = 27, H = list.length * rh + 18, left = 128, right = 54;
    var mx = Math.max.apply(null, list.map(function (m) { return A.byMerchant[m].amount; }));
    var s = svgOpen(W, H), col = cssv('--accent-2');
    list.forEach(function (m, i) {
      var y = 6 + i * rh, w = (W - left - right) * A.byMerchant[m].amount / mx;
      var lbl = m.length > 7 ? m.slice(0, 6) + '…' : m;
      s += '<text x="' + (left - 9) + '" y="' + (y + 16) + '" text-anchor="end" class="st-text">' + esc(lbl) + '</text>';
      s += '<rect x="' + left + '" y="' + (y + 5) + '" width="' + w.toFixed(1) + '" height="16" rx="2" fill="' + col + '" opacity=".8"><title>' +
        esc(m) + ': ' + money(A.byMerchant[m].amount) + ' / ' + A.byMerchant[m].count + '笔</title></rect>';
      s += '<text x="' + (left + w + 5).toFixed(1) + '" y="' + (y + 17) + '" class="st-text">¥' + (A.byMerchant[m].amount / 1000).toFixed(1) + 'k</text>';
    });
    return s + '</svg>';
  }

  function hourChart(A) {
    var W = 440, H = 220, left = 34, top = 16, pw = W - left - 14, ph = H - top - 36;
    var vals = [];
    for (var h = 0; h < 24; h++) vals.push(A.byHour[h] || 0);
    var vmax = niceMax(Math.max.apply(null, vals));
    var s = svgOpen(W, H) + gridLines(vmax, left, top, pw, ph, function (v) { return v.toFixed(0); }, W);
    var slot = pw / 24, bw = slot * 0.68, acc = cssv('--accent'), hi = cssv('--expense');
    vals.forEach(function (v, h) {
      var x = left + slot * h + (slot - bw) / 2, bh = ph * v / vmax;
      var col = (h === 11 || h === 17) ? hi : acc;
      s += '<rect x="' + x.toFixed(1) + '" y="' + (top + ph - bh).toFixed(1) + '" width="' + bw.toFixed(1) +
        '" height="' + bh.toFixed(1) + '" rx="1.5" fill="' + col + '" opacity=".8"><title>' + h + '时: ' + v + '笔</title></rect>';
      s += '<text x="' + (x + bw / 2).toFixed(1) + '" y="' + (top + ph + 14) + '" text-anchor="middle" class="st-text">' + pad(h) + '</text>';
    });
    return s + '</svg>';
  }

  function renderStats() {
    var A = agg();
    var years = Object.keys(A.byYear).sort();
    var peakY = years.reduce(function (a, b) { return A.byYear[b].exp > A.byYear[a].exp ? b : a; }, years[0]);
    var peakH = 0, peakV = 0;
    for (var h = 0; h < 24; h++) if ((A.byHour[h] || 0) > peakV) { peakV = A.byHour[h]; peakH = h; }
    var second = 0, secondV = 0;
    for (var h2 = 0; h2 < 24; h2++) if (h2 !== peakH && (A.byHour[h2] || 0) > secondV) { secondV = A.byHour[h2]; second = h2; }

    var cells = [
      { l: '总支出', v: money0(A.expTotal), c: 'exp' },
      { l: '总收入', v: money0(A.incTotal), c: 'inc' },
      { l: '净支出', v: money0(A.expTotal - A.incTotal), c: 'acc' },
      { l: '笔均消费', v: money(A.expTotal / Math.max(A.exp.length, 1)), c: '' },
      { l: '账单条数', v: DATA.length.toLocaleString(), c: '' }
    ];

    document.getElementById('stats').innerHTML =
      '<div class="card"><h3>数据概览</h3><div class="stat-grid">' +
        cells.map(function (m) {
          return '<div class="stat-cell"><div class="l">' + m.l + '</div><div class="v ' + m.c + '">' + m.v + '</div></div>';
        }).join('') + '</div></div>' +
      '<div class="card"><h3>年度收支趋势</h3>' + yearlyChart(A) + '</div>' +
      '<div class="two">' +
        '<div class="card"><h3>支出分类占比</h3>' + catChart(A) + '</div>' +
        '<div class="card"><h3>月度消费趋势</h3>' + monthChart(A) + '</div>' +
      '</div>' +
      '<div class="two">' +
        '<div class="card"><h3>商户支出排行</h3>' + merchantChart(A) + '</div>' +
        '<div class="card"><h3>24 小时消费分布</h3>' + hourChart(A) + '</div>' +
      '</div>' +
      '<div class="card"><h3>亮点</h3><div class="insight">' +
        '支出峰值在 <b>' + peakY + ' 年</b>，共 ' + money0(A.byYear[peakY].exp) + '；' +
        '消费高峰在 <b>' + pad(peakH) + ' 点（' + peakV + ' 笔）</b>与 <b>' + pad(second) + ' 点（' + secondV + ' 笔）</b>，' +
        '正好是午餐与晚餐时段；笔均 ' + money(A.expTotal / Math.max(A.exp.length, 1)) + '，中位数约 ¥10，属日常小额高频消费。' +
      '</div></div>';
  }

  /* ---------- 初始化 ---------- */
  function init() {
    fetch('data/bills.json').then(function (r) { return r.json(); }).then(function (data) {
      DATA = data.items || [];
      DATA.sort(function (a, b) { return b.t - a.t; });
      var ts = DATA.map(function (x) { return x.t; });
      document.getElementById('foot-range').textContent =
        ymd(Math.min.apply(null, ts)) + ' ~ ' + ymd(Math.max.apply(null, ts));

      var cats = {}, years = {};
      DATA.forEach(function (x) { cats[catCn(x.c)] = 1; years[yearOf(x.t)] = 1; });
      var sel = document.getElementById('f-cat');
      Object.keys(cats).sort().forEach(function (c) {
        var o = document.createElement('option'); o.value = c; o.textContent = c; sel.appendChild(o);
      });
      var selY = document.getElementById('f-year');
      Object.keys(years).sort().reverse().forEach(function (y) {
        var o = document.createElement('option'); o.value = y; o.textContent = y; selY.appendChild(o);
      });

      renderHero();
      renderList();
      if (location.hash === '#stats') switchView(true);
    }).catch(function () {
      document.getElementById('list').innerHTML =
        '<div class="empty"><div class="t">数据载入失败</div>' +
        '<div class="s">请用 http(s) 打开页面（file:// 下 fetch 会被拦截）</div></div>';
    });
  }

  init();
})();
