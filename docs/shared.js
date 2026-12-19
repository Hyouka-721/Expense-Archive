/* ============================================================
   Shared utils — 三页共用：主题、数据、分类图标、日期、聚合
   ============================================================ */
(function (global) {
  'use strict';

  var TZ = 8 * 3600 * 1000;

  /* ---------- 日期 ---------- */
  function d(ms) { return new Date(ms + TZ); }
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function ymd(ms) { var x = d(ms); return x.getUTCFullYear() + '-' + pad(x.getUTCMonth() + 1) + '-' + pad(x.getUTCDate()); }
  function ymKey(ms) { var x = d(ms); return x.getUTCFullYear() + '-' + pad(x.getUTCMonth() + 1); }
  function dayKey(ms) { return ymd(ms); }
  function ymLabel(ms) { var x = d(ms); return x.getUTCFullYear() + ' 年 ' + (x.getUTCMonth() + 1) + ' 月'; }
  function monthShort(ms) { var x = d(ms); return (x.getUTCMonth() + 1) + '月'; }
  function dayLabel(ms) { var x = d(ms); return (x.getUTCMonth() + 1) + '月' + x.getUTCDate() + '日'; }
  function timeOf(ms) { var x = d(ms); return pad(x.getUTCHours()) + ':' + pad(x.getUTCMinutes()); }
  function yearOf(ms) { return d(ms).getUTCFullYear(); }
  var WD = ['日', '一', '二', '三', '四', '五', '六'];
  function weekday(ms) { return WD[d(ms).getUTCDay()]; }

  /* ---------- 数字 ---------- */
  function i18n(n) { return Number(n).toLocaleString('zh-CN'); }
  function i18n2(v) { return Number(v).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function money(v) { return '¥ ' + Number(v).toFixed(2); }
  function money0(v) { return '¥ ' + Math.round(Number(v)); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function niceMax(v) {
    if (v <= 0) return 1;
    var mag = Math.pow(10, Math.floor(Math.log(v) / Math.LN10));
    var ms = [1, 1.5, 2, 2.5, 3, 4, 5, 7.5, 10];
    for (var i = 0; i < ms.length; i++) if (v <= ms[i] * mag) return ms[i] * mag;
    return 10 * mag;
  }

  /* ---------- 分类 ---------- */
  var CAT_CN = {
    meals: '餐饮', transportation: '交通', education: '教育', shopping: '购物', snacks: '零食',
    transfer: '转账', homeFurnishing: '家居', beauty: '美妆', makeup: '美妆', charity: '公益', clothing: '服饰', entertainment: '娱乐',
    digital: '数码', dailyNecessities: '日用品', travel: '旅行', medical: '医疗', service: '服务',
    telecommunication: '通讯', billsPayment: '缴费', socialRelations: '人情', other: '其他',
    secondHandTrading: '二手', housing: '住房', 'part-timeIncome': '兼职收入', bonus: '奖金',
    salary: '工资', 'tobacco&alcohol': '烟酒', sports: '运动', insurance: '保险',
    accommodation: '住宿', ticket: '票务', fruit: '水果', groceries: '买菜', coffee: '咖啡'
  };
  function catCn(c) { return CAT_CN[c] || c || '未分类'; }

  /* 分类色板：三页共用，保证同一分类在首页/明细/分析颜色一致。
     色相彼此拉开，顺序「相邻即异色」；浅色/深色各一套。 */
  function pal() {
    return document.documentElement.dataset.theme === 'cinema'
      ? ['#8b7cff', '#ff8a5c', '#3ec9b5', '#f26fb5', '#6aa6ff', '#f0b429',
         '#b18bfa', '#4ade80', '#fb7185', '#38bdf8', '#c9a06a', '#94a3b8']
      : ['#4f3ff0', '#ff6a3d', '#0f9b8e', '#e0409a', '#3d7ee8', '#c98a12',
         '#8a4fe0', '#2f9e4f', '#d94f6e', '#0e8fa8', '#8a6a3f', '#7d879c'];
  }

  /* 线性图标（Lucide 风格，内联 SVG，零依赖） */
  var ICONS = {
    meals: '<path d="M4 3v7a3 3 0 0 0 6 0V3M7 3v18M17 3c-2 0-3 2-3 5v3h6V8c0-3-1-5-3-5zM17 11v10"/>',
    transportation: '<rect x="5" y="3" width="14" height="15" rx="3"/><path d="M5 11h14M8 18v3M16 18v3"/><circle cx="8.5" cy="14.5" r=".8" fill="currentColor"/><circle cx="15.5" cy="14.5" r=".8" fill="currentColor"/>',
    education: '<path d="M3 7l9-4 9 4-9 4-9-4z"/><path d="M7 9v5c0 1.5 2.2 3 5 3s5-1.5 5-3V9M21 7v6"/>',
    shopping: '<path d="M4 5h2l2 11h10l2-8H7"/><circle cx="9" cy="19" r="1.4"/><circle cx="17" cy="19" r="1.4"/>',
    snacks: '<path d="M7 3h10l-1 18H8L7 3z"/><path d="M8 9h8M8 14h8"/>',
    homeFurnishing: '<path d="M4 11V7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v4"/><path d="M3 11h18v7H3zM6 18v3M18 18v3M7 11V8h10v3"/>',
    clothing: '<path d="M8 3L4 6l2 4 2-1v12h8V9l2 1 2-4-4-3-2 2h-4L8 3z"/>',
    digital: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M2 20h20M8 16v4M16 16v4"/>',
    dailyNecessities: '<path d="M6 3h12v18H6z"/><path d="M9 7h6M9 11h6M9 15h4"/>',
    entertainment: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M8 5l4 4 4-4M12 9v6M9 12h6"/>',
    transfer: '<path d="M4 8h14l-3-3M20 16H6l3 3"/>',
    beauty: '<rect x="8" y="3" width="8" height="18" rx="2"/><path d="M8 9h8M11 3V1h2v2"/>',
    makeup: '<rect x="8" y="3" width="8" height="18" rx="2"/><path d="M8 9h8M11 3V1h2v2"/>',
    charity: '<path d="M12 20s-7-4.5-9-9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c-2 4.5-9 9-9 9z"/>',
    travel: '<path d="M3 14l9-3 9 3-9 3-9-3z"/><path d="M12 11V4l6 2-6 2"/>',
    medical: '<rect x="3" y="6" width="18" height="14" rx="3"/><path d="M12 10v6M9 13h6M9 3h6"/>',
    service: '<path d="M14 6a4 4 0 1 0-5 5l-5 7 2 2 7-5a4 4 0 0 0 1-9z"/>',
    telecommunication: '<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>',
    billsPayment: '<path d="M6 2h12v20l-3-2-3 2-3-2-3 2V2z"/><path d="M9 7h6M9 11h6M9 15h3"/>',
    socialRelations: '<rect x="3" y="8" width="18" height="13" rx="2"/><path d="M3 12h18M12 8v13M8 4l4-2 4 2"/>',
    other: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
    secondHandTrading: '<path d="M4 7h16M8 7V4h8v3M6 7l1 14h10l1-14"/>',
    housing: '<path d="M3 11l9-7 9 7v9H3v-9z"/><path d="M9 20v-6h6v6"/>',
    'part-timeIncome': '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18"/>',
    bonus: '<path d="M12 3l2.5 5.5L20 9l-4 4 1 6-5-3-5 3 1-6-4-4 5.5-.5L12 3z"/>',
    salary: '<rect x="2" y="6" width="20" height="13" rx="2"/><circle cx="12" cy="12.5" r="2.5"/><path d="M6 6V4h12v2"/>',
    'tobacco&alcohol': '<path d="M9 3h6v4H9zM8 7h8l-1 14H9L8 7z"/>',
    sports: '<circle cx="12" cy="12" r="9"/><path d="M12 3v18M3 12h18M6 6l12 12M18 6L6 18"/>',
    insurance: '<path d="M12 2l9 4v6c0 5-4 9-9 10-5-1-9-5-9-10V6l9-4z"/><path d="M9 12l2 2 4-4"/>',
    accommodation: '<path d="M3 20V7a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v13M16 11h3a2 2 0 0 1 2 2v7M3 20h18"/><path d="M7 9h2M11 9h2M7 13h2M11 13h2"/>',
    ticket: '<path d="M3 8a2 2 0 0 0 0 4v4h18v-4a2 2 0 0 0 0-4V4H3v4z"/><path d="M12 4v4M12 12v4"/>',
    fruit: '<path d="M12 8c-3-4-9-2-9 4 0 5 4 9 9 9s9-4 9-9c0-6-6-8-9-4z"/><path d="M12 8V4M12 4c2-2 4-2 5-1"/>',
    groceries: '<path d="M4 8h16l-2 13H6L4 8z"/><path d="M9 8V5a3 3 0 0 1 6 0v3"/>',
    coffee: '<path d="M4 8h13v8a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V8z"/><path d="M17 10h2a2 2 0 0 1 0 4h-2M7 3v3M11 3v3"/>'
  };
  function catIcon(c) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" ' +
      'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[c] || ICONS.other) + '</svg>';
  }

  /* ---------- 数据加载 ----------
     线上实测：bills.json 678 KB（gzip 95 KB），在这个网络（TTFB 1.4–5.2s、
     实测速度仅 3–9 KB/s）下要 10–30 秒，是全站最大的卡点。

     三招：
     1) 精简数据文件 bills.min.json —— 字典化 + 数组化，gzip 后 95 KB → 73 KB
     2) Cache Storage 持久化 —— stale-while-revalidate：先用本地缓存秒开，
        同时后台静默拉新版本；只有首次访问才需要等网络
     3) 三页 <head> 里用内联脚本提前发起 fetch，让下载与页面其余部分并行 */
  var DATA_URL = 'data/bills.min.json?v=1';
  var DATA_FALLBACK = 'data/bills.json';
  var CACHE_NAME = 'xb-bills-v1';

  /* 精简格式 → 站点内部用的对象数组 */
  function expandMin(min) {
    var t0 = min.t0, ms = {};
    (min.ms || []).forEach(function (e) { ms[e[0]] = e[1]; });
    var cats = min.cats, mer = min.merchants, notes = min.notes, prods = min.products;
    return (min.items || []).map(function (r, i) {
      return {
        t: r[0] * 1000 + t0 + (ms[i] || 0),
        a: r[1] / 100,
        c: cats[r[2]], m: mer[r[3]], r: notes[r[4]],
        y: r[5], p: prods[r[6]]
      };
    });
  }

  function sortItems(items) {
    items.sort(function (a, b) { return b.t - a.t; });
    return items;
  }

  function putCache(min) {
    try {
      if (typeof caches === 'undefined') return;
      caches.open(CACHE_NAME).then(function (c) {
        return c.put(DATA_URL, new Response(JSON.stringify(min), { headers: { 'Content-Type': 'application/json' } }));
      })['catch'](function () {});
    } catch (e) {}
  }

  /* 加载指示：数据到达前在视口顶部显示一条细进度条。
     不用整块骨架屏——页面里的「—」占位已经承担了骨架职责，
     插整块占位反而会把它顶到 hero 上面、挤乱布局。 */
  function bootSkeleton() {
    var b = document.createElement('div');
    b.className = 'boot';
    b.setAttribute('role', 'status');
    b.setAttribute('aria-label', '账单数据加载中');
    b.innerHTML = '<i></i>';
    document.body.appendChild(b);
    return b;
  }

  var memItems = null;   /* 同页栏目切换时复用已解析数据，省掉二次请求与解析 */

  function load(cb) {
    if (memItems) { cb(memItems); return; }
    var done = false;
    var boot = bootSkeleton();
    function finish(items) {
      if (done) return;
      done = true;
      if (items) memItems = items;
      if (boot && boot.parentNode) boot.parentNode.removeChild(boot);
      cb(items);
    }
    function fromNetwork() {
      var p = (typeof window !== 'undefined' && window.__XB_DATA_PROMISE) || null;
      if (!p) p = fetch(DATA_URL);
      p.then(function (r) {
        /* <head> 预取脚本 resolve 出的是已解析的 JSON 对象；
           而 load() 自己发起的 fetch resolve 出的是 Response。两种都要接住。 */
        return (r && typeof r.json === 'function') ? r.json() : r;
      }).then(function (min) {
        if (!min || min.v !== 1) throw new Error('bad format');
        putCache(min);
        finish(sortItems(expandMin(min)));
      })['catch'](function () {
        /* 精简版不可用（老缓存/格式变更）→ 回退原版数据，功能不中断 */
        if (done) return;   /* 已经用缓存渲染过了，别再白拉 678 KB 全量 */
        fetch(DATA_FALLBACK).then(function (r) { return r.json(); }).then(function (d) {
          finish(sortItems((d && d.items) || []));
        })['catch'](function () { finish(null); });
      });
    }
    try {
      if (typeof caches !== 'undefined') {
        caches.open(CACHE_NAME).then(function (c) { return c.match(DATA_URL); }).then(function (res) {
          if (!res || !res.ok) { fromNetwork(); return; }
          res.json().then(function (min) {
            if (!min || min.v !== 1) { fromNetwork(); return; }
            finish(sortItems(expandMin(min)));   /* 缓存秒开 */
            fromNetwork();                        /* 后台静默更新 */
          })['catch'](function () { fromNetwork(); });
        })['catch'](function () { fromNetwork(); });
        return;
      }
    } catch (e) {}
    fromNetwork();
  }
  function loadError(msg) {
    msg = msg || '请用 http(s) 打开页面（file:// 下 fetch 会被拦截）';
    var boot = document.querySelector('.boot');
    if (boot && boot.parentNode) boot.parentNode.removeChild(boot);
    document.body.insertAdjacentHTML('beforeend',
      '<div style="padding:60px 20px;text-align:center;color:var(--mute)">' + esc(msg) + '</div>');
  }

  /* ---------- 主题 ---------- */
  function initTheme(onChange) {
    var ids = ['cream', 'cinema'], saved = null;
    try { saved = localStorage.getItem('theme'); } catch (e) {}
    var sysDark = window.matchMedia && window.matchMedia('(prefers-color-scheme:dark)').matches;
    document.documentElement.dataset.theme = ids.indexOf(saved) >= 0 ? saved : (sysDark ? 'cinema' : 'cream');
    var meta = document.querySelector('meta[name="theme-color"]');
    function syncMeta() {
      if (meta) meta.setAttribute('content', document.documentElement.dataset.theme === 'cinema' ? '#0a1020' : '#ffffff');
    }
    syncMeta();
    var btn = document.getElementById('btn-theme');
    if (btn) btn.addEventListener('click', function () {
      var next = document.documentElement.dataset.theme === 'cinema' ? 'cream' : 'cinema';
      document.documentElement.dataset.theme = next;
      try { localStorage.setItem('theme', next); } catch (e) {}
      syncMeta();
      if (onChange) onChange();
    });
  }

  /* ---------- 商户/商品短名：把营业执照全称换成广为认可的品牌名 ----------
     数据里商户名是支付渠道回传的主体全称（如「滴滴出行（北京）网络平台技术有限公司」），
     显示时换成大家真正认识的短名。只作用于展示，原始数据与搜索字段保持原样。 */
  var SHORT_NAME = {
    /* 用户点名的三家 + 常见大牌（公司主体 → 广为人知的品牌） */
    'ValveCorporation': 'Steam', 'SteamPurchase': 'Steam',
    '杭州深度求索人工智能基础技术研究有限公司': 'DeepSeek', 'DeepSeek-API服务': 'DeepSeek',
    '北京假日阳光环球旅行社有限公司天津分公司': '阳光出行',
    '北京假日阳光环球旅行社有限公司漯河分公司': '阳光出行',
    '杭州企鹅科技有限公司': '企鹅共享', '滴滴出行（北京）网络平台技术有限公司': '滴滴出行',
    '滴滴出行科技有限公司': '滴滴出行', '南京领行科技股份有限公司': 'T3出行',
    '中国铁路网络有限公司': '12306', 'UjingDevice': 'U净', '抖音生活服务商家': '抖音',
    '北京三快在线科技有限公司': '美团', '重庆美团三快小额贷款有限公司': '美团',
    '拉扎斯网络科技（上海）有限公司': '饿了么', '上海宽娱数码科技有限公司': '哔哩哔哩',
    '南京窝趣买网络科技有限公司': '窝趣云打印', '扬州市车吧网络科技有限公司': '车吧出行',
    '无锡小净共享网络科技有限公司': '小净共享', '浙江大哈出行智能科技有限公司': '大哈出行',
    '南京地铁运营有限责任公司': '南京地铁', '北京轨道交通路网管理有限公司': '北京地铁',
    '北京公共交通控股（集团）有限公司': '北京公交', '上海随申行智慧交通科技有限公司': '随申行',
    '深圳市小兔充充科技有限公司': '小兔充充', '深圳市小兔新能源科技控股有限公司': '小兔充充',
    '上海哈啰普惠科技有限公司': '哈啰', '梧州哈行网络科技有限公司': '哈啰',
    '杭州青奇科技有限公司': '青橙出行', '杭州优行科技有限公司': '曹操出行',
    '北京快松果科技有限公司': '松果出行', '花小猪科技发展有限公司': '花小猪',
    '高德打车入驻商户': '高德打车', '首约科技集团股份有限公司': '首汽约车',
    '北京畅行信息技术有限公司': '首汽约车', '南京交通一卡通有限公司': '南京交通一卡通',
    '扬州市民卡有限责任公司': '扬州市民卡', '北京京邦达贸易有限公司': '京东物流',
    '江苏京东信息技术有限公司': '京东', '京东商城平台商户': '京东',
    '深圳市腾讯计算机系统有限公司': '腾讯', '财付通支付科技有限公司': '微信支付',
    '广州唯品会电子商务有限公司': '唯品会', '浙江天猫技术有限公司': '天猫',
    '江苏苏宁易购电子商务有限公司': '苏宁易购', '深圳市丰巢科技有限公司': '丰巢',
    '中国邮政速递物流股份有限公司': '中国邮政', '福州塔斯汀餐饮管理有限公司': '塔斯汀',
    '杭州杭港地铁有限公司': '杭州地铁', '上海罗森便利有限公司': '罗森',
    '南京肯德基有限公司': '肯德基', '苏果超市有限公司': '苏果超市',
    '广州酷狗计算机科技有限公司': '酷狗音乐', '优酷信息技术（北京）有限公司': '优酷',
    '上海米哈游影铁科技有限公司': '米哈游', '广东欢太科技有限公司': 'OPPO',
    '华为软件技术有限公司': '华为', '北京小米支付技术有限公司': '小米',
    '江苏太古可口可乐饮料有限公司': '可口可乐', '郑州太古可口可乐饮料有限公司': '可口可乐',
    '中国移动通信集团江苏有限公司': '中国移动', '中国移动通信集团河南有限公司': '中国移动',
    '中国移动扬州分公司': '中国移动', '中国移动和包官方旗舰店': '中国移动和包',
    '同程文化旅游发展有限公司': '同程旅行', '蜜雪冰城股份有限公司': '蜜雪冰城',
    '袁记食品集团股份有限公司': '袁记云饺', '江苏省苏北人民医院': '苏北人民医院',
    'SapphireEntertainment(HK)Co.,Limited': 'Sapphire', 'XSOLLA(USA),INC': 'Xsolla',
    /* 用户点名追加（2026-12-18） */
    '高邮市好享易购生活广场临泽店': '好客超市',
    '拼多多平台商户': '拼多多',
    '中国铁路': '12306', '铁路12306': '12306', '12306消费': '12306',
    '南京地铁乘车': '南京地铁', '南京地铁乘车服务': '南京地铁',
    '民权县牛元振餐饮店': '易乐生活广场北关店'
  };
  /* 未收录的长名：去括号、去公司/门店后缀、去行政地名前缀，压到 10 字以内 */
  function shortName(s) {
    s = (s || '').trim();
    if (!s) return '';
    if (SHORT_NAME[s]) return SHORT_NAME[s];
    if (s.length < 10) return s;
    var t = s.replace(/[（(][^）)]*[）)]/g, '')
             .replace(/(有限责任公司|股份有限公司|有限公司|分公司|公司)/g, '')
             .replace(/(旗舰店|专卖店|专营店|经销处|经营部|销售部|服务部|便利店|工作室)$/g, '');
    for (var k = 0; k < 4; k++) {
      var n = t.replace(/^(?:北京|上海|天津|重庆|江苏|浙江|安徽|河南|河北|山东|山西|陕西|四川|湖北|湖南|江西|福建|广东|广西|云南|贵州|海南|辽宁|吉林|黑龙江|甘肃|青海|宁夏|新疆|西藏|内蒙古|[\u4e00-\u9fa5]{2,4})(?:省|市|自治区|区|县|新区|开发区)/, '');
      if (n === t) break;
      t = n;
    }
    t = t.replace(/^[\s·•\-]+|[\s·•\-]+$/g, '');
    /* 中文长尾：去掉「实业发展/网络科技/信息服务」等尾缀，只留识别度高的前段 */
    if (/[\u4e00-\u9fa5]/.test(t)) {
      var cut = t.replace(/(实业发展|网络科技|信息技术|信息科技|智慧交通|技术服务|信息服务|科技发展|商贸|贸易|实业|科技|发展|管理|服务|中心)/g, '');
      if (cut.length >= 3) t = cut;
    }
    if (!t) return s;
    if (t.length > 10) t = t.slice(0, 9) + '…';
    return t;
  }

  /* ---------- 标题：备注优先 ----------
     p = 商品名（商户侧原始值，如「商户_张付娟」「公交乘车」「SteamPurchase」）
     r = 备注（用户自己写的，如「床毯」「物业费」「高邮16路」）—— 信息量远高于商品名，
             所以主标题优先用它，商品名让位到副标题。
     m = 商户名（无 p 无 r 时兜底）
     副标题按主标题来源补齐剩下的信息，去重、不留空。
     商户/商品名显示时经 shortName 压短（搜索仍匹配原始字段，不受影响）。 */
  function titleParts(x) {
    var pRaw = (x.p || '').trim(), r = (x.r || '').trim(), mRaw = (x.m || '').trim();
    var p = shortName(pRaw), m = shortName(mRaw);
    var primary = r || p || m || '未记录';
    var rest = [];
    function push(s) {
      if (!s || s === primary) return;
      for (var i = 0; i < rest.length; i++) if (rest[i] === s) return;
      rest.push(s);
    }
    if (r) { push(m); push(p); }   /* 备注当标题：商户 + 商品名垫在副标题 */
    else { push(m); }             /* 商品名当标题：副标题给商户 */
    /* 都没有就退到分类；但两种情况别补：① 只有商户名（p/m 压短后同名，如 12306/南京地铁，
       以及 m 直接当标题的拼多多），副标题留空更干净；② 商品名与商户名同名（信息重复） */
    var onlyMerchant = !r && !p && m;   /* 只有商户名，它已经是主标题 */
    var dupNames = p && p === m;        /* 商品名与商户名压短后同名 */
    if (!rest.length && !onlyMerchant && !dupNames) push(catCn(x.c));
    return { primary: primary, secondary: rest.join(' · ') };
  }

  /* ---------- 周期窗口：周 / 月 / 年 / 全部 ----------
     锚点序列 = 「有数据的周期」，倒序；offset 0 = 最新，-1 = 上一周期。
     周为周一起算（中国无夏令时，按 86400000ms 切天是精确的）。
     period = 'all' 时只有一个锚点，统计全部年份（趋势按年分桶）。 */
  function weekStart(ms) {
    var x = d(ms), dow = (x.getUTCDay() + 6) % 7;          /* 0 = 周一 */
    return Date.UTC(x.getUTCFullYear(), x.getUTCMonth(), x.getUTCDate() - dow) - TZ;
  }
  function periodKeys(items, period) {
    if (period === 'all') return ['a'];
    var seen = {}, out = [];
    items.forEach(function (x) {
      var k = period === 'week' ? 'w' + weekStart(x.t)
        : period === 'year' ? 'y' + d(x.t).getUTCFullYear()
        : 'm' + ymKey(x.t);
      if (!seen[k]) { seen[k] = 1; out.push(k); }
    });
    return out.sort().reverse();
  }
  /* 返回 { key, label, unit, ticks, n, list, vals }
     unit = 桶单位：'day'（桶是天）/ 'month'（桶是月）/ 'year'（桶是年）
     vals = 每个桶的金额，ticks = 桶标签（null 表示用序号 + 单位） */
  function periodView(items, kind, period, offset) {
    period = period || 'month';
    var keys = periodKeys(items, period);
    /* keys 是倒序（[0] = 最新），往回翻 n 期 = 下标 n */
    var idx = Math.min(keys.length - 1, Math.max(0, -(offset || 0)));
    var key = keys.length ? keys[idx] : '';
    var start = 0, end = 0, label = '—', unit = 'day', ticks = null, n = 0, x, i;
    if (period === 'all') {
      /* 全部年份：桶 = 年 */
      var ts = items.map(function (it) { return it.t; });
      var mn = Math.min.apply(null, ts), mx = Math.max.apply(null, ts);
      var y0 = d(mn).getUTCFullYear(), y1 = d(mx).getUTCFullYear();
      start = Date.UTC(y0, 0, 1) - TZ;
      end = Date.UTC(y1 + 1, 0, 1) - TZ;
      n = y1 - y0 + 1;
      ticks = [];
      for (i = y0; i <= y1; i++) ticks.push(String(i));
      label = '全部';
      unit = 'year';
    } else if (period === 'week') {
      start = Number(key.slice(1));
      end = start + 7 * 86400000;
      x = d(start); var x2 = d(end - 86400000);
      label = (x.getUTCMonth() + 1) + '月' + x.getUTCDate() + '日 — ' +
              (x2.getUTCMonth() + 1) + '月' + x2.getUTCDate() + '日';
      unit = 'day'; n = 7;
      ticks = ['一', '二', '三', '四', '五', '六', '日'];
    } else if (period === 'year') {
      var y = Number(key.slice(1));
      start = Date.UTC(y, 0, 1) - TZ;
      end = Date.UTC(y + 1, 0, 1) - TZ;
      label = y + ' 年';
      unit = 'month'; n = 12;
    } else {
      var yy = Number(key.slice(1, 5)), mm = Number(key.slice(6, 8));
      start = Date.UTC(yy, mm - 1, 1) - TZ;
      end = Date.UTC(yy, mm, 1) - TZ;
      x = d(start);
      label = yy + ' 年 ' + (x.getUTCMonth() + 1) + ' 月';
      unit = 'day';
      n = new Date(Date.UTC(yy, mm, 0)).getUTCDate();
    }
    var list = items.filter(function (it) {
      if (kind === 'exp' && it.y !== 0) return false;
      if (kind === 'inc' && it.y !== 1) return false;
      return it.t >= start && it.t < end;
    });
    var vals = new Array(n).fill(0);
    list.forEach(function (it) {
      var b;
      if (unit === 'month') b = d(it.t).getUTCMonth();
      else if (unit === 'year') b = d(it.t).getUTCFullYear() - d(start).getUTCFullYear();
      else b = Math.floor((it.t - start) / 86400000);
      if (b >= 0 && b < n) vals[b] += it.a;
    });
    return { key: key, label: label, unit: unit, ticks: ticks, n: n, list: list, vals: vals, start: start, end: end };
  }

  /* ---------- KPI 环比：涨红跌绿（中国习惯） ----------
     金额类(asMoney=true)显示绝对差额（较上期 +¥xxx / −¥xxx），
     避免房租等大额集中支出造成 3544% 这类失真的爆炸百分比；
     笔数/计数类(asMoney=false)显示百分比。
     上期缺失 / 上期为 0 / 非有限值 → 显示「—」不误导。 */
  function deltaHtml(cur, prev, asMoney) {
    if (prev == null || !isFinite(prev) || prev <= 0 || !isFinite(cur)) {
      return '<span class="delta flat" title="暂无上期数据">—</span>';
    }
    var diff = cur - prev;
    var sign = diff > 0.005 ? 'up' : (diff < -0.005 ? 'down' : 'flat');
    if (sign === 'flat') return '<span class="delta flat">—</span>';
    var arrow = sign === 'up' ? '▲' : '▼';
    var txt, tip;
    if (asMoney) {
      txt = (sign === 'up' ? '+' : '−') + money0(Math.abs(diff));
      tip = '较上期 ' + (sign === 'up' ? '多 ' : '少 ') + money0(Math.abs(diff));
    } else {
      var pct = Math.abs(diff) / prev * 100;
      txt = (pct >= 100 ? Math.round(pct) : pct.toFixed(1)) + '%';
      tip = '较上期 ' + arrow + ' ' + txt;
    }
    return '<span class="delta ' + sign + '" title="' + tip + '">' + arrow + ' ' + txt + '</span>';
  }
  /* 把环比标签注入到某个 KPI 格（按其中数字元素的 id 定位），不改 HTML 结构 */
  function setDelta(id, cur, prev, asMoney) {
    var el = document.getElementById(id);
    if (!el) return;
    var cell = el.closest ? el.closest('.kpi-cell') : el.parentNode;
    if (!cell) return;
    var slot = cell.querySelector('.delta');
    if (!slot) { slot = document.createElement('span'); cell.appendChild(slot); }
    slot.outerHTML = deltaHtml(cur, prev, !!asMoney);
  }

  /* ---------- 聚合 ---------- */
  function groupByMonth(items, kind) {
    var map = {}, order = [];
    items.forEach(function (x) {
      if (kind === 'exp' && x.y !== 0) return;
      if (kind === 'inc' && x.y !== 1) return;
      var k = ymKey(x.t);
      if (!map[k]) { map[k] = []; order.push(k); }
      map[k].push(x);
    });
    return { map: map, order: order.sort().reverse() };
  }
  function sum(items, kind) {
    return items.reduce(function (s, x) { return s + (!kind || (kind === 'exp' && x.y === 0) || (kind === 'inc' && x.y === 1) ? x.a : 0); }, 0);
  }
  function groupByDay(items) {
    var map = {}, order = [];
    items.forEach(function (x) {
      var k = dayKey(x.t);
      if (!map[k]) { map[k] = []; order.push(k); }
      map[k].push(x);
    });
    return { map: map, order: order.sort().reverse() };
  }

  /* ---------- 回到顶部按钮 ----------
     按钮挂在 body 上，但 nav.js 切栏目会整段替换 body.innerHTML，按钮会被带走。
     所以：滚动/点击监听挂在 window 与 document 上（不会随替换消失），
     并用 MutationObserver 盯着 body，一旦按钮不在了就自动重新挂回。 */
  var backTopBtn = null;
  var BACKTOP_AT = 320;   /* 下滑超过这个像素数才出现 */
  function ensureBackTop() {
    if (!backTopBtn || !backTopBtn.parentNode) {
      backTopBtn = document.createElement('button');
      backTopBtn.type = 'button';
      backTopBtn.className = 'back-to-top';
      backTopBtn.setAttribute('aria-label', '回到顶部');
      backTopBtn.title = '回到顶部';
      backTopBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V6"/><path d="M6 12l6-6 6 6"/></svg>';
      document.body.appendChild(backTopBtn);
    }
    syncBackTop();
  }
  function syncBackTop() {
    if (!backTopBtn || !backTopBtn.parentNode) { ensureBackTop(); return; }
    var y = window.pageYOffset || document.documentElement.scrollTop || 0;
    if (y > BACKTOP_AT) backTopBtn.classList.add('is-on');
    else backTopBtn.classList.remove('is-on');
  }
  function scrollToTop() {
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    try { window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' }); }
    catch (e) { window.scrollTo(0, 0); }
  }
  document.addEventListener('click', function (e) {
    if (e.target.closest && e.target.closest('.back-to-top')) scrollToTop();
  });
  window.addEventListener('scroll', syncBackTop, { passive: true });
  function mountBackTop() {
    ensureBackTop();
    if (window.MutationObserver) {
      var mo = new MutationObserver(function () {
        if (!backTopBtn || !backTopBtn.parentNode) ensureBackTop();
      });
      mo.observe(document.body, { childList: true });
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountBackTop);
  else mountBackTop();

  global.XB = {
    TZ: TZ, d: d, pad: pad, ymd: ymd, ymKey: ymKey, dayKey: dayKey, ymLabel: ymLabel,
    monthShort: monthShort, dayLabel: dayLabel, timeOf: timeOf, yearOf: yearOf, weekday: weekday,
    i18n: i18n, i18n2: i18n2, money: money, money0: money0, esc: esc, niceMax: niceMax,
    CAT_CN: CAT_CN, catCn: catCn, catIcon: catIcon, pal: pal, load: load, loadError: loadError,
    initTheme: initTheme, groupByMonth: groupByMonth, sum: sum, groupByDay: groupByDay,
    titleParts: titleParts, shortName: shortName, periodKeys: periodKeys, periodView: periodView,
    deltaHtml: deltaHtml, setDelta: setDelta,
    syncBackTop: syncBackTop, ensureBackTop: ensureBackTop
  };
})(window);
