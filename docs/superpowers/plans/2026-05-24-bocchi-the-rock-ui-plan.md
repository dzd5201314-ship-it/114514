# 孤独摇滚主题 UI 重设计 — 实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 将个人收支助手小程序从 Material Design 绿色主题全面替换为《孤独摇滚》四人四色动漫风格主题。

**Architecture:** 纯 CSS 变量驱动换色 + 每页独立导航栏色 + TabBar 角色图标。全局 `app.wxss` 定义所有 CSS 变量，各页面 `.wxss` 引用对应角色色值，`.json` 设置独立导航栏颜色。WXML/JS 仅改文案字符串，功能逻辑零变动。

**Tech Stack:** 微信小程序原生 WXSS/WXML/JS，Canvas 2D（预算圆环）

---

## 文件结构

```
miniprogram/
├── app.wxss                          # 全局 CSS 变量全部替换
├── app.json                          # TabBar 文案+图标路径
├── pages/
│   ├── index/
│   │   ├── index.json                # 导航栏色 → 波奇深粉
│   │   ├── index.wxml                # 卡片角标、预算圆环 canvas、打卡头像
│   │   ├── index.js                  # 圆环 Canvas 绘制逻辑、文案更新
│   │   └── index.wxss                # 页面级色系引用
│   ├── record/
│   │   ├── record.json               # 导航栏色 → 虹夏暗黄
│   │   ├── record.wxml               # 确认按钮文案"確認"
│   │   ├── record.js                 # Toast 文案+虹夏头像
│   │   └── record.wxss               # 页面级色系引用
│   ├── report/
│   │   └── report.json               # 导航栏色 → 凉深蓝
│   ├── report-detail/
│   │   ├── report-detail.json        # 导航栏色
│   │   ├── report-detail.wxml        # AI 建议区凉头像
│   │   └── report-detail.js          # 饼图色系更新
│   ├── profile/
│   │   ├── profile.json              # 导航栏色 → 喜多深红
│   │   ├── profile.wxml              # 标题"設定"、菜单项文案
│   │   └── profile.js                # Toast 文案更新
│   ├── notifications/
│   │   └── notifications.json        # 导航栏色
│   ├── categories/
│   │   └── categories.json           # 导航栏色
│   ├── deferred-modes/
│   │   └── deferred-modes.json       # 导航栏色
│   ├── budget/
│   │   └── budget.json               # 导航栏色
│   └── bill-edit/
│       └── bill-edit.json             # 导航栏色
└── images/
    ├── tab-bocchi.png                # 波奇未选中（灰度 → 实际用 PNG，暂无则用文字）
    ├── tab-bocchi-active.png         # 波奇选中（彩色）
    ├── tab-nijika.png
    ├── tab-nijika-active.png
    ├── tab-ryo.png
    ├── tab-ryo-active.png
    ├── tab-kita.png
    └── tab-kita-active.png
```

---

### Task 1: 全局配色替换

**Files:**
- Modify: `miniprogram/app.wxss`
- Modify: `miniprogram/app.json:14-19`

- [ ] **Step 1: 替换 app.wxss — 全局 CSS 变量**

将当前 `app.wxss` 的 `page {}` 内 CSS 变量全部替换：

```css
page {
  /* 四人四色 */
  --bocchi-pink: #E95295;
  --nijika-yellow: #F5A623;
  --ryo-blue: #5B8DEF;
  --kita-red: #E85D75;

  /* 深色变体（导航栏用） */
  --bocchi-dark: #C73E7A;
  --nijika-dark: #D4891A;
  --ryo-dark: #3D6FCC;
  --kita-dark: #CC4060;

  /* 角色浅色背景 */
  --bocchi-light: #FFF0F5;
  --nijika-light: #FFF8ED;
  --ryo-light: #F0F5FF;
  --kita-light: #FFF0F4;

  /* 中性色（全局统一） */
  --text-primary: #3D2C35;
  --text-secondary: #8C7A84;
  --text-hint: #BFA8B4;
  --bg: #FFFAF5;
  --card-bg: #FFFFFF;
  --border: #F0E0E8;

  /* 保留语义映射（大部分页面指向波奇粉作为默认主色） */
  --primary: var(--bocchi-pink);
  --danger: var(--kita-red);
  --warning: var(--nijika-yellow);

  font-family: -apple-system, BlinkMacSystemFont, 'Helvetica Neue', sans-serif;
  color: var(--text-primary);
  background: var(--bg);
  font-size: 28rpx;
}
```

- [ ] **Step 2: 更新 app.json 全局导航栏颜色**

将 `window` 中的导航栏色从 `#4CAF50` 改为波奇深粉：

```json
"window": {
    "navigationBarBackgroundColor": "#C73E7A",
    "navigationBarTitleText": "本日の記帳",
    "navigationBarTextStyle": "white",
    "backgroundColor": "#FFFAF5"
}
```

- [ ] **Step 3: 验证**

在开发者工具中编译，确认首页导航栏变为深粉色、背景变为暖米色、文字颜色变为深紫灰。

- [ ] **Step 4: Commit**

```
git add miniprogram/app.wxss miniprogram/app.json
git commit -m "style: replace global CSS variables with Bocchi the Rock colors"
```

---

### Task 2: 各页面独立导航栏颜色

**Files:**
- Modify: 每个页面的 `.json` 文件

- [ ] **Step 1: 设置四个 Tab 页导航栏色**

覆盖以下四个 `.json`：

`miniprogram/pages/index/index.json`:
```json
{
  "usingComponents": {},
  "enablePullDownRefresh": true,
  "navigationBarBackgroundColor": "#C73E7A",
  "navigationBarTitleText": "本日の記帳"
}
```

`miniprogram/pages/record/record.json`:
```json
{
  "usingComponents": {},
  "navigationBarBackgroundColor": "#D4891A",
  "navigationBarTitleText": "記帳"
}
```

`miniprogram/pages/report/report.json`:
```json
{
  "usingComponents": {},
  "navigationBarBackgroundColor": "#3D6FCC",
  "navigationBarTitleText": "レポート"
}
```

`miniprogram/pages/profile/profile.json`:
```json
{
  "usingComponents": {},
  "navigationBarBackgroundColor": "#CC4060",
  "navigationBarTitleText": "設定"
}
```

- [ ] **Step 2: 设置子页面导航栏色（统一用波奇深粉）**

为以下页面 `.json` 添加导航栏颜色：

`pages/notifications/notifications.json`, `pages/categories/categories.json`, `pages/deferred-modes/deferred-modes.json`, `pages/budget/budget.json`, `pages/report-detail/report-detail.json`, `pages/category-compare/category-compare.json`, `pages/bill-edit/bill-edit.json`:

```json
{
  "usingComponents": {},
  "navigationBarBackgroundColor": "#C73E7A"
}
```

- [ ] **Step 3: 验证**

在开发者工具中切换四个 Tab，确认每个 Tab 导航栏颜色不同：首页粉、记账黄、报表蓝、设置红。

- [ ] **Step 4: Commit**

```
git add miniprogram/pages/*/*.json
git commit -m "style: set per-page navigation bar colors matching four characters"
```

---

### Task 3: TabBar 文案和图标

**Files:**
- Modify: `miniprogram/app.json`

- [ ] **Step 1: 更新 TabBar 文案和图标路径**

修改 `app.json` 的 `tabBar.list`：

```json
"list": [
  {
    "pagePath": "pages/index/index",
    "text": "本日の記帳",
    "iconPath": "images/tab-bocchi.png",
    "selectedIconPath": "images/tab-bocchi-active.png"
  },
  {
    "pagePath": "pages/record/record",
    "text": "記帳",
    "iconPath": "images/tab-nijika.png",
    "selectedIconPath": "images/tab-nijika-active.png"
  },
  {
    "pagePath": "pages/report/report",
    "text": "レポート",
    "iconPath": "images/tab-ryo.png",
    "selectedIconPath": "images/tab-ryo-active.png"
  },
  {
    "pagePath": "pages/profile/profile",
    "text": "設定",
    "iconPath": "images/tab-kita.png",
    "selectedIconPath": "images/tab-kita-active.png"
  }
]
```

同时更新 `tabBar.selectedColor` 为粉红主色：

```json
"selectedColor": "#E95295"
```

- [ ] **Step 2: 创建占位图标文件**

由于角色大头照 PNG 需要由画师或 AI 生成，先创建临时的纯色几何图标作为占位。在 `miniprogram/images/` 下创建 8 个 81×81 的纯色圆角方形 PNG。

> 占位方案：如果无法快速生成 8 张 PNG，暂时去掉 `iconPath` 和 `selectedIconPath` 字段，让 TabBar 以纯文字显示。角色图片后续替换。

- [ ] **Step 3: 验证**

确认 TabBar 显示新文案「本日の記帳」「記帳」「レポート」「設定」。

- [ ] **Step 4: Commit**

```
git add miniprogram/app.json
git commit -m "style: update TabBar with character labels and icon paths"
```

---

### Task 4: 文案替换（页面内硬编码文字）

**Files:**
- Modify: `miniprogram/pages/record/record.wxml` — 确认按钮
- Modify: `miniprogram/pages/record/record.js` — Toast 文案
- Modify: `miniprogram/pages/profile/profile.wxml` — 菜单项
- Modify: `miniprogram/pages/profile/profile.js` — About
- Modify: `miniprogram/pages/index/index.wxml` — 标题

- [ ] **Step 1: record.wxml — 确认按钮文案**

找到确认按钮的 `确认无误，提交记账` 文字，改为 `確認`：

```xml
<button class="btn-confirm-ok" bindtap="confirmAndSubmit">確認</button>
```

- [ ] **Step 2: record.js — Toast 文案**

修改 `doSubmitBill` 中的成功 Toast：

```javascript
wx.showToast({ title: '記帳完了！', icon: 'success' });
```

- [ ] **Step 3: profile.wxml — 分类管理文案**

虽然 spec 说保留中文，但检查是否需要将「分类管理」→「カテゴリ」、「延迟消费管理」→「あと払い管理」、「预算设置」→「予算設定」：

> 按用户决定，此处仅 TabBar 和确认按钮改文案，其他保留中文。

- [ ] **Step 4: Commit**

```
git add miniprogram/pages/record/record.wxml miniprogram/pages/record/record.js
git commit -m "style: update text labels to Japanese/Chinese hybrid style"
```

---

### Task 5: 卡片样式升级（圆角、阴影、切角）

**Files:**
- Modify: `miniprogram/app.wxss`

- [ ] **Step 1: 更新 `.card` 样式**

在 `app.wxss` 中更新：

```css
.card {
  background: var(--card-bg);
  border-radius: 12rpx;
  padding: 24rpx;
  margin-bottom: 24rpx;
  box-shadow: 0 2rpx 12rpx rgba(233, 82, 149, 0.06);
  position: relative;
  overflow: hidden;
}

/* 右上角切角 — 用伪元素三角 */
.card::after {
  content: '';
  position: absolute;
  top: 0;
  right: 0;
  width: 0;
  height: 0;
  border-style: solid;
  border-width: 0 24rpx 24rpx 0;
  border-color: transparent var(--bg) transparent transparent;
}
```

- [ ] **Step 2: 更新按钮基础样式**

```css
.btn-primary {
  background: var(--primary);
  color: #fff;
  border-radius: 8rpx;
  padding: 16rpx 0;
  text-align: center;
  border: none;
}
.btn-outline-danger {
  background: var(--bocchi-light);
  color: var(--danger);
  border: 2rpx solid var(--danger);
  border-radius: 8rpx;
}
```

- [ ] **Step 3: 更新 `.section-title`**

```css
.section-title {
  font-size: 32rpx;
  font-weight: 600;
  color: var(--text-primary);
  margin-bottom: 16rpx;
  letter-spacing: 0.5rpx;
}
```

- [ ] **Step 4: 验证**

确认页面中卡片圆角变小、右上角有三角切角、整体投影变淡。

- [ ] **Step 5: Commit**

```
git add miniprogram/app.wxss
git commit -m "style: add card cut-corner, updated shadows and border radius"
```

---

### Task 6: 首页预算圆环（Canvas 替换横条）

**Files:**
- Modify: `miniprogram/pages/index/index.wxml` — 加 canvas 替换 progress-bar
- Modify: `miniprogram/pages/index/index.js` — 圆环绘制逻辑
- Modify: `miniprogram/pages/index/index.wxss` — canvas 样式

- [ ] **Step 1: index.wxml — 替换预算进度条**

将原有的横条进度 `budget-card` 块替换为 Canvas 圆环：

```xml
<view class="budget-card card" wx:if="{{budgetPercent > 0}}">
    <view class="budget-ring-area">
      <canvas type="2d" id="budgetRing" class="budget-ring-canvas"></canvas>
      <view class="budget-ring-text">
        <text class="budget-ring-pct">{{budgetPercent}}%</text>
        <text class="budget-ring-label">{{budgetRemainStr}}</text>
      </view>
    </view>
    <text class="budget-amount">{{budgetSpentStr}} / {{budgetTotalStr}}</text>
</view>
```

- [ ] **Step 2: index.js — 圆环绘制函数**

在 `index.js` 的 `loadBudget` 方法中 `this.setData` 之后，添加绘制调用：

```javascript
if (this.data.budgetPercent > 0) {
  setTimeout(() => this.drawBudgetRing(this.data.budgetPercent), 200);
}
```

添加 `drawBudgetRing` 方法：

```javascript
drawBudgetRing(percent) {
    const query = wx.createSelectorQuery();
    query.select('#budgetRing')
      .fields({ node: true, size: true })
      .exec((res) => {
        if (!res[0] || !res[0].node) return;
        const canvas = res[0].node;
        const ctx = canvas.getContext('2d');
        const dpr = wx.getSystemInfoSync().pixelRatio;

        const size = 160;
        canvas.width = size * dpr;
        canvas.height = size * dpr;
        ctx.scale(dpr, dpr);

        const cx = size / 2, cy = size / 2;
        const r = size / 2 - 8;
        const lineWidth = 10;

        // Background ring
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.lineWidth = lineWidth;
        ctx.strokeStyle = '#F0E0E8';
        ctx.stroke();

        // Foreground arc
        const endAngle = -Math.PI / 2 + (Math.PI * 2 * Math.min(percent, 100) / 100);
        let color = '#E95295'; // 波奇粉
        if (percent >= 100) color = '#E85D75'; // 喜多红超支
        else if (percent >= 80) color = '#F5A623'; // 虹夏黄警告

        ctx.beginPath();
        ctx.arc(cx, cy, r, -Math.PI / 2, endAngle);
        ctx.lineWidth = lineWidth;
        ctx.strokeStyle = color;
        ctx.lineCap = 'round';
        ctx.stroke();
      });
  },
```

- [ ] **Step 3: index.wxss — 圆环样式**

```css
.budget-ring-area {
  position: relative;
  width: 160rpx;
  height: 160rpx;
  margin: 0 auto 16rpx;
}
.budget-ring-canvas {
  width: 160rpx;
  height: 160rpx;
}
.budget-ring-text {
  position: absolute;
  top: 50%; left: 50%;
  transform: translate(-50%, -50%);
  text-align: center;
}
.budget-ring-pct {
  font-size: 36rpx;
  font-weight: 700;
  color: var(--bocchi-pink);
  display: block;
}
.budget-ring-label {
  font-size: 20rpx;
  color: var(--text-hint);
  display: block;
}
```

- [ ] **Step 4: 验证**

设置预算并记账，确认首页显示圆环进度条，颜色按百分比变化。

- [ ] **Step 5: Commit**

```
git add miniprogram/pages/index/
git commit -m "feat: replace budget progress bar with Canvas ring chart"
```

---

### Task 7: 页面级色系引用 + 列表无分隔线

**Files:**
- Modify: `miniprogram/pages/index/index.wxss`
- Modify: `miniprogram/pages/record/record.wxss`
- Modify: `miniprogram/pages/profile/profile.wxss`
- Modify: `miniprogram/pages/report/report.wxss`
- Modify: `miniprogram/pages/report-detail/report-detail.wxss`

- [ ] **Step 1: index.wxss — 波奇粉色系**

更新 streak 卡片背景：

```css
.streak-card {
  background: linear-gradient(135deg, var(--bocchi-light), #FFFFFF);
  text-align: center;
  padding: 20rpx;
  border-radius: 12rpx;
  box-shadow: 0 2rpx 12rpx rgba(233, 82, 149, 0.06);
}
.streak-num { color: var(--bocchi-pink); }

/* 流水列表去掉分隔线 */
.bill-item {
  display: flex;
  justify-content: space-between;
  padding: 20rpx 0;
}
```

- [ ] **Step 2: record.wxss — 虹夏黄色系**

```css
.tab.active { background: var(--nijika-yellow); color: #fff; }
.submit-btn, .main-submit-btn { background: var(--nijika-yellow); }
.confirm-card { border-color: var(--nijika-yellow); }
.btn-confirm-ok { background: var(--nijika-yellow); }
```

- [ ] **Step 3: profile.wxss — 喜多红色系**

```css
.menu-item:active { background: var(--kita-light); }
.menu-badge { background: var(--kita-red); }
```

- [ ] **Step 4: report.wxss / report-detail.wxss — 凉蓝色系**

```css
/* report-detail.wxss */
.advice-text { color: var(--text-secondary); }
```

- [ ] **Step 5: 饼图配色更新**

在 `report-detail.js` 中更新 `CHART_COLORS`：

```javascript
const CHART_COLORS = [
  '#E95295', '#F5A623', '#5B8DEF', '#E85D75', '#A29BFE',
  '#FD79A8', '#00CEC9', '#FDCB6E', '#74B9FF', '#55EFC4',
];
```

- [ ] **Step 6: Commit**

```
git add miniprogram/pages/index/index.wxss miniprogram/pages/record/record.wxss miniprogram/pages/profile/profile.wxss miniprogram/pages/report-detail/report-detail.js
git commit -m "style: apply per-page character color accents, remove list dividers"
```

---

### Task 8: 角色点缀（空状态、Toast 图标、AI 建议头像）

**Files:**
- Modify: `miniprogram/pages/index/index.wxml`
- Modify: `miniprogram/pages/index/index.wxss`
- Modify: `miniprogram/pages/record/record.wxml`
- Modify: `miniprogram/pages/report-detail/report-detail.wxml`
- Modify: `miniprogram/pages/report-detail/report-detail.wxss`

- [ ] **Step 1: 首页空状态 — 波奇酱小插图**

在 `index.wxml` 的空状态区域添加：

```xml
<view class="empty" wx:if="{{recentBills.length === 0}}">
    <view class="empty-icon-circle"></view>
    <text class="empty-text">まだ記録がない…</text>
</view>
```

在 `index.wxss`：
```css
.empty-icon-circle {
  width: 100rpx;
  height: 100rpx;
  border: 3rpx dashed var(--text-hint);
  border-radius: 50%;
  margin: 0 auto 16rpx;
  opacity: 0.5;
}
```

- [ ] **Step 2: 报表 AI 建议区 — 凉小头像占位**

在 `report-detail.wxml` 的建议卡片标题旁加：

```xml
<text class="section-title">
  <view class="avatar-dot ryo"></view>
  AI 消費アドバイス
</text>
```

在 `report-detail.wxss`：
```css
.avatar-dot {
  display: inline-block;
  width: 32rpx;
  height: 32rpx;
  border-radius: 50%;
  margin-right: 8rpx;
  vertical-align: middle;
}
.avatar-dot.ryo { background: var(--ryo-blue); }
.avatar-dot.bocchi { background: var(--bocchi-pink); }
```

- [ ] **Step 3: 记账成功 Toast — 保留文案不换头像**

Toast 已改为「記帳完了！」，头像图标微信自带 `icon: 'success'`，暂不替换。

- [ ] **Step 4: Commit**

```
git add miniprogram/pages/index/index.wxml miniprogram/pages/index/index.wxss miniprogram/pages/report-detail/report-detail.wxml miniprogram/pages/report-detail/report-detail.wxss
git commit -m "feat: add character-themed empty states and avatar dots"
```

---

### Task 9: 最终整合验证

- [ ] **Step 1: 全局编译检查**

在开发者工具中编译，确保无 WXSS/JS 报错。

- [ ] **Step 2: 逐页验收**

| 页面 | 检查项 |
|------|--------|
| 本日の記帳 | 导航栏深粉、背景暖米、圆环预算、打卡卡片浅粉渐变、流水无横线 |
| 記帳 | 导航栏暗黄、虹夏黄按钮、"確認"按钮、"記帳完了！" Toast |
| レポート | 导航栏深蓝、饼图四角色色系、凉蓝圆点 |
| 設定 | 导航栏深红、喜多红角标 |

- [ ] **Step 3: Commit**

```
git add -A
git commit -m "chore: final integration verification for Bocchi UI theme"
```

---

## 后续步骤

1. **角色 TabBar 图标** — 需要外部生成 8 张 81×81 PNG（四个角色 × 选中/未选中），生成后替换占位文字
2. **圆环预算在分类预算中也用**（可选扩展）
3. **深色模式**（可选扩展）
