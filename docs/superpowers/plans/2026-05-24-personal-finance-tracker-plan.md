# 个人收支助手微信小程序 — 实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 构建一款基于微信云开发和 DeepSeek API 的个人收支助手微信小程序，支持 AI 记账、预算管控、报表分析和延迟消费管理。

**Architecture:** 微信小程序前端 + 微信云开发 CloudBase 后端。云数据库存储所有业务数据，云函数处理 AI 调用、定时报表生成和还款提醒。DeepSeek API 通过云函数中转调用。

**Tech Stack:** 微信小程序原生框架、微信云开发 CloudBase（云函数 + 云数据库 + 云存储）、DeepSeek API

---

## 文件结构

```
miniprogram/
├── app.js                          # 入口：CloudBase 初始化、用户登录
├── app.json                        # 全局配置：TabBar、路由
├── app.wxss                        # 全局样式
├── project.config.json             # 项目配置
├── sitemap.json
├── utils/
│   ├── format.js                   # 金额格式化、日期格式化
│   ├── streak.js                   # 连续天数计算逻辑
│   └── db.js                       # 数据库操作封装
├── pages/
│   ├── index/                      # 首页：概览、预算进度、流水列表
│   ├── record/                     # 记账页：自然语言/语音/手动录入
│   ├── report/                     # 报表列表页
│   ├── report-detail/              # 单份报告详情
│   ├── category-compare/           # 分类纵向对比
│   ├── profile/                    # 我的：功能入口
│   ├── notifications/              # 通知列表
│   ├── categories/                 # 分类管理
│   ├── deferred-modes/             # 延迟消费管理
│   └── budget/                     # 预算设置
└── cloudfunctions/
    ├── aiParse/                    # AI 解析自然语言/语音
    │   ├── index.js
    │   └── package.json
    ├── generateReport/             # 生成周报/月报
    │   ├── index.js
    │   └── package.json
    ├── checkReminders/             # 还款提醒检查
    │   ├── index.js
    │   └── package.json
    └── initCategories/             # 用户首次使用时初始化预设分类
        ├── index.js
        └── package.json
```

---

### Task 1: 项目脚手架搭建

**Files:**
- Create: `miniprogram/app.json`
- Create: `miniprogram/app.js`
- Create: `miniprogram/app.wxss`
- Create: `miniprogram/project.config.json`
- Create: `miniprogram/sitemap.json`

- [ ] **Step 1: 创建 app.json — 全局路由和 TabBar 配置**

```json
{
  "pages": [
    "pages/index/index",
    "pages/record/record",
    "pages/report/report",
    "pages/report-detail/report-detail",
    "pages/category-compare/category-compare",
    "pages/profile/profile",
    "pages/notifications/notifications",
    "pages/categories/categories",
    "pages/deferred-modes/deferred-modes",
    "pages/budget/budget"
  ],
  "window": {
    "navigationBarBackgroundColor": "#4CAF50",
    "navigationBarTitleText": "收支助手",
    "navigationBarTextStyle": "white",
    "backgroundColor": "#f5f5f5"
  },
  "tabBar": {
    "color": "#999999",
    "selectedColor": "#4CAF50",
    "backgroundColor": "#ffffff",
    "borderStyle": "black",
    "list": [
      {
        "pagePath": "pages/index/index",
        "text": "首页",
        "iconPath": "images/tab-home.png",
        "selectedIconPath": "images/tab-home-active.png"
      },
      {
        "pagePath": "pages/record/record",
        "text": "记账",
        "iconPath": "images/tab-record.png",
        "selectedIconPath": "images/tab-record-active.png"
      },
      {
        "pagePath": "pages/report/report",
        "text": "报表",
        "iconPath": "images/tab-report.png",
        "selectedIconPath": "images/tab-report-active.png"
      },
      {
        "pagePath": "pages/profile/profile",
        "text": "我的",
        "iconPath": "images/tab-profile.png",
        "selectedIconPath": "images/tab-profile-active.png"
      }
    ]
  },
  "style": "v2",
  "sitemapLocation": "sitemap.json"
}
```

- [ ] **Step 2: 创建 app.js — CloudBase 初始化与用户登录**

```javascript
const defaultAvatar = 'cloud://default-avatar.png';

App({
  onLaunch() {
    if (!wx.cloud) {
      console.error('请使用 2.2.3 或以上的基础库以使用云能力');
      return;
    }
    wx.cloud.init({
      env: 'your-env-id',
      traceUser: true,
    });
    this.autoLogin();
  },

  autoLogin() {
    wx.cloud.callFunction({
      name: 'login',
      success: (res) => {
        this.globalData.openid = res.result.openid;
      },
      fail: () => {
        wx.showToast({ title: '登录失败，请重试', icon: 'none' });
      },
    });
  },

  globalData: {
    openid: '',
    userProfile: null,
  },
});
```

- [ ] **Step 3: 创建 app.wxss — 全局样式**

```css
page {
  --primary: #4CAF50;
  --danger: #f44336;
  --warning: #ff9800;
  --text-primary: #333333;
  --text-secondary: #666666;
  --text-hint: #999999;
  --bg: #f5f5f5;
  --card-bg: #ffffff;
  --border: #e8e8e8;
  font-family: -apple-system, BlinkMacSystemFont, 'Helvetica Neue', sans-serif;
  color: var(--text-primary);
  background: var(--bg);
  font-size: 28rpx;
}

.container { padding: 24rpx; }
.card {
  background: var(--card-bg);
  border-radius: 16rpx;
  padding: 24rpx;
  margin-bottom: 24rpx;
}
.section-title {
  font-size: 32rpx;
  font-weight: 600;
  color: var(--text-primary);
  margin-bottom: 16rpx;
}
```

- [ ] **Step 4: 创建 project.config.json**

```json
{
  "miniprogramRoot": "miniprogram/",
  "cloudfunctionRoot": "cloudfunctions/",
  "setting": {
    "urlCheck": true,
    "es6": true,
    "enhance": true,
    "postcss": true,
    "minified": true
  },
  "appid": "your-appid",
  "projectname": "finance-tracker",
  "libVersion": "3.3.4",
  "cloudfunctionTemplateRoot": "cloudfunctionTemplate/"
}
```

- [ ] **Step 5: 创建 sitemap.json**

```json
{
  "rules": [{ "action": "allow", "page": "*" }]
}
```

- [ ] **Step 6: 创建 utils/format.js — 金额和日期格式化**

```javascript
// 金额：分 → 元（显示用）
function centsToYuan(cents) {
  return (cents / 100).toFixed(2);
}

// 金额：元 → 分（存储用）
function yuanToCents(yuan) {
  return Math.round(parseFloat(yuan) * 100);
}

// 格式化金额显示（带千分位）
function formatMoney(cents) {
  const yuan = centsToYuan(cents);
  const parts = yuan.split('.');
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return '¥' + parts.join('.');
}

// 日期格式化
function formatDate(dateStr, fmt = 'YYYY-MM-DD') {
  const d = new Date(dateStr);
  const map = {
    YYYY: d.getFullYear(),
    MM: String(d.getMonth() + 1).padStart(2, '0'),
    DD: String(d.getDate()).padStart(2, '0'),
    HH: String(d.getHours()).padStart(2, '0'),
    mm: String(d.getMinutes()).padStart(2, '0'),
  };
  return fmt.replace(/YYYY|MM|DD|HH|mm/g, (k) => map[k]);
}

// 获取本周起止日期
function getWeekRange(date = new Date()) {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  const monday = new Date(d.setDate(diff));
  monday.setHours(0, 0, 0, 0);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  sunday.setHours(23, 59, 59, 999);
  return { start: monday, end: sunday };
}

// 获取自然月第一天和最后一天
function getMonthRange(year, month) {
  const start = new Date(year, month - 1, 1);
  const end = new Date(year, month, 0, 23, 59, 59, 999);
  return { start, end };
}

// 当月剩余天数
function remainingDaysInMonth() {
  const now = new Date();
  const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  return lastDay - now.getDate() + 1;
}

// 当月总天数
function daysInMonth() {
  return new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate();
}

module.exports = {
  centsToYuan,
  yuanToCents,
  formatMoney,
  formatDate,
  getWeekRange,
  getMonthRange,
  remainingDaysInMonth,
  daysInMonth,
};
```

- [ ] **Step 7: 创建 utils/streak.js — 连续记账天数逻辑**

```javascript
// 检查并更新连续记账天数
function calcStreak(lastRecordDate, streakDays) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  if (!lastRecordDate) {
    return { streakDays: 1, lastRecordDate: today };
  }

  const last = new Date(lastRecordDate);
  last.setHours(0, 0, 0, 0);

  const diffDays = Math.floor((today - last) / (1000 * 60 * 60 * 24));

  if (diffDays === 0) {
    // 今天记过，不变
    return { streakDays, lastRecordDate: today };
  } else if (diffDays === 1) {
    // 昨天记过，+1
    return { streakDays: streakDays + 1, lastRecordDate: today };
  } else {
    // 中断，重置为 1
    return { streakDays: 1, lastRecordDate: today };
  }
}

module.exports = { calcStreak };
```

- [ ] **Step 8: 创建 utils/db.js — 数据库操作封装**

```javascript
const db = wx.cloud.database();
const _ = db.command;

function getCollection(name) {
  return db.collection(name);
}

// 获取当前用户 openid
function getOpenid() {
  const app = getApp();
  return app.globalData.openid;
}

// 按用户过滤查询
function userQuery(collectionName, extraCondition = {}) {
  return getCollection(collectionName).where({
    user_id: getOpenid(),
    ...extraCondition,
  });
}

// 按月查询流水
function getBillsByMonth(year, month) {
  const { start, end } = require('./format').getMonthRange(year, month);
  return userQuery('bills', {
    date: _.gte(start).and(_.lte(end)),
  }).orderBy('date', 'desc').get();
}

// 按周查询流水
function getBillsByWeek(date) {
  const { start, end } = require('./format').getWeekRange(date);
  return userQuery('bills', {
    date: _.gte(start).and(_.lte(end)),
  }).orderBy('date', 'desc').get();
}

module.exports = {
  db,
  _,
  getCollection,
  getOpenid,
  userQuery,
  getBillsByMonth,
  getBillsByWeek,
};
```

- [ ] **Step 9: 为所有页面创建占位文件**

为 `pages/index/`, `pages/record/`, `pages/report/`, `pages/report-detail/`, `pages/category-compare/`, `pages/profile/`, `pages/notifications/`, `pages/categories/`, `pages/deferred-modes/`, `pages/budget/` 各创建四个文件：`.js`, `.json`, `.wxml`, `.wxss`，内容为最小骨架：

```javascript
// page.js 骨架
Page({ data: {}, onLoad() {} });
```

```json
// page.json 骨架
{ "usingComponents": {} }
```

```wxml
<!-- page.wxml 骨架 -->
<view class="container"><text>页面内容</text></view>
```

```css
/* page.wxss 骨架 */
@import "../../app.wxss";
```

- [ ] **Step 10: Commit**

```
git add -A
git commit -m "feat: scaffold project with app config, tabbar, utils, and page stubs"
```

---

### Task 2: 用户登录与 profile 初始化

**Files:**
- Create: `cloudfunctions/login/index.js`
- Create: `cloudfunctions/login/package.json`
- Create: `cloudfunctions/initCategories/index.js`
- Create: `cloudfunctions/initCategories/package.json`

- [ ] **Step 1: 创建 login 云函数**

`cloudfunctions/login/package.json`:
```json
{
  "name": "login",
  "version": "1.0.0",
  "main": "index.js",
  "dependencies": {
    "wx-server-sdk": "latest"
  }
}
```

`cloudfunctions/login/index.js`:
```javascript
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext();
  const profile = await db.collection('user_profile')
    .where({ user_id: OPENID })
    .get();
  if (profile.data.length === 0) {
    await db.collection('user_profile').add({
      data: {
        user_id: OPENID,
        streak_days: 0,
        last_record_date: null,
        created_at: new Date(),
      },
    });
  }
  return { openid: OPENID };
};
```

- [ ] **Step 2: 创建 initCategories 云函数 — 首次使用时初始化预设分类**

`cloudfunctions/initCategories/index.js`:
```javascript
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

const DEFAULT_EXPENSE_CATEGORIES = [
  { name: '餐饮', icon: 'food', color: '#FF6B6B', type: 'expense', is_default: true },
  { name: '交通', icon: 'transport', color: '#4ECDC4', type: 'expense', is_default: true },
  { name: '购物', icon: 'cart', color: '#FFD93D', type: 'expense', is_default: true },
  { name: '住房', icon: 'home', color: '#6C5CE7', type: 'expense', is_default: true },
  { name: '娱乐', icon: 'game', color: '#A29BFE', type: 'expense', is_default: true },
  { name: '医疗', icon: 'medical', color: '#FD79A8', type: 'expense', is_default: true },
  { name: '教育', icon: 'edu', color: '#00CEC9', type: 'expense', is_default: true },
  { name: '人情', icon: 'gift', color: '#FDCB6E', type: 'expense', is_default: true },
  { name: '日用', icon: 'daily', color: '#74B9FF', type: 'expense', is_default: true },
  { name: '其他', icon: 'other', color: '#B2BEC3', type: 'expense', is_default: true },
];

const DEFAULT_INCOME_CATEGORIES = [
  { name: '工资', icon: 'salary', color: '#00B894', type: 'income', is_default: true },
  { name: '兼职', icon: 'parttime', color: '#55EFC4', type: 'income', is_default: true },
  { name: '投资', icon: 'invest', color: '#81ECEC', type: 'income', is_default: true },
  { name: '退款', icon: 'refund', color: '#DFE6E9', type: 'income', is_default: true },
  { name: '其他', icon: 'other', color: '#B2BEC3', type: 'income', is_default: true },
];

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext();
  const existing = await db.collection('categories')
    .where({ user_id: OPENID }).count();
  if (existing.total > 0) {
    return { initialized: false, message: '分类已存在' };
  }
  const allCategories = [...DEFAULT_EXPENSE_CATEGORIES, ...DEFAULT_INCOME_CATEGORIES]
    .map((c) => ({ ...c, user_id: OPENID, budget_limit: 0, created_at: new Date() }));
  for (const cat of allCategories) {
    await db.collection('categories').add({ data: cat });
  }
  return { initialized: true, count: allCategories.length };
};
```

- [ ] **Step 3: 更新 app.js — 在登录后检查并初始化分类**

在 `autoLogin` 的 success 回调中追加：

```javascript
autoLogin() {
  wx.cloud.callFunction({
    name: 'login',
    success: (res) => {
      this.globalData.openid = res.result.openid;
      // 首次使用，初始化预设分类
      wx.cloud.callFunction({ name: 'initCategories' });
    },
    fail: () => {
      wx.showToast({ title: '登录失败，请重试', icon: 'none' });
    },
  });
},
```

- [ ] **Step 4: Commit**

```
git add cloudfunctions/login/ cloudfunctions/initCategories/ miniprogram/app.js
git commit -m "feat: add login and category initialization cloud functions"
```

---

### Task 3: 数据库集合创建（云开发控制台）

**说明:** 在微信开发者工具「云开发」控制台中手动创建以下集合，或通过云函数创建。

**创建以下 7 个集合：**

| 集合名 | 权限 |
|--------|------|
| `user_profile` | 仅创建者可读写 |
| `categories` | 仅创建者可读写 |
| `bills` | 仅创建者可读写 |
| `deferred_modes` | 仅创建者可读写 |
| `budgets` | 仅创建者可读写 |
| `reports` | 仅创建者可读写 |
| `notifications` | 仅创建者可读写 |

> 对于 agentic worker：此步骤需在微信开发者工具云开发控制台中手动完成，无法代码自动化。

---

### Task 4: 分类管理页面

**Files:**
- Modify: `miniprogram/pages/categories/categories.js`
- Modify: `miniprogram/pages/categories/categories.wxml`
- Modify: `miniprogram/pages/categories/categories.wxss`

- [ ] **Step 1: categories.wxml — 分类列表 UI**

```xml
<view class="container">
  <view class="section">
    <view class="section-header">
      <text class="section-title">支出分类</text>
      <text class="add-btn" bindtap="addCategory" data-type="expense">+ 添加</text>
    </view>
    <view class="category-list">
      <view class="category-item"
        wx:for="{{expenseCategories}}" wx:key="_id"
        hover-class="item-hover">
        <view class="cat-icon" style="background:{{item.color}}">
          <text>{{item.icon}}</text>
        </view>
        <text class="cat-name">{{item.name}}</text>
        <text class="cat-budget" wx:if="{{item.budget_limit > 0}}">
          预算 ¥{{item.budget_limit}}
        </text>
        <view class="cat-actions">
          <text class="edit-btn" bindtap="editCategory" data-id="{{item._id}}">编辑</text>
          <text class="delete-btn"
            wx:if="{{!item.is_default}}"
            bindtap="deleteCategory" data-id="{{item._id}}">删除</text>
        </view>
      </view>
    </view>
  </view>

  <view class="section">
    <view class="section-header">
      <text class="section-title">收入分类</text>
      <text class="add-btn" bindtap="addCategory" data-type="income">+ 添加</text>
    </view>
    <view class="category-list">
      <view class="category-item"
        wx:for="{{incomeCategories}}" wx:key="_id"
        hover-class="item-hover">
        <view class="cat-icon" style="background:{{item.color}}">
          <text>{{item.icon}}</text>
        </view>
        <text class="cat-name">{{item.name}}</text>
        <view class="cat-actions">
          <text class="edit-btn" bindtap="editCategory" data-id="{{item._id}}">编辑</text>
          <text class="delete-btn"
            wx:if="{{!item.is_default}}"
            bindtap="deleteCategory" data-id="{{item._id}}">删除</text>
        </view>
      </view>
    </view>
  </view>

  <!-- 编辑/新增弹窗 -->
  <view class="modal" wx:if="{{showModal}}">
    <view class="modal-content">
      <view class="modal-title">{{editingId ? '编辑分类' : '新增分类'}}</view>
      <input class="modal-input" placeholder="分类名称" value="{{formName}}" bindinput="onNameInput" />
      <input class="modal-input" placeholder="预算上限（元），0 表示不设限"
        value="{{formBudget}}" bindinput="onBudgetInput" type="digit" />
      <view class="modal-btns">
        <button class="btn-cancel" bindtap="closeModal">取消</button>
        <button class="btn-save" bindtap="saveCategory">保存</button>
      </view>
    </view>
  </view>
</view>
```

- [ ] **Step 2: categories.js — 分类管理逻辑**

```javascript
const db = wx.cloud.database();

Page({
  data: {
    expenseCategories: [],
    incomeCategories: [],
    showModal: false,
    editingId: '',
    formName: '',
    formBudget: '',
    formType: 'expense',
  },

  onShow() {
    this.loadCategories();
  },

  async loadCategories() {
    const app = getApp();
    const res = await db.collection('categories')
      .where({ user_id: app.globalData.openid })
      .get();
    const expense = res.data.filter((c) => c.type === 'expense');
    const income = res.data.filter((c) => c.type === 'income');
    this.setData({ expenseCategories: expense, incomeCategories: income });
  },

  addCategory(e) {
    this.setData({
      showModal: true,
      editingId: '',
      formName: '',
      formBudget: '',
      formType: e.currentTarget.dataset.type,
    });
  },

  editCategory(e) {
    const id = e.currentTarget.dataset.id;
    const cat = [...this.data.expenseCategories, ...this.data.incomeCategories]
      .find((c) => c._id === id);
    this.setData({
      showModal: true, editingId: id,
      formName: cat.name,
      formBudget: cat.budget_limit ? (cat.budget_limit / 100).toString() : '',
      formType: cat.type,
    });
  },

  onNameInput(e) { this.setData({ formName: e.detail.value }); },
  onBudgetInput(e) { this.setData({ formBudget: e.detail.value }); },

  async saveCategory() {
    const { editingId, formName, formBudget, formType } = this.data;
    if (!formName.trim()) {
      wx.showToast({ title: '请输入分类名称', icon: 'none' });
      return;
    }
    const app = getApp();
    const budgetLimit = Math.round((parseFloat(formBudget) || 0) * 100);
    if (editingId) {
      await db.collection('categories').doc(editingId).update({
        data: { name: formName.trim(), budget_limit: budgetLimit },
      });
    } else {
      await db.collection('categories').add({
        data: {
          user_id: app.globalData.openid,
          name: formName.trim(),
          icon: 'default',
          color: '#999999',
          type: formType,
          budget_limit: budgetLimit,
          is_default: false,
          created_at: new Date(),
        },
      });
    }
    this.setData({ showModal: false });
    this.loadCategories();
  },

  async deleteCategory(e) {
    const id = e.currentTarget.dataset.id;
    const res = await wx.showModal({
      title: '确认删除',
      content: '删除后该分类下的流水不受影响，但不可恢复',
    });
    if (res.confirm) {
      await db.collection('categories').doc(id).remove();
      this.loadCategories();
    }
  },

  closeModal() { this.setData({ showModal: false }); },
});
```

- [ ] **Step 3: categories.wxss — 分类页样式**

```css
@import "../../app.wxss";

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16rpx;
}
.add-btn { color: var(--primary); font-size: 28rpx; }

.category-item {
  display: flex;
  align-items: center;
  padding: 24rpx 0;
  border-bottom: 1rpx solid var(--border);
}
.cat-icon {
  width: 64rpx;
  height: 64rpx;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-right: 20rpx;
  font-size: 28rpx;
  color: #fff;
}
.cat-name { flex: 1; }
.cat-budget { color: var(--text-hint); font-size: 24rpx; margin-right: 16rpx; }
.cat-actions { display: flex; gap: 16rpx; }
.edit-btn { color: var(--primary); }
.delete-btn { color: var(--danger); }

.modal {
  position: fixed; top: 0; left: 0; right: 0; bottom: 0;
  background: rgba(0,0,0,0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 100;
}
.modal-content {
  background: #fff; border-radius: 16rpx; padding: 40rpx;
  width: 600rpx;
}
.modal-title { font-size: 32rpx; font-weight: 600; margin-bottom: 24rpx; text-align: center; }
.modal-input {
  border: 1rpx solid var(--border); border-radius: 8rpx;
  padding: 16rpx; margin-bottom: 16rpx;
}
.modal-btns { display: flex; gap: 16rpx; margin-top: 24rpx; }
.btn-cancel, .btn-save { flex: 1; border-radius: 8rpx; padding: 12rpx; text-align: center; }
.btn-cancel { background: var(--bg); }
.btn-save { background: var(--primary); color: #fff; }
```

- [ ] **Step 4: Commit**

```
git add miniprogram/pages/categories/
git commit -m "feat: add category management page with CRUD"
```

---

### Task 5: 延迟消费方式管理页

**Files:**
- Modify: `miniprogram/pages/deferred-modes/deferred-modes.js`
- Modify: `miniprogram/pages/deferred-modes/deferred-modes.wxml`
- Modify: `miniprogram/pages/deferred-modes/deferred-modes.wxss`

- [ ] **Step 1: deferred-modes.wxml**

```xml
<view class="container">
  <view class="card info-card">
    <text class="info-text">延迟消费指花呗、美团月付等先享后付的消费方式。设置后可追踪待还金额和还款提醒。</text>
  </view>

  <view class="mode-list">
    <view class="mode-item" wx:for="{{modes}}" wx:key="_id">
      <view class="mode-info">
        <text class="mode-name">{{item.name}}</text>
        <text class="mode-date">每月 {{item.repayment_day}} 号还款</text>
        <text class="mode-threshold" wx:if="{{item.alert_threshold > 0}}">
          警告阈值 ¥{{item.alert_threshold}}
        </text>
      </view>
      <view class="mode-actions">
        <text class="edit-btn" bindtap="editMode" data-id="{{item._id}}">编辑</text>
        <text class="delete-btn" bindtap="deleteMode" data-id="{{item._id}}">删除</text>
      </view>
    </view>

    <view class="empty" wx:if="{{modes.length === 0}}">
      <text class="empty-text">暂未添加延迟消费方式</text>
    </view>
  </view>

  <button class="add-btn-fixed" bindtap="showAddModal">+ 添加延迟消费方式</button>

  <view class="modal" wx:if="{{showModal}}">
    <view class="modal-content">
      <view class="modal-title">{{editingId ? '编辑' : '新增'}}延迟消费方式</view>
      <view class="form-item">
        <text class="label">名称</text>
        <input class="input" placeholder="如：花呗、美团月付" value="{{formName}}" bindinput="onNameInput" />
      </view>
      <view class="form-item">
        <text class="label">每月还款日</text>
        <picker mode="selector" range="{{dayOptions}}" value="{{formDayIndex}}" bindchange="onDayChange">
          <view class="picker">{{formDay || '请选择'}}号</view>
        </picker>
      </view>
      <view class="form-item">
        <text class="label">警告阈值（元）</text>
        <input class="input" placeholder="超过此金额提醒" value="{{formThreshold}}" bindinput="onThresholdInput" type="digit" />
      </view>
      <view class="modal-btns">
        <button class="btn-cancel" bindtap="closeModal">取消</button>
        <button class="btn-save" bindtap="saveMode">保存</button>
      </view>
    </view>
  </view>
</view>
```

- [ ] **Step 2: deferred-modes.js**

```javascript
const db = wx.cloud.database();

Page({
  data: {
    modes: [],
    showModal: false,
    editingId: '',
    formName: '',
    formDay: '',
    formDayIndex: 0,
    formThreshold: '',
    dayOptions: Array.from({ length: 28 }, (_, i) => String(i + 1)),
  },

  onShow() { this.loadModes(); },

  async loadModes() {
    const app = getApp();
    const res = await db.collection('deferred_modes')
      .where({ user_id: app.globalData.openid }).get();
    this.setData({ modes: res.data });
  },

  showAddModal() {
    this.setData({
      showModal: true, editingId: '',
      formName: '', formDay: '', formDayIndex: 0, formThreshold: '',
    });
  },

  editMode(e) {
    const m = this.data.modes.find((x) => x._id === e.currentTarget.dataset.id);
    this.setData({
      showModal: true, editingId: m._id,
      formName: m.name, formDay: String(m.repayment_day),
      formDayIndex: m.repayment_day - 1,
      formThreshold: m.alert_threshold ? (m.alert_threshold / 100).toString() : '',
    });
  },

  onNameInput(e) { this.setData({ formName: e.detail.value }); },
  onThresholdInput(e) { this.setData({ formThreshold: e.detail.value }); },
  onDayChange(e) {
    this.setData({
      formDayIndex: parseInt(e.detail.value),
      formDay: this.data.dayOptions[e.detail.value],
    });
  },

  async saveMode() {
    const { editingId, formName, formDay, formThreshold } = this.data;
    if (!formName.trim() || !formDay) {
      wx.showToast({ title: '请完整填写信息', icon: 'none' });
      return;
    }
    const app = getApp();
    const data = {
      name: formName.trim(),
      repayment_day: parseInt(formDay),
      alert_threshold: Math.round((parseFloat(formThreshold) || 0) * 100),
    };
    if (editingId) {
      await db.collection('deferred_modes').doc(editingId).update({ data });
    } else {
      await db.collection('deferred_modes').add({
        data: { ...data, user_id: app.globalData.openid, created_at: new Date() },
      });
    }
    this.setData({ showModal: false });
    this.loadModes();
  },

  async deleteMode(e) {
    const res = await wx.showModal({ title: '确认删除', content: '删除后不可恢复' });
    if (res.confirm) {
      await db.collection('deferred_modes').doc(e.currentTarget.dataset.id).remove();
      this.loadModes();
    }
  },

  closeModal() { this.setData({ showModal: false }); },
});
```

- [ ] **Step 3: deferred-modes.wxss**

```css
@import "../../app.wxss";

.info-card { background: #E8F5E9; }
.info-text { font-size: 24rpx; color: var(--text-secondary); line-height: 1.6; }

.mode-item {
  display: flex; align-items: center; padding: 24rpx;
  background: var(--card-bg); border-radius: 16rpx; margin-bottom: 16rpx;
}
.mode-info { flex: 1; }
.mode-name { font-size: 30rpx; font-weight: 500; }
.mode-date { font-size: 24rpx; color: var(--text-hint); display: block; margin-top: 4rpx; }
.mode-threshold { font-size: 24rpx; color: var(--warning); display: block; margin-top: 4rpx; }
.mode-actions { display: flex; gap: 16rpx; }
.edit-btn { color: var(--primary); }
.delete-btn { color: var(--danger); }

.add-btn-fixed {
  position: fixed; bottom: 40rpx; left: 40rpx; right: 40rpx;
  background: var(--primary); color: #fff; border-radius: 48rpx;
}

.modal {
  position: fixed; top: 0; left: 0; right: 0; bottom: 0;
  background: rgba(0,0,0,0.5); display: flex;
  align-items: center; justify-content: center; z-index: 100;
}
.modal-content { background: #fff; border-radius: 16rpx; padding: 40rpx; width: 600rpx; }
.modal-title { font-size: 32rpx; font-weight: 600; margin-bottom: 24rpx; text-align: center; }
.form-item { margin-bottom: 20rpx; }
.label { display: block; margin-bottom: 8rpx; font-size: 28rpx; color: var(--text-secondary); }
.input { border: 1rpx solid var(--border); border-radius: 8rpx; padding: 16rpx; }
.picker { border: 1rpx solid var(--border); border-radius: 8rpx; padding: 16rpx; color: var(--text-hint); }
.modal-btns { display: flex; gap: 16rpx; margin-top: 24rpx; }
.btn-cancel, .btn-save { flex: 1; border-radius: 8rpx; padding: 12rpx; text-align: center; }
.btn-cancel { background: var(--bg); }
.btn-save { background: var(--primary); color: #fff; }
```

- [ ] **Step 4: Commit**

```
git add miniprogram/pages/deferred-modes/
git commit -m "feat: add deferred payment mode management page"
```

---

### Task 6: AI 解析云函数（aiParse）

**Files:**
- Create: `cloudfunctions/aiParse/index.js`
- Create: `cloudfunctions/aiParse/package.json`

这是项目的核心 AI 能力，负责将自然语言或语音识别结果解析为账单信息。

- [ ] **Step 1: aiParse/package.json**

```json
{
  "name": "aiParse",
  "version": "1.0.0",
  "main": "index.js",
  "dependencies": {
    "wx-server-sdk": "latest"
  }
}
```

- [ ] **Step 2: aiParse/index.js**

```javascript
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

const DEEPSEEK_API_URL = 'https://api.deepseek.com/v1/chat/completions';
const DEEPSEEK_API_KEY = process.env.DEEPSEEK_API_KEY;

async function callDeepSeek(messages, maxTokens = 200) {
  const response = await fetch(DEEPSEEK_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${DEEPSEEK_API_KEY}`,
    },
    body: JSON.stringify({
      model: 'deepseek-chat',
      messages,
      max_tokens: maxTokens,
      temperature: 0.1,
    }),
  });

  if (!response.ok) {
    throw new Error(`DeepSeek API error: ${response.status}`);
  }

  const data = await response.json();
  return data.choices[0].message.content;
}

exports.main = async (event, context) => {
  const { input, type = 'text' } = event; // type: 'text' or 'voice'
  const { OPENID } = cloud.getWXContext();

  if (!input || !input.trim()) {
    return { success: false, error: '输入为空' };
  }

  try {
    // 获取用户分类列表用于匹配
    const cats = await db.collection('categories')
      .where({ user_id: OPENID }).get();
    const categoryNames = cats.data.map((c) => `${c.name}(${c.type})`).join('、');

    const today = new Date();
    const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

    const prompt = `你是一个记账助手。从用户输入中提取金额、分类、日期和备注。

用户已有分类：${categoryNames}

当前日期：${todayStr}

请从以下输入中提取信息，返回严格 JSON 格式（不要包含 markdown 标记）：
{
  "amount": 数字（单位元，如 30.5），
  "category": "匹配的分类名" 或 "其他",
  "date": "YYYY-MM-DD 格式，如果用户提到相对日期请推算，未提及默认为今天",
  "remark": "备注" 或 ""
}

如果金额完全无法识别，amount 设为 null。

输入：${input}`;

    const result = await callDeepSeek([
      { role: 'system', content: '你是一个精准的记账数据提取助手。只返回 JSON，不返回其他内容。' },
      { role: 'user', content: prompt },
    ]);

    // 清理可能的 markdown 包裹
    const jsonStr = result.replace(/```json\n?/g, '').replace(/```/g, '').trim();
    const parsed = JSON.parse(jsonStr);

    if (parsed.amount === null || parsed.amount === undefined) {
      return { success: false, error: '未能识别金额，请手动录入' };
    }

    // 金额转为分
    parsed.amount = Math.round(parsed.amount * 100);

    // 匹配分类 ID
    const matchedCat = cats.data.find(
      (c) => c.name === parsed.category && c.type === 'expense'
    );
    parsed.category_id = matchedCat ? matchedCat._id : null;
    parsed.matched_category = parsed.category;

    return { success: true, data: parsed };
  } catch (err) {
    if (err instanceof SyntaxError) {
      return { success: false, error: 'AI 解析结果异常，请手动录入' };
    }
    return { success: false, error: 'AI 服务暂不可用，请手动录入' };
  }
};
```

- [ ] **Step 3: 在云开发控制台配置环境变量 `DEEPSEEK_API_KEY`**

> 在微信开发者工具「云开发」→「云函数」→「aiParse」→「环境变量」中添加。

- [ ] **Step 4: Commit**

```
git add cloudfunctions/aiParse/
git commit -m "feat: add AI parse cloud function with DeepSeek integration"
```

---

### Task 7: 记账页面

**Files:**
- Modify: `miniprogram/pages/record/record.js`
- Modify: `miniprogram/pages/record/record.wxml`
- Modify: `miniprogram/pages/record/record.wxss`

- [ ] **Step 1: record.wxml — 三种录入模式切换**

```xml
<view class="container">
  <!-- 录入模式切换 -->
  <view class="mode-tabs">
    <view class="tab {{mode === 'ai' ? 'active' : ''}}" bindtap="switchMode" data-mode="ai">
      AI识别
    </view>
    <view class="tab {{mode === 'voice' ? 'active' : ''}}" bindtap="switchMode" data-mode="voice">
      语音
    </view>
    <view class="tab {{mode === 'manual' ? 'active' : ''}}" bindtap="switchMode" data-mode="manual">
      手动
    </view>
  </view>

  <!-- AI 文本模式 -->
  <view class="mode-panel" wx:if="{{mode === 'ai'}}">
    <textarea class="ai-input" placeholder="说说你的消费，如：今天打车花了30元"
      value="{{aiText}}" bindinput="onAiTextInput" auto-height />
    <button class="submit-btn" bindtap="parseAiText"
      loading="{{parsing}}" disabled="{{!aiText || parsing}}">
      {{parsing ? '识别中...' : '识别并记账'}}
    </button>
    <view class="ai-examples">
      <text class="example-hint">试试这些：</text>
      <text class="example" bindtap="useExample">今天午饭花了28</text>
      <text class="example" bindtap="useExample">昨天买衣服花了299</text>
      <text class="example" bindtap="useExample">充了100话费</text>
    </view>
  </view>

  <!-- 语音模式 -->
  <view class="mode-panel" wx:if="{{mode === 'voice'}}">
    <view class="voice-area">
      <view class="voice-btn {{recording ? 'recording' : ''}}"
        bindtouchstart="startRecord" bindtouchend="stopRecord">
        <text>{{recording ? '松开结束' : '按住说话'}}</text>
      </view>
      <text class="voice-status" wx:if="{{voiceText}}">识别结果：{{voiceText}}</text>
    </view>
    <button class="submit-btn" bindtap="parseVoiceText"
      loading="{{parsing}}" disabled="{{!voiceText || parsing}}">
      {{parsing ? '识别中...' : '确认并记账'}}
    </button>
  </view>

  <!-- 手动模式 -->
  <view class="mode-panel" wx:if="{{mode === 'manual'}}">
    <view class="form-group">
      <text class="form-label">金额</text>
      <input class="form-input" placeholder="0.00" value="{{formAmount}}"
        bindinput="onAmountInput" type="digit" focus="{{mode === 'manual'}}" />
    </view>
    <view class="form-group">
      <text class="form-label">分类</text>
      <picker mode="selector" range="{{categoryNames}}" value="{{categoryIndex}}"
        bindchange="onCategoryChange">
        <view class="picker">{{categoryNames[categoryIndex] || '请选择'}}</view>
      </picker>
    </view>
    <view class="form-group">
      <text class="form-label">日期</text>
      <picker mode="date" value="{{formDate}}" bindchange="onDateChange">
        <view class="picker">{{formDate || '今天'}}</view>
      </picker>
    </view>
    <view class="form-group">
      <text class="form-label">备注</text>
      <input class="form-input" placeholder="可选" value="{{formRemark}}"
        bindinput="onRemarkInput" />
    </view>
    <view class="form-group">
      <text class="form-label">类型</text>
      <view class="type-switch">
        <view class="type-btn {{isExpense ? 'active expense' : ''}}"
          bindtap="setType" data-type="expense">支出</view>
        <view class="type-btn {{!isExpense ? 'active income' : ''}}"
          bindtap="setType" data-type="income">收入</view>
      </view>
    </view>
  </view>

  <!-- 消费类型选择（三种模式共用） -->
  <view class="consume-type-section">
    <text class="section-label">消费类型</text>
    <view class="consume-type-options">
      <view class="consume-type {{consumeType === 'instant' ? 'selected' : ''}}"
        bindtap="setConsumeType" data-type="instant">
        <text>即时消费</text>
      </view>
      <view class="consume-type {{consumeType === 'deferred' ? 'selected' : ''}}"
        bindtap="setConsumeType" data-type="deferred">
        <text>延迟消费</text>
      </view>
    </view>
    <picker wx:if="{{consumeType === 'deferred'}}"
      mode="selector" range="{{deferredModeNames}}" value="{{deferredModeIndex}}"
      bindchange="onDeferredModeChange">
      <view class="picker">选择方式：{{deferredModeNames[deferredModeIndex] || '请选择'}}</view>
    </picker>
  </view>

  <button class="main-submit-btn" bindtap="submitBill"
    disabled="{{submitting}}" loading="{{submitting}}">
    确认记账
  </button>
</view>
```

- [ ] **Step 2: record.js — 记账页面完整逻辑**

```javascript
const db = wx.cloud.database();
const { yuanToCents, centsToYuan } = require('../../utils/format');
const { calcStreak } = require('../../utils/streak');

Page({
  data: {
    mode: 'ai',
    parsing: false,
    submitting: false,
    // AI 文本
    aiText: '',
    // 语音
    recording: false,
    voiceText: '',
    // 手动表单
    formAmount: '', formDate: '', formRemark: '',
    isExpense: true,
    // 分类
    categoryNames: [], categories: [],
    categoryIndex: 0,
    // 解析结果暂存
    parsedData: null,
    // 消费类型
    consumeType: 'instant',
    deferredModeNames: [], deferredModes: [],
    deferredModeIndex: 0,
    // 录音管理器
    recorderManager: null,
  },

  onLoad() {
    this.setData({
      recorderManager: wx.getRecorderManager(),
    });
    this.setupRecorder();
    this.setData({ formDate: this.todayStr() });
  },

  onShow() {
    this.loadCategories();
    this.loadDeferredModes();
  },

  setupRecorder() {
    const rm = this.data.recorderManager;
    rm.onStop((res) => {
      // 上传录音文件到云存储，然后调用 AI 解析
      this.setData({ recording: false });
      if (res.duration < 500) {
        wx.showToast({ title: '录音时间太短', icon: 'none' });
        return;
      }
      // 实际上传到云存储
      const cloudPath = `voice/${getApp().globalData.openid}_${Date.now()}.mp3`;
      wx.cloud.uploadFile({
        cloudPath,
        filePath: res.tempFilePath,
        success: (uploadRes) => {
          // 用云函数获取临时 URL，传给 DeepSeek
          // 简化处理：前端直接显示录音成功，引导用户重试文本输入
          // 语音识别需要额外的 STT 服务或 DeepSeek 支持音频
          wx.showToast({ title: '语音功能将在后续版本支持', icon: 'none' });
        },
      });
    });
  },

  startRecord() {
    this.setData({ recording: true });
    this.data.recorderManager.start({
      duration: 60000,
      sampleRate: 16000,
      numberOfChannels: 1,
      encodeBitRate: 48000,
      format: 'mp3',
    });
  },

  stopRecord() {
    this.data.recorderManager.stop();
  },

  async loadCategories() {
    const app = getApp();
    const res = await db.collection('categories')
      .where({ user_id: app.globalData.openid, type: 'expense' }).get();
    this.setData({
      categories: res.data,
      categoryNames: res.data.map((c) => c.name),
    });
  },

  async loadDeferredModes() {
    const app = getApp();
    const res = await db.collection('deferred_modes')
      .where({ user_id: app.globalData.openid }).get();
    this.setData({
      deferredModes: res.data,
      deferredModeNames: res.data.map((m) => m.name),
    });
  },

  switchMode(e) { this.setData({ mode: e.currentTarget.dataset.mode }); },

  // AI 文本解析
  onAiTextInput(e) { this.setData({ aiText: e.detail.value }); },

  useExample(e) {
    this.setData({ aiText: e.currentTarget.dataset.text });
  },

  async parseAiText() {
    this.setData({ parsing: true });
    try {
      const res = await wx.cloud.callFunction({
        name: 'aiParse',
        data: { input: this.data.aiText, type: 'text' },
      });
      if (res.result.success) {
        this.setData({ parsedData: res.result.data });
        wx.showToast({ title: '识别成功，请确认', icon: 'success' });
      } else {
        wx.showToast({ title: res.result.error, icon: 'none' });
        this.setData({ mode: 'manual' });
      }
    } catch {
      wx.showToast({ title: 'AI 服务暂不可用，请手动录入', icon: 'none' });
      this.setData({ mode: 'manual' });
    }
    this.setData({ parsing: false });
  },

  // 语音解析（同 AI 文本，输入源不同）
  async parseVoiceText() {
    this.setData({ parsing: true });
    try {
      const res = await wx.cloud.callFunction({
        name: 'aiParse',
        data: { input: this.data.voiceText, type: 'text' },
      });
      if (res.result.success) {
        this.setData({ parsedData: res.result.data });
      } else {
        wx.showToast({ title: res.result.error, icon: 'none' });
        this.setData({ mode: 'manual' });
      }
    } catch {
      wx.showToast({ title: 'AI 服务暂不可用', icon: 'none' });
      this.setData({ mode: 'manual' });
    }
    this.setData({ parsing: false });
  },

  // 手动表单
  onAmountInput(e) { this.setData({ formAmount: e.detail.value }); },
  onRemarkInput(e) { this.setData({ formRemark: e.detail.value }); },
  onDateChange(e) { this.setData({ formDate: e.detail.value }); },
  onCategoryChange(e) {
    this.setData({ categoryIndex: parseInt(e.detail.value) });
  },
  setType(e) {
    this.setData({ isExpense: e.currentTarget.dataset.type === 'expense' });
  },

  // 消费类型
  setConsumeType(e) { this.setData({ consumeType: e.currentTarget.dataset.type }); },
  onDeferredModeChange(e) {
    this.setData({ deferredModeIndex: parseInt(e.detail.value) });
  },

  // 提交记账
  async submitBill() {
    const { mode, parsedData, formAmount, formRemark, formDate,
            categories, categoryIndex, isExpense,
            consumeType, deferredModes, deferredModeIndex } = this.data;
    const app = getApp();

    let amount, categoryId, dateStr;

    if (mode === 'manual') {
      if (!formAmount || parseFloat(formAmount) <= 0) {
        wx.showToast({ title: '请输入有效金额', icon: 'none' });
        return;
      }
      if (parseFloat(formAmount) > 100000) {
        const confirm = await wx.showModal({
          title: '确认', content: '金额较大，确认无误吗？',
        });
        if (!confirm.confirm) return;
      }
      amount = yuanToCents(formAmount);
      categoryId = categories[categoryIndex]?._id;
      dateStr = formDate;
    } else {
      if (!parsedData) {
        wx.showToast({ title: '请先进行 AI 识别', icon: 'none' });
        return;
      }
      amount = parsedData.amount;
      categoryId = parsedData.category_id || categories[categoryIndex]?._id;
      dateStr = parsedData.date || this.todayStr();
    }

    const recordData = {
      user_id: app.globalData.openid,
      amount,
      category_id: categoryId,
      date: new Date(dateStr),
      remark: mode === 'manual' ? formRemark : (parsedData?.remark || ''),
      is_expense: isExpense,
      deferred_mode_id: consumeType === 'deferred'
        ? deferredModes[deferredModeIndex]?._id || ''
        : '',
      created_at: new Date(),
      updated_at: new Date(),
    };

    this.setData({ submitting: true });
    try {
      await db.collection('bills').add({ data: recordData });

      // 更新连续记账天数
      const profileRes = await db.collection('user_profile')
        .where({ user_id: app.globalData.openid }).get();
      if (profileRes.data.length > 0) {
        const profile = profileRes.data[0];
        const streak = calcStreak(profile.last_record_date, profile.streak_days);
        await db.collection('user_profile').doc(profile._id).update({
          data: {
            streak_days: streak.streakDays,
            last_record_date: streak.lastRecordDate,
          },
        });
      }

      // 检查预算阈值
      await this.checkBudgetThreshold();

      wx.showToast({ title: '记账成功', icon: 'success' });
      // 重置状态
      this.setData({
        aiText: '', voiceText: '', formAmount: '', formRemark: '', parsedData: null,
      });
    } catch (err) {
      wx.showToast({ title: '记账失败，请重试', icon: 'none' });
    }
    this.setData({ submitting: false });
  },

  async checkBudgetThreshold() {
    const app = getApp();
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);

    const billsRes = await db.collection('bills')
      .where({
        user_id: app.globalData.openid,
        is_expense: true,
        date: db.command.gte(start).and(db.command.lte(end)),
      }).get();

    const totalExpense = billsRes.data.reduce((sum, b) => sum + b.amount, 0);

    const budgetRes = await db.collection('budgets')
      .where({
        user_id: app.globalData.openid,
        month: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`,
      }).get();

    if (budgetRes.data.length > 0 && budgetRes.data[0].total_budget > 0) {
      const ratio = totalExpense / budgetRes.data[0].total_budget;
      if (ratio >= 1) {
        await db.collection('notifications').add({
          data: {
            user_id: app.globalData.openid,
            type: 'budget_alert',
            title: '预算超支',
            content: `本月支出已超出总预算，请留意`,
            is_read: false,
            created_at: new Date(),
          },
        });
      } else if (ratio >= 0.8) {
        await db.collection('notifications').add({
          data: {
            user_id: app.globalData.openid,
            type: 'budget_alert',
            title: '预算预警',
            content: `本月支出已达总预算的 ${Math.round(ratio * 100)}%，剩余 ${((1 - ratio) * 100).toFixed(0)}%`,
            is_read: false,
            created_at: new Date(),
          },
        });
      }
    }
  },

  todayStr() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  },
});
```

- [ ] **Step 3: record.wxss**

```css
@import "../../app.wxss";

.mode-tabs {
  display: flex; background: var(--card-bg); border-radius: 48rpx;
  padding: 4rpx; margin-bottom: 24rpx;
}
.tab {
  flex: 1; text-align: center; padding: 16rpx 0;
  border-radius: 48rpx; font-size: 28rpx; color: var(--text-secondary);
}
.tab.active { background: var(--primary); color: #fff; }

.mode-panel { margin-bottom: 24rpx; }

.ai-input {
  background: var(--card-bg); border-radius: 16rpx;
  padding: 24rpx; min-height: 160rpx; width: 100%; box-sizing: border-box;
}

.ai-examples { margin-top: 16rpx; }
.example-hint { font-size: 24rpx; color: var(--text-hint); }
.example {
  display: inline-block; background: #E8F5E9; color: var(--primary);
  padding: 8rpx 16rpx; border-radius: 24rpx; margin-left: 16rpx;
  font-size: 24rpx;
}

.voice-area { display: flex; flex-direction: column; align-items: center; padding: 60rpx 0; }
.voice-btn {
  width: 200rpx; height: 200rpx; border-radius: 50%;
  background: var(--primary); color: #fff; font-size: 32rpx;
  display: flex; align-items: center; justify-content: center;
}
.voice-btn.recording { background: var(--danger); animation: pulse 1s infinite; }
@keyframes pulse { 0%,100% { transform: scale(1); } 50% { transform: scale(1.05); } }
.voice-status { margin-top: 16rpx; color: var(--text-secondary); }

.form-group { margin-bottom: 24rpx; }
.form-label { display: block; margin-bottom: 8rpx; font-size: 28rpx; color: var(--text-secondary); }
.form-input {
  border: 1rpx solid var(--border); border-radius: 8rpx; padding: 16rpx;
  background: var(--card-bg);
}
.picker {
  border: 1rpx solid var(--border); border-radius: 8rpx;
  padding: 16rpx; background: var(--card-bg);
}

.type-switch { display: flex; gap: 16rpx; }
.type-btn {
  flex: 1; text-align: center; padding: 16rpx 0; border-radius: 8rpx;
  background: var(--bg);
}
.type-btn.active.expense { background: #FFEBEE; color: var(--danger); }
.type-btn.active.income { background: #E8F5E9; color: var(--primary); }

.consume-type-section {
  background: var(--card-bg); border-radius: 16rpx; padding: 24rpx; margin-bottom: 24rpx;
}
.section-label { font-size: 28rpx; font-weight: 500; display: block; margin-bottom: 16rpx; }
.consume-type-options { display: flex; gap: 16rpx; margin-bottom: 16rpx; }
.consume-type {
  flex: 1; text-align: center; padding: 16rpx 0; border-radius: 8rpx;
  border: 2rpx solid var(--border);
}
.consume-type.selected { border-color: var(--primary); color: var(--primary); }

.submit-btn, .main-submit-btn {
  background: var(--primary); color: #fff; border-radius: 48rpx;
  padding: 16rpx 0; text-align: center;
}
.main-submit-btn { margin-top: 24rpx; }
```

- [ ] **Step 4: Commit**

```
git add miniprogram/pages/record/
git commit -m "feat: add record page with AI text, voice, and manual entry modes"
```

---

### Task 8: 首页 — 预算进度、流水列表、连续天数

**Files:**
- Modify: `miniprogram/pages/index/index.js`
- Modify: `miniprogram/pages/index/index.wxml`
- Modify: `miniprogram/pages/index/index.wxss`

- [ ] **Step 1: index.wxml**

```xml
<view class="container">
  <!-- 连续记账天数 -->
  <view class="streak-card card" wx:if="{{streakDays > 0}}">
    <text class="streak-icon">🔥</text>
    <text class="streak-text">已连续记账 <text class="streak-num">{{streakDays}}</text> 天</text>
  </view>

  <!-- 本月概览 -->
  <view class="overview card">
    <view class="overview-row">
      <view class="overview-item">
        <text class="ov-label">本月支出</text>
        <text class="ov-value expense">{{formatMoney(monthExpense)}}</text>
      </view>
      <view class="overview-item">
        <text class="ov-label">本月收入</text>
        <text class="ov-value income">{{formatMoney(monthIncome)}}</text>
      </view>
      <view class="overview-item">
        <text class="ov-label">结余</text>
        <text class="ov-value">{{formatMoney(monthIncome - monthExpense)}}</text>
      </view>
    </view>
  </view>

  <!-- 总预算进度 -->
  <view class="budget-card card" wx:if="{{totalBudget > 0}}">
    <view class="budget-header">
      <text class="budget-title">月度预算</text>
      <text class="budget-amount">{{formatMoney(monthExpense)}} / {{formatMoney(totalBudget)}}</text>
    </view>
    <view class="progress-bar">
      <view class="progress-fill {{budgetPercent >= 80 ? (budgetPercent >= 100 ? 'over' : 'warn') : ''}}"
        style="width:{{budgetPercent > 100 ? 100 : budgetPercent}}%"></view>
    </view>
    <text class="budget-remain">
      {{budgetPercent >= 100 ? '已超支' : '剩余 ' + formatMoney(totalBudget - monthExpense)}}
    </text>
  </view>

  <!-- 分类预算进展 -->
  <view class="category-budgets card" wx:if="{{categoryBudgets.length > 0}}">
    <text class="section-title">分类预算</text>
    <view class="cat-budget-item" wx:for="{{categoryBudgets}}" wx:key="_id">
      <view class="cat-budget-header">
        <text class="cat-budget-name">{{item.name}}</text>
        <text class="cat-budget-amount">
          {{formatMoney(item.spent)}} / {{formatMoney(item.limit)}}
        </text>
      </view>
      <view class="progress-bar small">
        <view class="progress-fill {{item.percent >= 80 ? (item.percent >= 100 ? 'over' : 'warn') : ''}}"
          style="width:{{item.percent > 100 ? 100 : item.percent}}%"></view>
      </view>
    </view>
  </view>

  <!-- 近期流水 -->
  <view class="recent-bills card">
    <view class="section-header">
      <text class="section-title">近期流水</text>
      <text class="view-all" bindtap="viewAllBills">全部</text>
    </view>
    <view class="bill-item" wx:for="{{recentBills}}" wx:key="_id">
      <view class="bill-left">
        <text class="bill-category">{{item.categoryName}}</text>
        <text class="bill-remark" wx:if="{{item.remark}}">{{item.remark}}</text>
      </view>
      <view class="bill-right">
        <text class="bill-amount {{item.is_expense ? 'expense' : 'income'}}">
          {{item.is_expense ? '-' : '+'}}{{formatMoney(item.amount)}}
        </text>
        <text class="bill-date">{{item.dateStr}}</text>
      </view>
    </view>
    <view class="empty" wx:if="{{recentBills.length === 0}}">
      <text class="empty-text">暂无记账记录</text>
    </view>
  </view>

  <!-- 通知红点入口 -->
  <view class="notification-entry" bindtap="goNotifications" wx:if="{{unreadCount > 0}}">
    <text class="badge">{{unreadCount}}</text>
    <text>条新通知</text>
    <text class="arrow">></text>
  </view>
</view>
```

- [ ] **Step 2: index.js — 首页数据加载**

```javascript
const { formatMoney, getMonthRange } = require('../../utils/format');
const db = wx.cloud.database();

Page({
  data: {
    streakDays: 0,
    monthExpense: 0,
    monthIncome: 0,
    totalBudget: 0,
    budgetPercent: 0,
    categoryBudgets: [],
    recentBills: [],
    unreadCount: 0,
    formatMoney,
  },

  onShow() {
    this.loadAll();
  },

  async loadAll() {
    const app = getApp();
    const now = new Date();
    const { start, end } = getMonthRange(now.getFullYear(), now.getMonth() + 1);

    // 并行加载
    await Promise.all([
      this.loadProfile(),
      this.loadMonthStats(start, end),
      this.loadBudget(now),
      this.loadCategoryBudgets(start, end, now),
      this.loadRecentBills(),
      this.loadUnreadCount(),
    ]);
  },

  async loadProfile() {
    const app = getApp();
    const res = await db.collection('user_profile')
      .where({ user_id: app.globalData.openid }).get();
    if (res.data.length > 0) {
      this.setData({ streakDays: res.data[0].streak_days || 0 });
    }
  },

  async loadMonthStats(start, end) {
    const app = getApp();
    const res = await db.collection('bills')
      .where({
        user_id: app.globalData.openid,
        date: db.command.gte(start).and(db.command.lte(end)),
      }).get();
    const expense = res.data.filter((b) => b.is_expense).reduce((s, b) => s + b.amount, 0);
    const income = res.data.filter((b) => !b.is_expense).reduce((s, b) => s + b.amount, 0);
    this.setData({ monthExpense: expense, monthIncome: income });
  },

  async loadBudget(now) {
    const app = getApp();
    const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const res = await db.collection('budgets')
      .where({ user_id: app.globalData.openid, month }).get();
    if (res.data.length > 0) {
      const totalBudget = res.data[0].total_budget;
      const pct = totalBudget > 0
        ? Math.round((this.data.monthExpense / totalBudget) * 100) : 0;
      this.setData({ totalBudget, budgetPercent: pct });
    }
  },

  async loadCategoryBudgets(start, end, now) {
    const app = getApp();
    const cats = await db.collection('categories')
      .where({ user_id: app.globalData.openid, type: 'expense', budget_limit: db.command.gt(0) })
      .get();

    const bills = await db.collection('bills')
      .where({
        user_id: app.globalData.openid,
        is_expense: true,
        date: db.command.gte(start).and(db.command.lte(end)),
      }).get();

    const catBudgets = cats.data.map((cat) => {
      const spent = bills.data
        .filter((b) => b.category_id === cat._id)
        .reduce((s, b) => s + b.amount, 0);
      return {
        _id: cat._id,
        name: cat.name,
        limit: cat.budget_limit,
        spent,
        percent: cat.budget_limit > 0 ? Math.round((spent / cat.budget_limit) * 100) : 0,
      };
    });
    this.setData({ categoryBudgets: catBudgets });
  },

  async loadRecentBills() {
    const app = getApp();
    const res = await db.collection('bills')
      .where({ user_id: app.globalData.openid })
      .orderBy('created_at', 'desc').limit(10).get();

    const catRes = await db.collection('categories')
      .where({ user_id: app.globalData.openid }).get();
    const catMap = {};
    catRes.data.forEach((c) => { catMap[c._id] = c.name; });

    const bills = res.data.map((b) => ({
      ...b,
      categoryName: catMap[b.category_id] || '未知',
      dateStr: new Date(b.date).toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' }),
    }));
    this.setData({ recentBills: bills });
  },

  async loadUnreadCount() {
    const app = getApp();
    const res = await db.collection('notifications')
      .where({ user_id: app.globalData.openid, is_read: false }).count();
    this.setData({ unreadCount: res.total });
  },

  goNotifications() {
    wx.switchTab({ url: '/pages/notifications/notifications' });
  },

  viewAllBills() {
    // 暂无全部流水列表页 v1，后续迭代
  },

  onPullDownRefresh() {
    this.loadAll().then(() => wx.stopPullDownRefresh());
  },
});
```

- [ ] **Step 3: index.wxss — 首页样式**

```css
@import "../../app.wxss";

.streak-card {
  background: linear-gradient(135deg, #FFF3E0, #FFE0B2);
  text-align: center; padding: 20rpx;
}
.streak-icon { font-size: 36rpx; }
.streak-text { font-size: 28rpx; color: #E65100; }
.streak-num { font-size: 40rpx; font-weight: 700; }

.overview-row { display: flex; justify-content: space-around; }
.overview-item { text-align: center; }
.ov-label { font-size: 24rpx; color: var(--text-hint); }
.ov-value { font-size: 36rpx; font-weight: 700; display: block; margin-top: 8rpx; }
.ov-value.expense { color: var(--danger); }
.ov-value.income { color: var(--primary); }

.budget-header {
  display: flex; justify-content: space-between; margin-bottom: 12rpx;
}
.budget-title { font-weight: 500; }
.budget-amount { color: var(--text-secondary); }

.progress-bar {
  height: 16rpx; background: #E8E8E8; border-radius: 8rpx; overflow: hidden;
}
.progress-bar.small { height: 12rpx; }
.progress-fill {
  height: 100%; background: var(--primary); border-radius: 8rpx; transition: width 0.3s;
}
.progress-fill.warn { background: var(--warning); }
.progress-fill.over { background: var(--danger); }
.budget-remain { font-size: 24rpx; color: var(--text-hint); margin-top: 8rpx; display: block; }

.cat-budget-item { margin-bottom: 16rpx; }
.cat-budget-header {
  display: flex; justify-content: space-between; margin-bottom: 6rpx; font-size: 26rpx;
}
.cat-budget-name { color: var(--text-secondary); }

.section-header {
  display: flex; justify-content: space-between; align-items: center; margin-bottom: 16rpx;
}
.view-all { color: var(--primary); font-size: 26rpx; }

.bill-item { display: flex; justify-content: space-between; padding: 20rpx 0; border-bottom: 1rpx solid var(--border); }
.bill-left { flex: 1; }
.bill-category { font-size: 30rpx; }
.bill-remark { font-size: 24rpx; color: var(--text-hint); display: block; margin-top: 4rpx; }
.bill-right { text-align: right; }
.bill-amount { font-size: 30rpx; font-weight: 500; display: block; }
.bill-amount.expense { color: var(--text-primary); }
.bill-amount.income { color: var(--primary); }
.bill-date { font-size: 22rpx; color: var(--text-hint); }

.empty { text-align: center; padding: 40rpx 0; color: var(--text-hint); }

.notification-entry {
  position: fixed; bottom: 100rpx; left: 40rpx; right: 40rpx;
  background: var(--card-bg); border-radius: 48rpx; padding: 20rpx 32rpx;
  box-shadow: 0 4rpx 20rpx rgba(0,0,0,0.1);
  display: flex; align-items: center; font-size: 28rpx;
}
.badge {
  background: var(--danger); color: #fff; border-radius: 50%;
  width: 40rpx; height: 40rpx; display: flex; align-items: center;
  justify-content: center; font-size: 22rpx; margin-right: 12rpx;
}
.arrow { margin-left: auto; color: var(--text-hint); }
```

- [ ] **Step 4: index.json — 开启下拉刷新**

```json
{
  "usingComponents": {},
  "enablePullDownRefresh": true,
  "navigationBarTitleText": "收支助手"
}
```

- [ ] **Step 5: Commit**

```
git add miniprogram/pages/index/
git commit -m "feat: add home page with budget progress, bill list, and streak"
```

---

### Task 9: 我的页面

**Files:**
- Modify: `miniprogram/pages/profile/profile.js`
- Modify: `miniprogram/pages/profile/profile.wxml`
- Modify: `miniprogram/pages/profile/profile.wxss`

- [ ] **Step 1: profile.wxml — 功能入口列表**

```xml
<view class="container">
  <view class="profile-header card">
    <image class="avatar" src="{{avatarUrl}}" mode="aspectFill" />
    <text class="nickname">{{nickname || '记账用户'}}</text>
  </view>

  <view class="menu-list">
    <view class="menu-item" bindtap="goCategories" hover-class="menu-hover">
      <text class="menu-icon">📂</text>
      <text class="menu-text">分类管理</text>
      <text class="menu-arrow">></text>
    </view>
    <view class="menu-item" bindtap="goDeferredModes" hover-class="menu-hover">
      <text class="menu-icon">💳</text>
      <text class="menu-text">延迟消费管理</text>
      <text class="menu-arrow">></text>
    </view>
    <view class="menu-item" bindtap="goBudget" hover-class="menu-hover">
      <text class="menu-icon">🎯</text>
      <text class="menu-text">预算设置</text>
      <text class="menu-arrow">></text>
    </view>
    <view class="menu-item" bindtap="goNotifications" hover-class="menu-hover">
      <text class="menu-icon">🔔</text>
      <text class="menu-text">通知中心</text>
      <view class="menu-badge" wx:if="{{unreadCount > 0}}">
        <text>{{unreadCount}}</text>
      </view>
      <text class="menu-arrow">></text>
    </view>
  </view>

  <view class="menu-list" style="margin-top:24rpx">
    <view class="menu-item" bindtap="goAbout" hover-class="menu-hover">
      <text class="menu-icon">ℹ️</text>
      <text class="menu-text">关于</text>
      <text class="menu-arrow">></text>
    </view>
  </view>
</view>
```

- [ ] **Step 2: profile.js**

```javascript
Page({
  data: {
    avatarUrl: '',
    nickname: '',
    unreadCount: 0,
  },

  onShow() {
    this.loadUnreadCount();
  },

  async loadUnreadCount() {
    const db = wx.cloud.database();
    const app = getApp();
    const res = await db.collection('notifications')
      .where({ user_id: app.globalData.openid, is_read: false }).count();
    this.setData({ unreadCount: res.total });
  },

  goCategories() { wx.navigateTo({ url: '/pages/categories/categories' }); },
  goDeferredModes() { wx.navigateTo({ url: '/pages/deferred-modes/deferred-modes' }); },
  goBudget() { wx.navigateTo({ url: '/pages/budget/budget' }); },
  goNotifications() { wx.navigateTo({ url: '/pages/notifications/notifications' }); },
  goAbout() { wx.showModal({ title: '收支助手', content: 'v1.0.0\n个人收支管理工具', showCancel: false }); },
});
```

- [ ] **Step 3: profile.wxss**

```css
@import "../../app.wxss";

.profile-header {
  display: flex; align-items: center; padding: 40rpx 24rpx;
}
.avatar { width: 100rpx; height: 100rpx; border-radius: 50%; margin-right: 24rpx; background: var(--bg); }
.nickname { font-size: 34rpx; font-weight: 500; }

.menu-list { background: var(--card-bg); border-radius: 16rpx; }
.menu-item {
  display: flex; align-items: center; padding: 28rpx 24rpx;
  border-bottom: 1rpx solid var(--border);
}
.menu-item:last-child { border-bottom: none; }
.menu-icon { font-size: 32rpx; margin-right: 20rpx; }
.menu-text { flex: 1; font-size: 30rpx; }
.menu-arrow { color: var(--text-hint); margin-left: 12rpx; }
.menu-badge {
  background: var(--danger); border-radius: 50%;
  min-width: 36rpx; height: 36rpx; display: flex;
  align-items: center; justify-content: center;
}
.menu-badge text { color: #fff; font-size: 20rpx; }
```

- [ ] **Step 4: Commit**

```
git add miniprogram/pages/profile/
git commit -m "feat: add profile page with navigation to settings"
```

---

### Task 10: 预算设置页

**Files:**
- Modify: `miniprogram/pages/budget/budget.js`
- Modify: `miniprogram/pages/budget/budget.wxml`
- Modify: `miniprogram/pages/budget/budget.wxss`

- [ ] **Step 1: budget.wxml**

```xml
<view class="container">
  <view class="card">
    <view class="form-item">
      <text class="label">月度总预算（元）</text>
      <input class="input" placeholder="如：5000" value="{{totalBudgetYuan}}"
        bindinput="onTotalBudgetInput" type="digit" />
    </view>
    <button class="save-btn" bindtap="saveTotalBudget">保存总预算</button>
  </view>

  <view class="card">
    <text class="section-title">分类预算</text>
    <text class="hint">设置后，在首页可看到每个分类的预算进度</text>
    <view class="form-item" wx:for="{{categories}}" wx:key="_id">
      <text class="label">{{item.name}}</text>
      <input class="input" placeholder="预算（元），0 表示不限"
        value="{{item.budgetYuan}}" bindinput="onCatBudgetInput"
        data-id="{{item._id}}" data-index="{{index}}" type="digit" />
    </view>
    <button class="save-btn" bindtap="saveCategoryBudgets">保存分类预算</button>
  </view>
</view>
```

- [ ] **Step 2: budget.js**

```javascript
const db = wx.cloud.database();
const { centsToYuan, yuanToCents } = require('../../utils/format');

Page({
  data: {
    totalBudgetYuan: '',
    categories: [],
  },

  onShow() { this.loadData(); },

  async loadData() {
    const app = getApp();
    const now = new Date();
    const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

    const [budgetRes, catRes] = await Promise.all([
      db.collection('budgets').where({ user_id: app.globalData.openid, month }).get(),
      db.collection('categories').where({ user_id: app.globalData.openid, type: 'expense' }).get(),
    ]);

    const totalBudget = budgetRes.data.length > 0 ? budgetRes.data[0].total_budget : 0;
    const categories = catRes.data.map((c) => ({
      ...c,
      budgetYuan: c.budget_limit > 0 ? centsToYuan(c.budget_limit) : '',
    }));

    this.setData({
      totalBudgetYuan: totalBudget > 0 ? centsToYuan(totalBudget) : '',
      categories,
      budgetId: budgetRes.data.length > 0 ? budgetRes.data[0]._id : null,
    });
  },

  onTotalBudgetInput(e) { this.setData({ totalBudgetYuan: e.detail.value }); },

  onCatBudgetInput(e) {
    const { index } = e.currentTarget.dataset;
    const categories = this.data.categories;
    categories[index].budgetYuan = e.detail.value;
    this.setData({ categories });
  },

  async saveTotalBudget() {
    const app = getApp();
    const now = new Date();
    const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const totalBudget = yuanToCents(this.data.totalBudgetYuan || '0');

    if (this.data.budgetId) {
      await db.collection('budgets').doc(this.data.budgetId).update({
        data: { total_budget: totalBudget },
      });
    } else {
      const res = await db.collection('budgets').add({
        data: {
          user_id: app.globalData.openid,
          month,
          total_budget: totalBudget,
          created_at: new Date(),
        },
      });
      this.setData({ budgetId: res._id });
    }
    wx.showToast({ title: '保存成功', icon: 'success' });
  },

  async saveCategoryBudgets() {
    const promises = this.data.categories.map((cat) => {
      const limit = yuanToCents(cat.budgetYuan || '0');
      return db.collection('categories').doc(cat._id).update({
        data: { budget_limit: limit },
      });
    });
    await Promise.all(promises);
    wx.showToast({ title: '保存成功', icon: 'success' });
  },
});
```

- [ ] **Step 3: budget.wxss**

```css
@import "../../app.wxss";

.form-item { margin-bottom: 24rpx; }
.label { display: block; margin-bottom: 8rpx; font-size: 28rpx; }
.input {
  border: 1rpx solid var(--border); border-radius: 8rpx;
  padding: 16rpx; background: var(--card-bg);
}
.hint { font-size: 24rpx; color: var(--text-hint); display: block; margin-bottom: 24rpx; }
.save-btn {
  background: var(--primary); color: #fff; border-radius: 48rpx;
  margin-top: 16rpx;
}
```

- [ ] **Step 4: Commit**

```
git add miniprogram/pages/budget/
git commit -m "feat: add budget settings page"
```

---

### Task 11: 通知列表页

**Files:**
- Modify: `miniprogram/pages/notifications/notifications.js`
- Modify: `miniprogram/pages/notifications/notifications.wxml`
- Modify: `miniprogram/pages/notifications/notifications.wxss`

- [ ] **Step 1: notifications.wxml**

```xml
<view class="container">
  <view class="notification-item card" wx:for="{{notifications}}" wx:key="_id">
    <view class="notif-header">
      <text class="notif-type">{{item.typeText}}</text>
      <text class="notif-time">{{item.timeStr}}</text>
    </view>
    <text class="notif-title {{item.is_read ? 'read' : ''}}">{{item.title}}</text>
    <text class="notif-content">{{item.content}}</text>
  </view>

  <view class="empty" wx:if="{{notifications.length === 0}}">
    <text class="empty-text">暂无通知</text>
  </view>
</view>
```

- [ ] **Step 2: notifications.js**

```javascript
const db = wx.cloud.database();

const TYPE_MAP = {
  repayment: '还款提醒',
  budget_alert: '预算预警',
  report: '报表通知',
  threshold_warning: '额度警告',
};

Page({
  data: { notifications: [] },

  onShow() { this.loadNotifications(); },

  async loadNotifications() {
    const app = getApp();
    // 仅保留 30 天内的通知
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const res = await db.collection('notifications')
      .where({
        user_id: app.globalData.openid,
        created_at: db.command.gte(thirtyDaysAgo),
      })
      .orderBy('created_at', 'desc')
      .get();

    const notifications = res.data.map((n) => ({
      ...n,
      typeText: TYPE_MAP[n.type] || n.type,
      timeStr: this.formatTime(n.created_at),
    }));

    this.setData({ notifications });

    // 标记全部为已读
    const unreadIds = res.data.filter((n) => !n.is_read).map((n) => n._id);
    if (unreadIds.length > 0) {
      const batch = unreadIds.map((id) => db.collection('notifications').doc(id).update({
        data: { is_read: true },
      }));
      await Promise.all(batch);
    }
  },

  formatTime(date) {
    const d = new Date(date);
    const now = new Date();
    const diff = now - d;
    if (diff < 3600000) return `${Math.floor(diff / 60000)}分钟前`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}小时前`;
    return `${d.getMonth() + 1}月${d.getDate()}日`;
  },
});
```

- [ ] **Step 3: notifications.wxss**

```css
@import "../../app.wxss";

.notification-item { margin-bottom: 16rpx; }
.notif-header { display: flex; justify-content: space-between; margin-bottom: 8rpx; }
.notif-type {
  font-size: 22rpx; color: var(--primary);
  background: #E8F5E9; padding: 4rpx 12rpx; border-radius: 4rpx;
}
.notif-time { font-size: 22rpx; color: var(--text-hint); }
.notif-title { font-size: 30rpx; font-weight: 500; display: block; margin-bottom: 4rpx; }
.notif-title.read { color: var(--text-hint); }
.notif-content { font-size: 26rpx; color: var(--text-secondary); }

.empty { text-align: center; padding: 80rpx 0; color: var(--text-hint); }
```

- [ ] **Step 4: Commit**

```
git add miniprogram/pages/notifications/
git commit -m "feat: add notifications list page with auto mark-read"
```

---

### Task 12: 报表生成云函数（generateReport）

**Files:**
- Create: `cloudfunctions/generateReport/index.js`
- Create: `cloudfunctions/generateReport/package.json`

- [ ] **Step 1: generateReport/package.json**

```json
{
  "name": "generateReport",
  "version": "1.0.0",
  "main": "index.js",
  "dependencies": {
    "wx-server-sdk": "latest"
  }
}
```

- [ ] **Step 2: generateReport/index.js**

```javascript
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;

const DEEPSEEK_API_URL = 'https://api.deepseek.com/v1/chat/completions';
const DEEPSEEK_API_KEY = process.env.DEEPSEEK_API_KEY;

function getWeekRange(targetDate) {
  const d = new Date(targetDate);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  const monday = new Date(d.getFullYear(), d.getMonth(), diff);
  monday.setHours(0, 0, 0, 0);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  sunday.setHours(23, 59, 59, 999);
  return { start: monday, end: sunday };
}

async function callDeepSeek(messages) {
  const res = await fetch(DEEPSEEK_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${DEEPSEEK_API_KEY}`,
    },
    body: JSON.stringify({
      model: 'deepseek-chat',
      messages,
      max_tokens: 500,
      temperature: 0.3,
    }),
  });
  const data = await res.json();
  return data.choices[0].message.content;
}

async function generateForUser(openid, reportType, periodStart, periodEnd, label) {
  // 查询本期流水
  const bills = await db.collection('bills')
    .where({
      user_id: openid,
      date: _.gte(periodStart).and(_.lte(periodEnd)),
    }).get();

  const expenses = bills.data.filter((b) => b.is_expense);
  const income = bills.data.filter((b) => !b.is_expense);
  const totalExpense = expenses.reduce((s, b) => s + b.amount, 0);
  const totalIncome = income.reduce((s, b) => s + b.amount, 0);

  // 分类聚合
  const catMap = {};
  const cats = await db.collection('categories').where({ user_id: openid }).get();
  cats.data.forEach((c) => { catMap[c._id] = c.name; });

  const byCategory = {};
  expenses.forEach((b) => {
    const name = catMap[b.category_id] || '其他';
    byCategory[name] = (byCategory[name] || 0) + b.amount;
  });

  const topCategories = Object.entries(byCategory)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name, amount]) => ({ name, amount }));

  // 延迟消费统计
  const deferredBills = expenses.filter((b) => b.deferred_mode_id);
  const deferredTotal = deferredBills.reduce((s, b) => s + b.amount, 0);

  const stats = {
    totalExpense,
    totalIncome,
    billCount: expenses.length,
    topCategories,
    byCategory,
    deferredTotal,
  };

  // 查询上一期报告做对比
  let prevStart, prevEnd;
  if (reportType === 'weekly') {
    prevStart = new Date(periodStart);
    prevStart.setDate(prevStart.getDate() - 7);
    prevEnd = new Date(periodStart);
    prevEnd.setDate(prevEnd.getDate() - 1);
    prevEnd.setHours(23, 59, 59, 999);
  } else {
    prevStart = new Date(periodStart.getFullYear(), periodStart.getMonth() - 1, 1);
    prevEnd = new Date(periodStart.getFullYear(), periodStart.getMonth(), 0, 23, 59, 59, 999);
  }

  const prevBills = await db.collection('bills')
    .where({
      user_id: openid,
      is_expense: true,
      date: _.gte(prevStart).and(_.lte(prevEnd)),
    }).get();
  const prevTotalExpense = prevBills.data.reduce((s, b) => s + b.amount, 0);
  stats.prevTotalExpense = prevTotalExpense;

  // AI 建议
  let aiAdvice = '';
  try {
    const categoryBreakdown = topCategories
      .map((c) => `${c.name}: ¥${(c.amount / 100).toFixed(2)}`)
      .join(', ');

    const prompt = `你是个人财务顾问。基于以下${label}数据给出2-3条简洁有用的消费建议（总共100字以内）：

总支出：¥${(totalExpense / 100).toFixed(2)}
总${reportType === 'weekly' ? '收入' : '收入'}：¥${(totalIncome / 100).toFixed(2)}
同期对比：${prevTotalExpense > 0 ? (prevTotalExpense > totalExpense ? `比上期减少 ${(((prevTotalExpense - totalExpense) / prevTotalExpense) * 100).toFixed(0)}%` : `比上期增加 ${(((totalExpense - prevTotalExpense) / prevTotalExpense) * 100).toFixed(0)}%`) : '无上期数据'}
消费分类：${categoryBreakdown}
${deferredTotal > 0 ? `延迟消费：¥${(deferredTotal / 100).toFixed(2)}（需关注还款）` : ''}

请直接给出建议，不要用 markdown 格式。`;

    aiAdvice = await callDeepSeek([
      { role: 'system', content: '你是专业的个人财务顾问，给出简洁实用的建议。' },
      { role: 'user', content: prompt },
    ]);
  } catch {
    aiAdvice = 'AI 建议暂时不可用';
  }

  // 写入报告快照
  await db.collection('reports').add({
    data: {
      user_id: openid,
      type: reportType,
      period_start: periodStart,
      period_end: periodEnd,
      content: stats,
      ai_advice: aiAdvice,
      created_at: new Date(),
    },
  });

  // 写入通知
  await db.collection('notifications').add({
    data: {
      user_id: openid,
      type: 'report',
      title: `${label}已生成`,
      content: `总支出 ¥${(totalExpense / 100).toFixed(2)}${prevTotalExpense > 0 ? '，比上期' + (prevTotalExpense > totalExpense ? '减少' : '增加') : ''}`,
      is_read: false,
      created_at: new Date(),
    },
  });
}

exports.main = async (event, context) => {
  const { type } = event; // 'weekly' | 'monthly'
  const now = new Date();

  let periodStart, periodEnd, label;
  if (type === 'weekly') {
    const range = getWeekRange(now);
    periodStart = range.start;
    periodEnd = range.end;
    label = `周报 (${periodStart.getMonth() + 1}/${periodStart.getDate()} - ${periodEnd.getMonth() + 1}/${periodEnd.getDate()})`;
  } else {
    periodStart = new Date(now.getFullYear(), now.getMonth(), 1);
    periodEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
    label = `月报 (${now.getFullYear()}年${now.getMonth() + 1}月)`;
  }

  // 遍历所有用户
  const pageSize = 100;
  let offset = 0;
  let hasMore = true;

  while (hasMore) {
    const users = await db.collection('user_profile').skip(offset).limit(pageSize).get();
    if (users.data.length < pageSize) hasMore = false;

    const tasks = users.data.map((u) =>
      generateForUser(u.user_id, type, periodStart, periodEnd, label)
    );
    await Promise.all(tasks);
    offset += pageSize;
  }

  return { success: true, type, processedAt: new Date() };
};
```

- [ ] **Step 3: 配置定时触发器**

在云函数 `generateReport` 的 `config.json` 中配置：

```json
{
  "triggers": [
    {
      "name": "weeklyReport",
      "type": "timer",
      "config": "0 0 20 * * 0"
    },
    {
      "name": "monthlyReport",
      "type": "timer",
      "config": "0 0 20 L * *"
    }
  ]
}
```

> 注意：微信云开发定时触发器不支持 `L` 语法表示最后一天。月报需要在代码中判断是否为月末最后一天。替代方案：设置 `"0 0 20 28-31 * *"`，在代码中判断当前日期是否为当月最后一天，不是则直接返回。

- [ ] **Step 4: 修正 generateReport/index.js 的入口逻辑，增加月末判断**

在 `exports.main` 开头追加：

```javascript
exports.main = async (event, context) => {
  const { type } = event;
  const now = new Date();

  // 月报仅在当月最后一天执行
  if (type === 'monthly') {
    const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    if (now.getDate() !== lastDay) {
      return { skipped: true, reason: '不是本月最后一天' };
    }
  }
  // ... 后续逻辑不变
};
```

- [ ] **Step 5: Commit**

```
git add cloudfunctions/generateReport/
git commit -m "feat: add report generation cloud function with AI advice"
```

---

### Task 13: 还款提醒云函数（checkReminders）

**Files:**
- Create: `cloudfunctions/checkReminders/index.js`
- Create: `cloudfunctions/checkReminders/package.json`
- Create: `cloudfunctions/checkReminders/config.json`

- [ ] **Step 1: checkReminders/index.js**

```javascript
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;

exports.main = async () => {
  const now = new Date();
  const today = now.getDate();
  const yearMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  // 获取所有延迟消费方式
  const allModes = await db.collection('deferred_modes').get();

  for (const mode of allModes.data) {
    const daysUntilRepay = mode.repayment_day - today;
    if (daysUntilRepay < 0) daysUntilRepay += 30; // 简化：还款日已过视为下月

    // 仅提前 3 天、1 天提醒
    if (daysUntilRepay !== 3 && daysUntilRepay !== 1) continue;

    // 查询该方式本月的延迟消费总额
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);

    const bills = await db.collection('bills')
      .where({
        user_id: mode.user_id,
        deferred_mode_id: mode._id,
        date: _.gte(monthStart).and(_.lte(monthEnd)),
      }).get();

    const totalDeferred = bills.data.reduce((s, b) => s + b.amount, 0);

    // 写入还款提醒通知
    await db.collection('notifications').add({
      data: {
        user_id: mode.user_id,
        type: 'repayment',
        title: `${mode.name} 还款提醒`,
        content: `距离还款日还有 ${daysUntilRepay} 天，当前待还 ¥${(totalDeferred / 100).toFixed(2)}`,
        is_read: false,
        created_at: new Date(),
      },
    });

    // 检查是否超过警告阈值
    if (mode.alert_threshold > 0 && totalDeferred >= mode.alert_threshold) {
      await db.collection('notifications').add({
        data: {
          user_id: mode.user_id,
          type: 'threshold_warning',
          title: `${mode.name} 超出阈值`,
          content: `本月 ${mode.name} 消费 ¥${(totalDeferred / 100).toFixed(2)}，已超过设定的警告阈值 ¥${(mode.alert_threshold / 100).toFixed(2)}，请注意下月还款压力`,
          is_read: false,
          created_at: new Date(),
        },
      });
    }
  }

  // 清理 30 天前的旧通知
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
  await db.collection('notifications')
    .where({ created_at: _.lt(thirtyDaysAgo) })
    .remove();

  return { success: true, checkedAt: new Date() };
};
```

- [ ] **Step 2: checkReminders/package.json**

```json
{
  "name": "checkReminders",
  "version": "1.0.0",
  "main": "index.js",
  "dependencies": {
    "wx-server-sdk": "latest"
  }
}
```

- [ ] **Step 3: checkReminders/config.json**

```json
{
  "triggers": [
    {
      "name": "dailyReminderCheck",
      "type": "timer",
      "config": "0 0 9 * * * *"
    }
  ]
}
```

- [ ] **Step 4: Commit**

```
git add cloudfunctions/checkReminders/
git commit -m "feat: add reminder check cloud function with daily trigger"
```

---

### Task 14: 报表页面

**Files:**
- Modify: `miniprogram/pages/report/report.js`
- Modify: `miniprogram/pages/report/report.wxml`
- Modify: `miniprogram/pages/report/report.wxss`
- Create: `miniprogram/pages/report-detail/report-detail.js`
- Create: `miniprogram/pages/report-detail/report-detail.wxml`
- Create: `miniprogram/pages/report-detail/report-detail.wxss`
- Create: `miniprogram/pages/category-compare/category-compare.js`
- Create: `miniprogram/pages/category-compare/category-compare.wxml`
- Create: `miniprogram/pages/category-compare/category-compare.wxss`

- [ ] **Step 1: report.wxml — 报表入口与报告列表**

```xml
<view class="container">
  <view class="action-cards">
    <view class="action-card" bindtap="goCompare">
      <text class="action-icon">📈</text>
      <text class="action-title">分类纵向对比</text>
      <text class="action-desc">查看同一分类跨期变化</text>
    </view>
    <view class="action-card" bindtap="generateCurrentReport">
      <text class="action-icon">🔄</text>
      <text class="action-title">刷新本期报告</text>
      <text class="action-desc">手动触发重新生成</text>
    </view>
  </view>

  <text class="section-title">历史报告</text>
  <view class="report-item card" wx:for="{{reports}}" wx:key="_id"
    bindtap="viewReport" data-id="{{item._id}}">
    <view class="report-header">
      <text class="report-type {{item.type}}">{{item.type === 'weekly' ? '周报' : '月报'}}</text>
      <text class="report-period">{{item.periodLabel}}</text>
    </view>
    <text class="report-summary">总支出 ¥{{item.expenseStr}}</text>
    <text class="report-date">{{item.timeStr}}</text>
  </view>

  <view class="empty" wx:if="{{reports.length === 0}}">
    <text class="empty-text">暂无报告，系统将在周日和月末自动生成</text>
  </view>
</view>
```

- [ ] **Step 2: report.js — 报表列表逻辑**

```javascript
const db = wx.cloud.database();
const { centsToYuan } = require('../../utils/format');

Page({
  data: { reports: [] },

  onShow() { this.loadReports(); },

  async loadReports() {
    const app = getApp();
    const res = await db.collection('reports')
      .where({ user_id: app.globalData.openid })
      .orderBy('created_at', 'desc')
      .limit(50)
      .get();

    const reports = res.data.map((r) => {
      const start = new Date(r.period_start);
      const end = new Date(r.period_end);
      return {
        ...r,
        periodLabel: `${start.getMonth() + 1}/${start.getDate()} - ${end.getMonth() + 1}/${end.getDate()}`,
        expenseStr: centsToYuan(r.content?.totalExpense || 0),
        timeStr: this.formatTime(r.created_at),
      };
    });
    this.setData({ reports });
  },

  viewReport(e) {
    wx.navigateTo({
      url: `/pages/report-detail/report-detail?id=${e.currentTarget.dataset.id}`,
    });
  },

  goCompare() {
    wx.navigateTo({ url: '/pages/category-compare/category-compare' });
  },

  async generateCurrentReport() {
    wx.showLoading({ title: '生成中...' });
    try {
      await wx.cloud.callFunction({
        name: 'generateReport',
        data: { type: 'weekly' },
      });
      wx.hideLoading();
      wx.showToast({ title: '报告已刷新', icon: 'success' });
      this.loadReports();
    } catch {
      wx.hideLoading();
      wx.showToast({ title: '生成失败', icon: 'none' });
    }
  },

  formatTime(date) {
    const d = new Date(date);
    return `${d.getMonth() + 1}月${d.getDate()}日 ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
  },
});
```

- [ ] **Step 3: report-detail.wxml — 单份报告详情**

```xml
<view class="container">
  <view class="card">
    <view class="report-title">{{report.periodLabel}} {{report.typeText}}</view>

    <view class="stat-row">
      <view class="stat-item">
        <text class="stat-label">总支出</text>
        <text class="stat-value expense">¥{{report.expenseStr}}</text>
      </view>
      <view class="stat-item">
        <text class="stat-label">总收入</text>
        <text class="stat-value income">¥{{report.incomeStr}}</text>
      </view>
      <view class="stat-item">
        <text class="stat-label">对比上期</text>
        <text class="stat-value {{report.changeDirection}}">{{report.changeText}}</text>
      </view>
    </view>
  </view>

  <view class="card" wx:if="{{report.topCategories.length > 0}}">
    <text class="section-title">支出分类 Top 5</text>
    <view class="top-cat-item" wx:for="{{report.topCategories}}" wx:key="name">
      <text class="top-cat-name">{{item.name}}</text>
      <text class="top-cat-amount">¥{{item.amountStr}}</text>
    </view>
  </view>

  <view class="card" wx:if="{{report.aiAdvice}}">
    <text class="section-title">AI 消费建议</text>
    <text class="advice-text">{{report.aiAdvice}}</text>
  </view>
</view>
```

- [ ] **Step 4: report-detail.js**

```javascript
const db = wx.cloud.database();
const { centsToYuan } = require('../../utils/format');

Page({
  data: { report: {} },

  onLoad(options) {
    this.loadReport(options.id);
  },

  async loadReport(id) {
    const res = await db.collection('reports').doc(id).get();
    const r = res.data;
    const content = r.content || {};

    const prevExpense = content.prevTotalExpense || 0;
    const totalExpense = content.totalExpense || 0;
    let changeText = '无上期数据';
    let changeDirection = '';
    if (prevExpense > 0) {
      const pct = Math.round(((totalExpense - prevExpense) / prevExpense) * 100);
      changeText = pct >= 0 ? `+${pct}%` : `${pct}%`;
      changeDirection = pct >= 0 ? 'expense' : 'income';
    }

    this.setData({
      report: {
        ...r,
        typeText: r.type === 'weekly' ? '周报' : '月报',
        expenseStr: centsToYuan(totalExpense),
        incomeStr: centsToYuan(content.totalIncome || 0),
        periodLabel: `${new Date(r.period_start).getMonth() + 1}/${new Date(r.period_start).getDate()} - ${new Date(r.period_end).getMonth() + 1}/${new Date(r.period_end).getDate()}`,
        topCategories: (content.topCategories || []).map((c) => ({
          ...c,
          amountStr: centsToYuan(c.amount),
        })),
        aiAdvice: r.ai_advice,
        changeText,
        changeDirection,
      },
    });
  },
});
```

- [ ] **Step 5: category-compare.wxml — 分类纵向对比**

```xml
<view class="container">
  <view class="card">
    <text class="section-title">选择分类</text>
    <picker mode="selector" range="{{categoryNames}}" value="{{selectedIndex}}"
      bindchange="onCategoryChange">
      <view class="picker">{{categoryNames[selectedIndex] || '请选择分类'}}</view>
    </picker>
  </view>

  <view class="card" wx:if="{{compareData.length > 0}}">
    <text class="section-title">近6个月趋势</text>
    <view class="compare-item" wx:for="{{compareData}}" wx:key="month">
      <text class="compare-month">{{item.month}}</text>
      <text class="compare-amount">¥{{item.amountStr}}</text>
      <view class="compare-bar-bg">
        <view class="compare-bar" style="width:{{item.percent}}%"></view>
      </view>
    </view>
  </view>

  <view class="empty" wx:if="{{compareData.length === 0 && selectedIndex >= 0}}">
    <text class="empty-text">该分类暂无历史数据</text>
  </view>
</view>
```

- [ ] **Step 6: category-compare.js**

```javascript
const db = wx.cloud.database();
const { centsToYuan } = require('../../utils/format');

Page({
  data: {
    categories: [],
    categoryNames: [],
    selectedIndex: 0,
    compareData: [],
  },

  onLoad() { this.loadCategories(); },

  async loadCategories() {
    const app = getApp();
    const res = await db.collection('categories')
      .where({ user_id: app.globalData.openid, type: 'expense' }).get();
    this.setData({
      categories: res.data,
      categoryNames: res.data.map((c) => c.name),
    });
    if (res.data.length > 0) this.loadCompare();
  },

  onCategoryChange(e) {
    this.setData({ selectedIndex: parseInt(e.detail.value) });
    this.loadCompare();
  },

  async loadCompare() {
    const app = getApp();
    const catId = this.data.categories[this.data.selectedIndex]?._id;
    if (!catId) return;

    const now = new Date();
    const months = [];
    for (let i = 5; i >= 0; i--) {
      const y = now.getFullYear();
      const m = now.getMonth() + 1 - i;
      const adjY = m <= 0 ? y - 1 : y;
      const adjM = m <= 0 ? m + 12 : m;
      months.push({
        year: adjY,
        month: adjM,
        label: `${adjY}年${adjM}月`,
      });
    }

    const compareData = [];
    let maxAmount = 0;
    const monthData = [];

    for (const { year, month, label } of months) {
      const start = new Date(year, month - 1, 1);
      const end = new Date(year, month, 0, 23, 59, 59, 999);
      const res = await db.collection('bills')
        .where({
          user_id: app.globalData.openid,
          category_id: catId,
          is_expense: true,
          date: db.command.gte(start).and(db.command.lte(end)),
        }).get();
      const amount = res.data.reduce((s, b) => s + b.amount, 0);
      monthData.push({ month: label, amount });
      if (amount > maxAmount) maxAmount = amount;
    }

    const data = monthData.map((d) => ({
      ...d,
      amountStr: centsToYuan(d.amount),
      percent: maxAmount > 0 ? Math.round((d.amount / maxAmount) * 100) : 0,
    }));
    this.setData({ compareData: data });
  },
});
```

- [ ] **Step 7: Commit**

```
git add miniprogram/pages/report/ miniprogram/pages/report-detail/ miniprogram/pages/category-compare/
git commit -m "feat: add report list, detail, and category comparison pages"
```

---

### Task 15: 首页通知入口修正 & 页面整合

**说明:** 首页 Tab 中通知入口使用了 `wx.switchTab`，但通知页是普通页面。需要改为 `wx.navigateTo`。同时将通知页注册为全局页面。

- [ ] **Step 1: 修改 index.js — 通知导航方式**

在 `goNotifications` 方法中：

```javascript
goNotifications() {
  wx.navigateTo({ url: '/pages/notifications/notifications' });
},
```

- [ ] **Step 2: 验证 page.json 和 report.json 配置**

`miniprogram/pages/report/report.json`:
```json
{
  "usingComponents": {},
  "navigationBarTitleText": "报表"
}
```

`miniprogram/pages/report-detail/report-detail.json`:
```json
{
  "usingComponents": {}
}
```

`miniprogram/pages/category-compare/category-compare.json`:
```json
{
  "usingComponents": {}
}
```

- [ ] **Step 3: Commit**

```
git add -A
git commit -m "fix: correct notification navigation and add page configs"
```

---

## 后续步骤（按优先级）

1. **云开发环境配置** — 在微信开发者工具中开通云开发，创建环境，获取环境 ID 填入 `app.js`
2. **上传云函数** — 逐个右键云函数目录 →「上传并部署：云端安装依赖」
3. **配置 DeepSeek API Key** — 在云开发控制台为 `aiParse` 和 `generateReport` 函数添加环境变量 `DEEPSEEK_API_KEY`
4. **手动创建数据库集合** — 按 Task 3 在云开发控制台创建 7 个集合
5. **TabBar 图标** — 准备 8 张 81x81 的 PNG 图标放入 `miniprogram/images/`
6. **在微信开发者工具中编译预览** — 验证基础流程可用

---

> **Agentic worker 注意：** 本计划中每个 Task 均为独立可交付单元。按序执行，每个 Task 完成后验证编译通过再继续。数据库集合和云开发环境配置需在微信开发者工具控制台中手动完成。
