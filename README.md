# Expense Archive · 记账档案

个人记账数据的静态展示站，与 [Steam-playtime](https://hyouka-721.github.io/Steam-playtime/) 同一套设计语言（cream 暖阳米 / cinema 影院黑双主题），但**完全独立**：不依赖任何框架、CDN 或外部脚本。

## 站点结构

```
docs/                      ← GitHub Pages 发布根
├── index.html             门户主页（头像 + 入口）
├── expense.html           账单页（页眉 / 筛选条 / 时间轴 / 年度报告）
├── expense.css            全套样式（双主题 CSS 变量 + 时间轴 + 年报）
├── expense.js             数据加载、筛选排序、时间轴渲染、内联 SVG 年报
└── data/bills.json        6938 条账单（精简字段）
```

## 界面

- **时间轴视图**（默认）：按年月分组的账单流，左侧竖轴 + 月份节点，每行显示分类图标、商户、备注、分类标签、日期、金额。
- **年度报告视图**：点右上角头像或「年度报告」按钮切换。含数据概览卡、年度收支柱图、分类环图、月度折线、商户排行、24 小时分布。
- **筛选**：全部 / 支出 / 收入；关键词搜索（商户/备注/商品）；分类下拉；年份下拉。
- **排序**：时间（新→旧）/ 金额（大→小）。
- **加载更多**：时间轴一次渲染最近 6 个月，点按钮继续向前加载，避免 7000 条一次卡顿。

## 本地预览

```bash
cd docs
python -m http.server 8080
# 打开 http://127.0.0.1:8080/
```

⚠️ 直接双击 `index.html` 用 file:// 打开时，`fetch('data/bills.json')` 会被浏览器 CORS 策略拦截，请用上面的 http 服务。

## 部署到 GitHub Pages

1. 在 GitHub 新建仓库（如 `Expense-Archive`），**不要**勾选自动生成 README。
2. 推送本仓库：
   ```bash
   git remote add origin https://github.com/<你的用户名>/Expense-Archive.git
   git branch -M main
   git push -u origin main
   ```
3. 仓库 **Settings → Pages** → Source 选 `Deploy from a branch` → Branch 选 `main` / 目录选 `/docs` → Save。
4. 等 1~2 分钟，访问 `https://<你的用户名>.github.io/Expense-Archive/`。

## 数据来源

OPPO 小布记忆（com.oplus.aimemory）本地备份解密导出，6983 条 → 去重后 6938 条。
解密思路参考 [xiaobu-memory-exporter](https://github.com/xiaosong123413-del/xiaobu-memory-exporter)（MIT）。

## 隐私

`docs/data/bills.json` 含真实消费记录（商户、金额、备注），公开仓库前请自行确认是否愿意公开。如需隐私，可把仓库设为 Private（GitHub Pages 对 Private 仓库的支持需 Pro 账号）。

## License

MIT
