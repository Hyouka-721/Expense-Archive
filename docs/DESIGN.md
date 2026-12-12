# Expense Archive · 设计语言（v3）

> 本站 UI 遵循本文件。来源：本地 `DESIGN-md-kit`（apple / stripe / tesla，来自 VoltAgent/awesome-design-md）。
> 融合策略：**Stripe 骨架 + Apple 呼吸感 + Tesla 纪律**。

## 为什么这样融合

记账数据本质是**财务数据**，需要 Stripe 那套「等宽数字 + 深墨蓝 + 细字重 + 单一强调色」的可信气质；
同时这是个人站，需要 Apple 的大留白与负字距标题撑住气质；
而 Tesla 的「零装饰、统一 0.33s 过渡」保证界面不花哨、不廉价。

## Token（写在 expense.css 顶部）

| 角色 | Light | Dark | 来源 |
|---|---|---|---|
| canvas | `#ffffff` | `#0a1020` | Stripe canvas / dashboard |
| canvas-soft | `#f6f9fc` | `#0f172a` | Stripe canvas-soft |
| ink | `#0d253d` | `#eef2f9` | Stripe deep navy ink |
| mute | `#64748d` | `#94a3b8` | Stripe ink-mute |
| hairline | `#e3e8ee` | `#1e293b` | Stripe hairline |
| accent | `#533afd` | `#8b7cff` | Stripe indigo（唯一强调色） |
| expense | `#d81b60` | `#ff6b9d` | Stripe ruby（仅数据语义） |
| income | `#0f9d76` | `#34d399` | 收入语义 |
| radius | 4/6/8/12/16/pill | 同 | Stripe rounded scale |
| transition | `.33s cubic-bezier(.22,.68,.28,1)` | 同 | Tesla 统一过渡 |

## 排版

### 🔴 中文可读性优先（2026-12-12 修正，勿再回退）

照搬 Stripe/Apple 的「weight 300 细字重 + 负字距」**只适用于拉丁字母**。中文方块字在 Windows 微软雅黑上没有 300 字重，会渲染成发虚的假细体；负字距还会让中文字挤在一起。因此本站：

- **中文元素一律 `weight 500/600` + `letter-spacing: 0`**，绝不用 300，绝不给中文负字距。
- **中文正文 16px**（不是 15），次要文字最低 12px，注释最低 11px；宁可大一点也不要难读。
- **数字是例外**：金额/日期/计数是拉丁字形，保留 `weight 500` + 轻微负字距 `-.02em` + 等宽数字，竖着能对齐。
- 字体栈：-apple-system / BlinkMacSystemFont / "Segoe UI" / "PingFang SC" / "Microsoft YaHei"，**不依赖 Inter**（Windows 上通常没装，回退反而更乱）。
- `font-feature-settings: "ss01"` 只适用于 Stripe 的 Sohne 字体，**本站不用**；只在数字元素上开 `tnum`。
- 次要文字对比度：`--mute` 在浅色下至少 `#52627a`，`--faint` 至少 `#6b7c93`，别用更淡的灰。

### 字阶

- hero 数字：`clamp(46px, 6.8vw, 72px) / weight 500 / letter-spacing -.025em`。
- 中文标题：16px / 600，无字距压缩。
- Body：16px / 400 / 1.5。
- **所有金额、日期、计数**统一 `font-variant-numeric: tabular-nums` + `font-feature-settings:"tnum"` + Segoe UI 数字字体栈（Stripe 财务 DNA）。

## 组件语法

- **按钮**：pill，`8px 16px`，单一靛蓝填充；ghost 为白底+靛蓝描边；active `scale(.96)`。
- **卡片**：白底 + 1px hairline + 12px radius + level-1 shadow，仅年报卡片用阴影。
- **列表**：hairline 分隔，**无卡片阴影**，hover 仅换 `canvas-soft` 底色。
- **Hero**：Stripe gradient mesh 仅出现在 hero 上半部，向下渐隐为纯 canvas；`::after` 120px 渐隐收束。
- **顶栏 / 工具栏**：56px 细条 + `backdrop-filter: blur(20px) saturate(180%)` + hairline 底边。

## 纪律（Don't）

- 不引入第二个强调色（靛蓝之外只有数据语义色 expense/income）。
- 不给列表行、按钮加阴影（阴影只给年报卡片）。
- display 数字可用 500；**中文 display 必须 500/600，绝不用 300**；正文中文 400，不用 500 的假细体。
- 不把渐变用于 hero 之外的任何区域（Tesla）。
- 不做装饰性边框/图案/纹理。

## 响应式

断点 860 / 640。移动端列表隐藏分类胶囊，仅留日期/商户/金额三栏；hero KPI 网格保持 2×2。
实测 390 视口：`clientW=390 scrollW=390 overflow=0`。
