# 我的账单 · Expense Archive

个人记账数据的静态展示站，**零框架、零 CDN、零外部脚本**（所有图表都是内联 SVG），与 [Steam-playtime](https://hyouka-721.github.io/Steam-playtime/)、[Watch List](https://hyouka-721.github.io/Watch-List/) 同一套设计语言（cream 暖白 / cinema 影院黑 双主题）。

线上：<https://hyouka-721.github.io/Expense-Archive/>

## 站点结构

```
docs/                      ← GitHub Pages 发布根
├── index.html             首页：总览 + 双入口卡 + 当月账单（整月一卡）
├── expense.html           账单明细：周/月/年/汇总 四档
├── analysis.html          账单分析：环图 + 趋势图 + 类别可展开
├── shared.js              三页共用：主题、数据加载、分类图标、日期、周期聚合
├── expense.css            全套样式（双主题 CSS 变量 + 组件）
├── data/
│   ├── bills.min.json     6938 条账单（字典化 + 数组化，255 KB）← 运行时用这个
│   └── bills.json         原始版 678 KB ← 精简版的构建输入 + 运行时回退兜底
└── img/                   favicon 各尺寸
tools/
├── build-min-data.mjs     从 bills.json 生成 bills.min.json（含逐条自检）
└── probe-cdp.mjs          CDP 探针：限速 / 缓存 / 交互 / 溢出 / 截图回归
```

## 三个页面

**首页 `index.html`** —— 门户。总支出 / 日均支出两张入口卡（点进明细、点进分析），下面是当月账单列表：**一月一整卡**，卡头显示当月支出/收入/笔数，卡内按日分组。每行标题**备注优先**（备注 → 商品名 → 商户），备注作主标题，商品名降为副标题信息。

**账单明细 `expense.html`** —— 周 / 月 / 年 / **汇总** 四档切换。汇总档把全部 8+ 年数据**按月成卡**（105 张月卡，而非 2188 个日卡 —— 一天一卡会渲染两千多个带阴影的卡片、滚动卡死）。支持 URL 参数 `?cat=分类名&period=week|month|year|all`。

**账单分析 `analysis.html`** —— 环图（12 色「相邻即异色」盘）+ 每月趋势图 + 右侧类别列表。**环带上不印文字**（信息在右侧列表首行已给全）。类别行和饼图扇区**都能点**，点开即列出该类别本周期全部账单；两侧 hover **双向联动高亮**。展开明细限流 200 条，超出给「去明细页看全部 →」。

## 数据加载（三级 + SWR）

`shared.js` 的 `load()` 优先级：

1. `data/bills.min.json` —— 字典化格式，`expandMin()` 还原成对象数组
2. **Cache Storage** `xb-bills-v1` —— stale-while-revalidate：命中立即渲染（秒开），同时后台静默拉新版
3. `data/bills.json` —— 精简版不可用时的回退，功能永不中断

三页 `<head>` 内联 `window.__XB_DATA_PROMISE` 提前发起 fetch，与页面其余资源并行下载。加载态是视口顶部 2px 靛蓝进度条。

> **实测（限速 8 KB/s）**：冷启动 40.5 s → 二次访问 1.05 s。**屏蔽全部账单数据网络请求后仍 441 ms 完整渲染**，证明数据来自 Cache Storage。

## 本地预览

```bash
cd docs && python -m http.server 8080
# 打开 http://127.0.0.1:8080/
```

⚠️ 直接双击 `index.html` 用 `file://` 打开时 `fetch` 会被 CORS 拦截，必须用 http 服务。

## 改数据后重新生成精简版

```bash
node tools/build-min-data.mjs
# 生成 docs/data/bills.min.json，并逐条还原比对，不一致直接 exit 1
```

## 回归测试

```bash
# 基本冒烟 + 截图
node tools/probe-cdp.mjs --page analysis.html --profile ./pf --shot out.png

# 模拟线上慢网（3–9 KB/s）
node tools/probe-cdp.mjs --page index.html --profile ./pf --throttle 8192 --latency 300

# 证明数据来自 Cache Storage（屏蔽网络请求仍能渲染）
node tools/probe-cdp.mjs --page index.html --profile ./pf --blockdata 1

# 清 HTTP 缓存后重载
node tools/probe-cdp.mjs --page index.html --profile ./pf --coldhttp 1
```

`--eval <file.js>` 可在渲染后执行一段交互脚本断言（图表 DOM、展开行为、溢出检查等）。

## 部署

仓库 **Settings → Pages** → Source 选 `Deploy from a branch` → Branch `main` / 目录 `/docs`。

改完记得 **bump 版本号**（`expense.css?v=N` / `shared.js?v=N`，三页同步），否则浏览器会用旧缓存。

## 设计语言

详见 [`docs/DESIGN.md`](docs/DESIGN.md)（v3）。骨架取 Stripe（深墨蓝 ink `#0d253d`、靛蓝单一强调 `#533afd`、hairline、pill、等宽数字），呼吸感取 Apple（大留白、零装饰阴影），纪律取 Tesla（除 hero mesh 外无渐变、`.33s` 统一过渡）。

**中文可读性硬约束**：中文禁 weight 300 与负字距；数字一律 `tabular-nums`。

## 数据来源与隐私

OPPO 小布记忆（`com.oplus.aimemory`）本地备份解密导出，6983 条 → 去重后 6938 条（2018-02-28 ~ 2026-12-10）。解密思路参考 [xiaobu-memory-exporter](https://github.com/xiaosong123413-del/xiaobu-memory-exporter)（MIT）。

⚠️ `docs/data/bills*.json` 含真实消费记录（商户、金额、备注），**公开仓库前请自行确认**。

## License

MIT
