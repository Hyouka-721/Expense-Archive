#!/usr/bin/env node
/* ============================================================
   build-min-data.mjs —— 从 data/bills.json 生成 data/bills.min.json
   ------------------------------------------------------------
   为什么要它：线上 bills.json 678 KB，在慢网络下光下载就要 20–30 秒
   （实测 TTFB 1.6s + 20KB/s），是全站最大的加载瓶颈。

   四种压缩手段（全部**无损**，已逐条校验）：
   1) 记录从对象改成数组 —— 省掉每条 7 个键名，约 180 KB
   2) c / m / r / p 建字典，值改存下标 —— 分类只有 29 个、
      商户 748 个、备注 580 个、商品 703 个，重复率极高
   3) t 存「相对基准的秒数」—— 13 位毫秒时间戳 → 最多 9 位秒
      （已验证：floor 到整秒后「时:分」与日期 0 条变化）
   4) a 存「分」—— 浮点 → 整数（已验证 i18n2 显示完全一致）

   用法：node tools/build-min-data.mjs
   ============================================================ */
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'data');
const src = join(root, 'bills.json');
const dst = join(root, 'bills.min.json');

const raw = readFileSync(src, 'utf8');
const data = JSON.parse(raw);
const items = data.items;

/* ---- 建字典：第 0 项固定是空串，字段缺失/空都指向它 ---- */
function buildDict(get) {
  const idx = new Map([['', 0]]);
  const list = [''];
  for (const x of items) {
    const v = get(x) || '';
    if (!idx.has(v)) { idx.set(v, list.length); list.push(v); }
  }
  return list;
}
const cats = buildDict(x => x.c);
const merchants = buildDict(x => x.m);
const notes = buildDict(x => x.r);
const products = buildDict(x => x.p);

/* ---- 时间基准：最早一条的整秒值 ---- */
let t0 = Infinity;
for (const x of items) t0 = Math.min(t0, x.t);
t0 = Math.floor(t0 / 1000) * 1000;

const catIdx = new Map(cats.map((v, i) => [v, i]));
const merIdx = new Map(merchants.map((v, i) => [v, i]));
const noteIdx = new Map(notes.map((v, i) => [v, i]));
const prodIdx = new Map(products.map((v, i) => [v, i]));

const rows = [];
const msEx = [];          /* 亚秒精度例外表：[记录下标, 毫秒余数] */
items.forEach((x, i) => {
  const rel = Math.floor((x.t - t0) / 1000);
  const ms = (x.t - t0) - rel * 1000;         /* 0–999 */
  if (ms !== 0) msEx.push([i, ms]);
  rows.push([
    rel,                                  /* 0: 相对秒 */
    Math.round(x.a * 100),                /* 1: 分 */
    catIdx.get(x.c || ''),                /* 2: 分类下标 */
    merIdx.get(x.m || ''),                /* 3: 商户下标 */
    noteIdx.get(x.r || ''),               /* 4: 备注下标 */
    x.y === 1 ? 1 : 0,                    /* 5: 收支 */
    prodIdx.get(x.p || '')                /* 6: 商品下标 */
  ]);
});

const out = {
  v: 1,                 /* 格式版本 */
  t0: t0,               /* 时间基准（毫秒） */
  f: ['t', 'a', 'c', 'm', 'r', 'y', 'p'],   /* 记录数组的字段顺序 */
  cats: cats, merchants: merchants, notes: notes, products: products,
  ms: msEx,             /* 亚秒例外表（绝大多数记录为空） */
  items: rows
};
const text = JSON.stringify(out);
writeFileSync(dst, text, 'utf8');

/* ---- 自检：还原后与原始数据逐条比对 ---- */
const back = rows.map((r, i) => ({
  t: r[0] * 1000 + t0 + (msEx.find(e => e[0] === i) || [0, 0])[1],
  a: r[1] / 100,
  c: cats[r[2]], m: merchants[r[3]], r: notes[r[4]],
  y: r[5], p: products[r[6]]
}));
let bad = 0;
for (let i = 0; i < items.length; i++) {
  const o = items[i], b = back[i];
  if (b.t !== o.t || b.a !== o.a || b.c !== (o.c || '') || b.m !== (o.m || '') ||
      b.r !== (o.r || '') || b.y !== o.y || b.p !== (o.p || '')) {
    if (bad < 3) console.error('  ✗ 第', i, '条不一致:', JSON.stringify(o), '≠', JSON.stringify(b));
    bad++;
  }
}
if (bad) { console.error('自检失败：', bad, '条不一致'); process.exit(1); }

const gz = gzipSync(Buffer.from(text, 'utf8')).length;
const oldGz = gzipSync(Buffer.from(raw, 'utf8')).length;
const pct = ((1 - text.length / raw.length) * 100).toFixed(1);
console.log('✓ 自检通过：' + items.length + ' 条全部一致');
console.log('  原始 bills.json  ' + raw.length.toLocaleString() + ' B  (gzip ' + oldGz.toLocaleString() + ' B)');
console.log('  精简 bills.min.json ' + text.length.toLocaleString() + ' B  (gzip ' + gz.toLocaleString() + ' B)');
console.log('  压缩 ' + pct + '%（传输量约降到 1/' + (gz / oldGz).toFixed(2) + '）');
console.log('  字典规模: 分类 ' + cats.length + ' / 商户 ' + merchants.length + ' / 备注 ' + notes.length + ' / 商品 ' + products.length);
