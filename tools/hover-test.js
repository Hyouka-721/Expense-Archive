/* 折线图悬停验证脚本（供 probe-cdp.mjs --eval 使用）
 * 用法：node tools/probe-cdp.mjs --page index.html --eval ./tools/hover-test.js
 * 在无头浏览器里向 #dash-trend 派发 mousemove，读取月度收支提示卡的内容与位置，
 * 检查结果进 report.custom。viewBox: W=660 left=44 pw=598，共 12 个月 slot=598/11。
 */
(function () {
  var host = document.getElementById('dash-trend');
  if (!host) return { err: 'no #dash-trend' };
  var svg = host.querySelector('svg');
  var r = svg.getBoundingClientRect();
  if (!r.width) return { err: 'svg not measured' };
  var LEFT = 44, PW = 598, W = 660, N = 12, slot = PW / (N - 1);
  var results = [];
  [0, 5, 11].forEach(function (i) {
    var vx = LEFT + slot * i;
    var clientX = r.left + vx / W * r.width;
    var clientY = r.top + r.height / 2;
    host.dispatchEvent(new MouseEvent('mousemove', { clientX: clientX, clientY: clientY, bubbles: true }));
    var tip = document.getElementById('tr-tip');
    results.push({
      idx: i,
      tipOn: tip.classList.contains('on'),
      head: tip.querySelector('.tr-tip-h').textContent,
      rows: Array.prototype.map.call(tip.querySelectorAll('.tr-tip-r'), function (x) { return x.textContent.trim(); }),
      tipPos: { left: tip.style.left, top: tip.style.top },
      hoverOpacity: document.getElementById('tr-hover').getAttribute('opacity')
    });
  });
  host.dispatchEvent(new MouseEvent('mouseleave', { bubbles: false }));
  return {
    svgWidth: Math.round(r.width), svgHeight: Math.round(r.height), points: results,
    afterLeave: {
      tipOn: document.getElementById('tr-tip').classList.contains('on'),
      hoverOpacity: document.getElementById('tr-hover').getAttribute('opacity')
    }
  };
})()
