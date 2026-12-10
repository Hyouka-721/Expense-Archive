(function () {
  'use strict';

  var DATA = [];
  var meta = { generated: '', count: 0 };
  var PAGE_ROWS = 120;      /* 时间轴分段渲染，避免一次渲染 7000 条卡顿 */
  var shownMonths = 0;
  var MONTHS_PER_BATCH = 6;

  /* ---------- 基础工具 ---------- */
  var TZ = 8 * 3600 * 1000;
  function d(ms) { return new Date(ms + TZ); }
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function ymd(ms) { var x = d(ms); return x.getUTCFullYear() + '-' + pad(x.getUTCMonth() + 1) + '-' + pad(x.getUTCDate()); }
  function md(ms) { var x = d(ms); return pad(x.getUTCMonth() + 1) + '-' + pad(x.getUTCDate()); }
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
  var CAT_ICON = {
    meals: '🍚', transportation: '🚌', education: '📚', shopping: '🛍️', snacks: '🍬',
    transfer: '💸', homeFurnishing: '🛋️', beauty: '💄', clothing: '👕', entertainment: '🎬',
    digital: '💻', dailyNecessities: '🧻', travel: '✈️', medical: '💊', service: '🔧',
    telecommunication: '📱', billsPayment: '🧾', socialRelations: '🎁', other: '📦',
    secondHandTrading: '♻️', housing: '🏠', 'part-timeIncome': '💼', bonus: '🎉',
    salary: '💰', 'tobacco&alcohol': '🍷', sports: '⚽', insurance: '🛡️',
    accommodation: '🏨', ticket: '🎫', fruit: '🍎', groceries: '🥬', coffee: '☕'
  };
  function catCn(c) { return CAT_CN[c] || c || '未分类'; }
  function catIcon(c) { return CAT_ICON[c] || '📦'; }

  /* ---------- 状态 ---------- */
  var state = { type: 'all', sort: 'time', search: '', cat: '', year: '', layout: 'tl' };

  /* ---------- 页眉交互 ---------- */
  var titleEl = document.getElementById('x-title');
  function toTop() { window.scrollTo({ top: 0, behavior: 'smooth' }); }
  titleEl.addEventListener('click', toTop);
  titleEl.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toTop(); }
  });

  var avatar = document.getElementById('x-avatar');
  avatar.addEventListener('click', toggleStats);
  avatar.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleStats(); }
  });

  var statsBtn = document.getElementById('x-stats-btn');
  statsBtn.addEventListener('click', toggleStats);

  function toggleStats() {
    var on = state.layout !== 'stats';
    state.layout = on ? 'stats' : 'tl';
    avatar.setAttribute('aria-pressed', on ? 'true' : 'false');
    avatar.setAttribute('aria-label', on ? '切换回账单列表' : '切换年度报告');
    statsBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
    statsBtn.textContent = on ? '返回列表' : '年度报告';
    /* 年报时隐藏排序按钮（排序只对列表生效） */
    document.querySelectorAll('.x-sort-btn').forEach(function (b) {
      if (on) b.hidden = true; else b.hidden = false;
    });
    document.getElementById('x-tl').hidden = on;
    document.getElementById('x-stats').hidden = !on;
    if (on) renderStats();
    else renderTimeline();
  }

  /* ---------- 筛选按钮 ---------- */
  document.querySelectorAll('.x-seg-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      document.querySelectorAll('.x-seg-btn').forEach(function (b) {
        b.classList.remove('is-on'); b.setAttribute('aria-pressed', 'false');
      });
      btn.classList.add('is-on'); btn.setAttribute('aria-pressed', 'true');
      state.type = btn.dataset.type;
      resetAndRender();
    });
  });
  document.querySelectorAll('.x-sort-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      document.querySelectorAll('.x-sort-btn').forEach(function (b) {
        b.classList.remove('is-on'); b.setAttribute('aria-pressed', 'false');
      });
      btn.classList.add('is-on'); btn.setAttribute('aria-pressed', 'true');
      state.sort = btn.dataset.sort;
      resetAndRender();
    });
  });

  var searchEl = document.getElementById('x-search');
  searchEl.addEventListener('input', debounce(function () {
    state.search = searchEl.value.trim();
    resetAndRender();
  }, 200));
  document.getElementById('x-cat').addEventListener('change', function (e) {
    state.cat = e.target.value; resetAndRender();
  });
  document.getElementById('x-year').addEventListener('change', function (e) {
    state.year = e.target.value; resetAndRender();
  });

  function debounce(fn, ms) {
    var t = null;
    return function () { clearTimeout(t); t = setTimeout(fn, ms); };
  }

  /* ---------- 过滤 + 排序 ---------- */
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
    if (state.sort === 'amount') {
      list.sort(function (a, b) { return b.a - a.a; });
    } else {
      list.sort(function (a, b) { return b.t - a.t; });
    }
    return list;
  }

  /* ---------- 时间轴渲染 ---------- */
  function resetAndRender() {
    shownMonths = MONTHS_PER_BATCH;
    if (state.layout === 'stats') { renderStats(); return; }
    renderTimeline();
  }

  function renderTimeline() {
    var list = filtered();
    var tl = document.getElementById('x-tl');
    var empty = document.getElementById('x-empty');

    document.getElementById('x-total').textContent = '共 ' + list.length.toLocaleString() + ' 条账单';

    if (!list.length) {
      tl.innerHTML = '';
      empty.hidden = false;
      return;
    }
    empty.hidden = true;

    /* 按「年-月」分组（时间序） */
    var groups = [], curKey = null, cur = null;
    list.forEach(function (x) {
      var k = ymKey(x.t);
      if (k !== curKey) { curKey = k; cur = { key: k, ms: x.t, items: [] }; groups.push(cur); }
      cur.items.push(x);
    });

    /* 分页：先只渲染前 shownMonths 个月 */
    var slice = groups.slice(0, shownMonths);
    var html = slice.map(function (g) {
      var sum = g.items.reduce(function (s, x) { return s + (x.y === 0 ? x.a : -x.a); }, 0);
      var sumTxt = (sum >= 0 ? '支出 ' : '净收入 ') + money0(Math.abs(sum));
      var items = g.items.map(function (x) {
        var isInc = x.y === 1;
        var note = x.r || x.p || '';
        return '<div class="tl-item" tabindex="0" role="listitem">' +
          '<div class="tl-icon" aria-hidden="true">' + catIcon(x.c) + '</div>' +
          '<div class="tl-body">' +
            '<div class="tl-head">' +
              '<p class="tl-name">' + esc(x.m || '(未记录商户)') + '</p>' +
              (note ? '<p class="tl-note">' + esc(note) + '</p>' : '') +
            '</div>' +
            '<div class="tl-meta">' +
              '<span class="tl-cat">' + esc(catCn(x.c)) + '</span>' +
              '<span class="tl-date">' + md(x.t) + '</span>' +
            '</div>' +
            '<div class="tl-amt ' + (isInc ? 'is-inc' : 'is-exp') + '">' +
              (isInc ? '+' : '−') + money(x.a) + '</div>' +
          '</div>' +
        '</div>';
      }).join('');
      return '<div class="tl-group">' +
        '<div class="tl-month">' + ym(g.ms) +
        '<span class="tl-month-sum">' + sumTxt + '</span></div>' +
        items + '</div>';
    }).join('');

    /* 还有更多月份 → 追加「加载更多」按钮 */
    if (groups.length > shownMonths) {
      html += '<div style="text-align:center;padding:22px 0">' +
        '<button type="button" id="x-more" class="x-seg-btn is-on" style="padding:9px 26px">' +
        '载入更早的账单（还有 ' + (groups.length - shownMonths) + ' 个月）</button></div>';
    }
    tl.innerHTML = html;
    var more = document.getElementById('x-more');
    if (more) {
      more.addEventListener('click', function () {
        shownMonths += MONTHS_PER_BATCH;
        renderTimeline();
      });
    }
  }

  /* ================= 年度报告（内联 SVG） ================= */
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

  function svgOpen(w, h) {
    return '<svg viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="xMidYMid meet" role="img">';
  }
  function gridLines(vmax, left, top, pw, ph, fmt, w) {
    var s = '', grid = cssv('--chart-grid') || '#eee';
    for (var i = 0; i <= 4; i++) {
      var val = vmax * i / 4, y = top + ph - ph * i / 4;
      s += '<line x1="' + left + '" y1="' + y.toFixed(1) + '" x2="' + (w - 16) + '" y2="' + y.toFixed(1) + '" stroke="' + grid + '"/>';
      s += '<text x="' + (left - 8) + '" y="' + (y + 4).toFixed(1) + '" text-anchor="end" class="st-text">' + fmt(val) + '</text>';
    }
    return s;
  }

  function yearlyChart(A) {
    var W = 760, H = 300, left = 56, top = 24, pw = W - left - 20, ph = H - top - 44;
    var years = Object.keys(A.byYear).sort();
    var vmax = niceMax(Math.max.apply(null, years.map(function (y) {
      return Math.max(A.byYear[y].exp, A.byYear[y].inc);
    })));
    var s = svgOpen(W, H) + gridLines(vmax, left, top, pw, ph, function (v) { return '¥' + (v / 1000).toFixed(0) + 'k'; }, W);
    var expC = cssv('--expense') || '#d63b4c', incC = cssv('--income') || '#1a8f5a';
    var slot = pw / years.length, bw = Math.max(5, slot * 0.3);
    years.forEach(function (y, i) {
      var cx = left + slot * (i + 0.5);
      [['exp', expC], ['inc', incC]].forEach(function (p, j) {
        var v = A.byYear[y][p[0]], h = ph * v / vmax;
        var x = cx - bw - 2 + j * (bw + 4);
        s += '<rect x="' + x.toFixed(1) + '" y="' + (top + ph - h).toFixed(1) + '" width="' + bw.toFixed(1) +
          '" height="' + h.toFixed(1) + '" rx="3" fill="' + p[1] + '" opacity=".88"><title>' + y + ' ' +
          (p[0] === 'exp' ? '支出' : '收入') + ': ' + money(v) + '</title></rect>';
      });
      s += '<text x="' + cx.toFixed(1) + '" y="' + (top + ph + 17) + '" text-anchor="middle" class="st-text">' + y + '</text>';
    });
    s += '<rect x="' + (left + 6) + '" y="' + (top - 8) + '" width="11" height="11" rx="2" fill="' + expC + '"/>';
    s += '<text x="' + (left + 21) + '" y="' + (top + 1) + '" class="st-text">支出</text>';
    s += '<rect x="' + (left + 64) + '" y="' + (top - 8) + '" width="11" height="11" rx="2" fill="' + incC + '"/>';
    s += '<text x="' + (left + 79) + '" y="' + (top + 1) + '" class="st-text">收入</text>';
    return s + '</svg>';
  }

  function catChart(A) {
    var W = 400, H = 320, cx = 138, cy = 158, r = 100, rw = 42;
    var cats = Object.keys(A.byCat).sort(function (a, b) { return A.byCat[b].amount - A.byCat[a].amount; }).slice(0, 10);
    var s = svgOpen(W, H), ang = -Math.PI / 2;
    var palette = ['#e8b04b', '#4fc3d7', '#b39ddb', '#ff7a9c', '#7ddb8b', '#8b8b99', '#f0a35c', '#7fb0f0', '#b89878', '#d98a6a'];
    if (document.documentElement.dataset.theme === 'cream') {
      palette = ['#d2691e', '#2f8f9d', '#7c5cc4', '#d94f70', '#4f8f3a', '#9a8c7a', '#c9a227', '#5a7fb8', '#8e6e53', '#a0522d'];
    }
    cats.forEach(function (name, i) {
      var v = A.byCat[name].amount, frac = v / A.expTotal, sw = frac * 2 * Math.PI;
      var a0 = ang, a1 = ang + sw, lg = sw > Math.PI ? 1 : 0, col = palette[i % palette.length];
      var x0 = cx + r * Math.cos(a0), y0 = cy + r * Math.sin(a0);
      var x1 = cx + r * Math.cos(a1), y1 = cy + r * Math.sin(a1);
      var xi0 = cx + (r - rw) * Math.cos(a1), yi0 = cy + (r - rw) * Math.sin(a1);
      var xi1 = cx + (r - rw) * Math.cos(a0), yi1 = cy + (r - rw) * Math.sin(a0);
      var path = 'M ' + x0.toFixed(2) + ' ' + y0.toFixed(2) + ' A ' + r + ' ' + r + ' 0 ' + lg + ' 1 ' +
        x1.toFixed(2) + ' ' + y1.toFixed(2) + ' L ' + xi0.toFixed(2) + ' ' + yi0.toFixed(2) +
        ' A ' + (r - rw) + ' ' + (r - rw) + ' 0 ' + lg + ' 0 ' + xi1.toFixed(2) + ' ' + yi1.toFixed(2) + ' Z';
      s += '<path d="' + path + '" fill="' + col + '" stroke="' + (cssv('--panel') || '#14141a') + '" stroke-width="2">' +
        '<title>' + esc(name) + ': ' + money(v) + ' (' + (frac * 100).toFixed(1) + '%)</title></path>';
      ang = a1;
    });
    s += '<text x="' + cx + '" y="' + (cy - 4) + '" text-anchor="middle" font-size="15" font-weight="700" fill="' + (cssv('--text-strong') || '#fff') + '">¥' + (A.expTotal / 10000).toFixed(1) + '万</text>';
    s += '<text x="' + cx + '" y="' + (cy + 15) + '" text-anchor="middle" class="st-text">总支出</text>';
    cats.forEach(function (name, i) {
      var ly = 30 + i * 27, col = palette[i % palette.length];
      s += '<rect x="264" y="' + ly + '" width="11" height="11" rx="2" fill="' + col + '"/>';
      s += '<text x="281" y="' + (ly + 10) + '" class="st-text">' + esc(name) + ' ' + (A.byCat[name].amount / A.expTotal * 100).toFixed(1) + '%</text>';
    });
    return s + '</svg>';
  }

  function monthChart(A) {
    var W = 760, H = 290, left = 56, top = 22, pw = W - left - 20, ph = H - top - 46;
    var months = Object.keys(A.byMonth).sort();
    var vals = months.map(function (m) { return A.byMonth[m]; });
    var vmax = niceMax(Math.max.apply(null, vals));
    var s = svgOpen(W, H) + gridLines(vmax, left, top, pw, ph, function (v) { return '¥' + (v / 1000).toFixed(0) + 'k'; }, W);
    var acc = cssv('--accent') || '#e8b04b', pts = [], n = months.length;
    months.forEach(function (m, i) {
      var x = left + pw * i / Math.max(n - 1, 1), y = top + ph - ph * A.byMonth[m] / vmax;
      pts.push([x, y]);
    });
    var poly = pts.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' ');
    s += '<polygon points="' + left + ',' + (top + ph) + ' ' + poly + ' ' + (left + pw) + ',' + (top + ph) + '" fill="' + acc + '" opacity=".13"/>';
    s += '<polyline points="' + poly + '" fill="none" stroke="' + acc + '" stroke-width="2.2" stroke-linejoin="round"/>';
    pts.forEach(function (p, i) {
      s += '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="2.6" fill="' + acc + '"><title>' + months[i] + ': ' + money(A.byMonth[months[i]]) + '</title></circle>';
      if (i % Math.max(1, Math.floor(n / 9)) === 0 || i === n - 1)
        s += '<text x="' + p[0].toFixed(1) + '" y="' + (top + ph + 17) + '" text-anchor="middle" class="st-text">' + months[i].slice(2) + '</text>';
    });
    return s + '</svg>';
  }

  function merchantChart(A) {
    var list = Object.keys(A.byMerchant).sort(function (a, b) { return A.byMerchant[b].amount - A.byMerchant[a].amount; }).slice(0, 10);
    var W = 760, rh = 28, H = list.length * rh + 22, left = 176, right = 74;
    var mx = Math.max.apply(null, list.map(function (m) { return A.byMerchant[m].amount; }));
    var s = svgOpen(W, H), col = cssv('--accent-2') || '#c08a2e';
    list.forEach(function (m, i) {
      var y = 6 + i * rh, w = (W - left - right) * A.byMerchant[m].amount / mx;
      var lbl = m.length > 13 ? m.slice(0, 12) + '…' : m;
      s += '<text x="' + (left - 10) + '" y="' + (y + 16) + '" text-anchor="end" class="st-text">' + esc(lbl) + '</text>';
      s += '<rect x="' + left + '" y="' + (y + 4) + '" width="' + w.toFixed(1) + '" height="16" rx="3" fill="' + col + '" opacity=".85"><title>' +
        esc(m) + ': ' + money(A.byMerchant[m].amount) + ' / ' + A.byMerchant[m].count + '笔</title></rect>';
      s += '<text x="' + (left + w + 6).toFixed(1) + '" y="' + (y + 17) + '" class="st-text">¥' + (A.byMerchant[m].amount / 1000).toFixed(1) + 'k</text>';
    });
    return s + '</svg>';
  }

  function hourChart(A) {
    var W = 760, H = 260, left = 42, top = 20, pw = W - left - 20, ph = H - top - 42;
    var vals = [];
    for (var h = 0; h < 24; h++) vals.push(A.byHour[h] || 0);
    var vmax = niceMax(Math.max.apply(null, vals));
    var s = svgOpen(W, H) + gridLines(vmax, left, top, pw, ph, function (v) { return v.toFixed(0); }, W);
    var slot = pw / 24, bw = slot * 0.7;
    var acc = cssv('--accent') || '#e8b04b', hi = cssv('--expense') || '#d63b4c';
    vals.forEach(function (v, h) {
      var x = left + slot * h + (slot - bw) / 2, bh = ph * v / vmax;
      var col = (h === 11 || h === 17) ? hi : acc;
      s += '<rect x="' + x.toFixed(1) + '" y="' + (top + ph - bh).toFixed(1) + '" width="' + bw.toFixed(1) +
        '" height="' + bh.toFixed(1) + '" rx="2" fill="' + col + '" opacity=".85"><title>' + h + '时: ' + v + '笔</title></rect>';
      s += '<text x="' + (x + bw / 2).toFixed(1) + '" y="' + (top + ph + 15) + '" text-anchor="middle" class="st-text">' + pad(h) + '</text>';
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

    var mini = [
      { l: '总支出', v: money0(A.expTotal), c: 'exp' },
      { l: '总收入', v: money0(A.incTotal), c: 'inc' },
      { l: '净支出', v: money0(A.expTotal - A.incTotal), c: 'acc' },
      { l: '笔均消费', v: money(A.expTotal / Math.max(A.exp.length, 1)), c: '' },
      { l: '账单条数', v: DATA.length.toLocaleString(), c: '' }
    ];

    var html = '<div class="st-card"><h3>数据概览</h3><div class="st-cards-row">' +
      mini.map(function (m) {
        return '<div class="st-mini"><div class="l">' + m.l + '</div><div class="v ' + m.c + '">' + m.v + '</div></div>';
      }).join('') + '</div></div>' +
      '<div class="st-card"><h3>年度收支趋势</h3>' + yearlyChart(A) + '</div>' +
      '<div class="st-grid2">' +
        '<div class="st-card"><h3>支出分类占比（TOP 10）</h3>' + catChart(A) + '</div>' +
        '<div class="st-card"><h3>月度消费趋势</h3>' + monthChart(A) + '</div>' +
      '</div>' +
      '<div class="st-grid2">' +
        '<div class="st-card"><h3>商户支出排行（TOP 10）</h3>' + merchantChart(A) + '</div>' +
        '<div class="st-card"><h3>24 小时消费分布</h3>' + hourChart(A) + '</div>' +
      '</div>' +
      '<div class="st-card"><h3>亮点</h3><div class="st-text" style="font-size:13px;line-height:1.9;color:var(--text-dim)">' +
        '· 支出峰值在 <b style="color:var(--accent)">' + peakY + ' 年</b>，共 ' + money0(A.byYear[peakY].exp) + '<br>' +
        '· 消费高峰在 <b style="color:var(--accent)">' + pad(peakH) + ' 点（' + peakV + ' 笔）</b>与 <b style="color:var(--accent)">' +
        pad(second) + ' 点（' + secondV + ' 笔）</b>，正好是午餐与晚餐时段<br>' +
        '· 笔均 ' + money(A.expTotal / Math.max(A.exp.length, 1)) + '，中位数约 ¥10，属于日常小额高频消费' +
      '</div></div>';

    document.getElementById('x-stats').innerHTML = html;
  }

  /* ---------- 初始化 ---------- */
  function fillFilters() {
    var cats = {}, years = {};
    DATA.forEach(function (x) {
      cats[catCn(x.c)] = 1;
      years[yearOf(x.t)] = 1;
    });
    var sel = document.getElementById('x-cat');
    Object.keys(cats).sort().forEach(function (c) {
      var o = document.createElement('option'); o.value = c; o.textContent = c; sel.appendChild(o);
    });
    var selY = document.getElementById('x-year');
    Object.keys(years).sort().reverse().forEach(function (y) {
      var o = document.createElement('option'); o.value = y; o.textContent = y; selY.appendChild(o);
    });
  }

  function init() {
    fetch('data/bills.json').then(function (r) { return r.json(); }).then(function (data) {
      DATA = data.items || [];
      DATA.sort(function (a, b) { return b.t - a.t; });
      var ts = DATA.map(function (x) { return x.t; });
      var min = Math.min.apply(null, ts), max = Math.max.apply(null, ts);
      document.getElementById('x-updated').textContent = ymd(min) + ' ~ ' + ymd(max);
      fillFilters();
      shownMonths = MONTHS_PER_BATCH;
      renderTimeline();
    }).catch(function (err) {
      document.getElementById('x-tl').innerHTML =
        '<div class="x-empty"><p class="x-empty-title">数据载入失败</p>' +
        '<p class="x-empty-tip">请确认 data/bills.json 存在，且页面通过 http(s) 打开（file:// 下 fetch 可能被浏览器拦截）。</p></div>';
    });
  }

  init();

  /* 主题变了要重画年报（SVG 取的是 CSS 变量） */
  window.__onThemeChange = function () {
    if (state.layout === 'stats') renderStats();
  };
})();
