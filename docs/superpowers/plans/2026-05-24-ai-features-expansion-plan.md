# AI 功能扩展 — 实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 为个人收支助手新增六个 AI 驱动功能 — 智能分类预测、消费异常预警、月度关键词、消费人格分析、存钱目标追踪、AI 消费日记。

**Architecture:** 改造 2 个现有云函数（aiParse、generateReport）、新增 2 个云函数（generateDiary、savingsGoal）、新增 2 个页面（diary、savings-goal）、首页和报表详情页小幅增强。所有 AI 调用复用现有 DeepSeek API，不引入新服务。

**Tech Stack:** 微信小程序 + CloudBase 云函数 + DeepSeek API

---

## 文件结构

```
cloudfunctions/
├── aiParse/index.js              → MODIFY: 智能分类预测（增加备选分类）
├── generateReport/index.js       → MODIFY: 异常预警 + 月度关键词 + 人格分析
├── generateDiary/                → NEW
│   ├── index.js
│   └── package.json
└── savingsGoal/                  → NEW
    ├── index.js
    └── package.json

miniprogram/
├── app.json                      → MODIFY: register diary, savings-goal pages
├── pages/
│   ├── index/                    → MODIFY: diary button + goal ring
│   ├── diary/                    → NEW page (透明描边UI)
│   ├── savings-goal/             → NEW page (透明描边UI)
│   └── report-detail/            → MODIFY: keywords + personality display
```

---

### Task 1: 智能分类预测（改造 aiParse）

**Files:**
- Modify: `cloudfunctions/aiParse/index.js`

- [ ] **Step 1: 更新 aiParse 云函数**

读取 `cloudfunctions/aiParse/index.js`。修改 DeepSeek prompt，让它返回主分类和备选分类。找到 prompt 中 JSON 格式部分，替换为：

```javascript
const prompt = `你是一个记账助手。从用户输入中提取金额、分类、日期、类型和备注。

用户已有支出分类：${expenseNames}
用户已有收入分类：${incomeNames}

当前日期：${todayStr}

请从以下输入中提取信息，返回严格 JSON 格式（不要包含 markdown 标记）：
{
  "amount": 数字（单位元，如 30.5），
  "primary_category": "最匹配的分类名",
  "secondary_category": "次匹配的分类名或空字符串",
  "is_income": true表示收入，false表示支出,
  "date": "YYYY-MM-DD 格式，如果用户提到相对日期请推算，未提及默认为今天",
  "remark": "备注" 或 ""
}

判断收入/支出的规则：
- 提到"工资"、"收入"、"到账"、"发钱"、"退款"、"兼职"、"赚了"、"奖金"、"红包"等 → is_income 为 true
- 提到"花了"、"买了"、"消费"、"支出"、"付款"、"缴费"、"还钱"等 → is_income 为 false
- 如果没有明确提示，默认为 false

如果金额完全无法识别，amount 设为 null。

输入：${input}`;
```

找到解析结果后匹配分类的逻辑，替换为同时匹配主分类和备选分类：

```javascript
    const isIncome = parsed.is_income === true;
    const targetType = isIncome ? 'income' : 'expense';

    const matchedPrimary = cats.data.find(
      (c) => c.name === parsed.primary_category && c.type === targetType
    );
    parsed.category_id = matchedPrimary ? matchedPrimary._id : null;
    parsed.matched_category = parsed.primary_category;

    // 备选分类
    const matchedSecondary = cats.data.find(
      (c) => c.name === parsed.secondary_category && c.type === targetType
    );
    parsed.secondary_category_id = matchedSecondary ? matchedSecondary._id : null;
    parsed.secondary_category_name = parsed.secondary_category || '';
    parsed.is_income = isIncome;

    return { success: true, data: parsed };
```

- [ ] **Step 2: Commit**

```
git add cloudfunctions/aiParse/index.js
git commit -m "feat: add secondary category prediction to aiParse"
```

---

### Task 2: 异常预警 + 月度关键词 + 人格分析（改造 generateReport）

**Files:**
- Modify: `cloudfunctions/generateReport/index.js`

- [ ] **Step 1: 在 generateReport 中添加角色语气生成函数**

读取 `cloudfunctions/generateReport/index.js`。在 `callDeepSeek` 函数后面，添加一个专用的角色语气调用函数：

```javascript
function callDeepSeekRole(role, messages) {
  const roleSystemPrompts = {
    bocchi: '你是後藤ひとり（波奇酱），一个社恐但认真的女孩。说话小声、紧张、用「あの…」「…」很多。用日语汉字和假名，不用罗马音。高频日语词可以直接用。',
    nijika: '你是伊地知虹夏，一个开朗元气的女孩。说话活泼、爱用感叹号、经常说「すごい！」「がんばって！」。用日语汉字和假名，不用罗马音。',
    ryo: '你是山田リョウ（凉），一个冷静三无的女孩。说话简洁冷淡，开头常说「ふむ」。用日语汉字和假名，不用罗马音。',
    kita: '你是喜多郁代，一个阳光社交的女孩。说话温暖日常、会用「〜」「♪」结尾。用日语汉字和假名，不用罗马音。',
  };

  const systemMsg = { role: 'system', content: roleSystemPrompts[role] || '' };
  return callDeepSeek([systemMsg, ...messages], 300);
}
```

- [ ] **Step 2: 在 generateForUser 中添加异常预警**

在 `generateForUser` 函数中，计算完 `stats` 之后、写入报告之前，添加：

```javascript
    // --- AI 异常预警 ---
    let anomalyWarning = '';
    try {
      // 取近三月该用户分类平均数据做对比
      const threeMonthsAgo = new Date(periodStart);
      threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);
      const oldBills = await db.collection('bills')
        .where({
          user_id: openid,
          is_expense: true,
          date: _.gte(threeMonthsAgo).and(_.lt(periodStart)),
        }).get();

      const anomalies = [];
      for (const [catName, catAmount] of Object.entries(byCategory)) {
        const oldByCat = oldBills.data
          .filter(b => (catMap[b.category_id] || '其他') === catName)
          .reduce((s, b) => s + b.amount, 0);
        const monthlyAvg = oldByCat / 3;
        if (monthlyAvg > 0 && catAmount > monthlyAvg * 1.3) {
          anomalies.push({ category: catName, current: catAmount, avg: monthlyAvg });
        }
      }

      // 新消费类型检测
      const oldCatNames = new Set(oldBills.data.map(b => catMap[b.category_id] || '其他'));
      const newCats = Object.keys(byCategory).filter(n => !oldCatNames.has(n));

      if (anomalies.length > 0 || newCats.length > 0) {
        let alertText = '';
        if (anomalies.length > 0) {
          const a = anomalies[0];
          const pct = Math.round((a.current / a.avg - 1) * 100);
          alertText += `「${a.category}」の支出がいつもより ${pct}% 多い…`;
        }
        if (newCats.length > 0) {
          alertText += `新しい消費タイプ「${newCats.join('、')}」が登場…`;
        }
        anomalyWarning = await callDeepSeekRole('bocchi', [
          { role: 'user', content: `根据以下数据，写一句紧张的消费预警（30字以内，日文假名+汉字，不用罗马音）：${alertText}` },
        ]);
      }
    } catch (e) { console.error('Anomaly check failed:', e.message); }
```

- [ ] **Step 3: 在月报分支添加月度关键词**

在 `generateForUser` 中，判断 `reportType === 'monthly'` 时添加：

```javascript
    // --- AI 月度关键词（仅月报） ---
    let monthlyKeyword = '';
    if (reportType === 'monthly') {
      try {
        const catSummary = topCategories.map(c =>
          `${c.name}: ¥${(c.amount / 100).toFixed(0)}(${Math.round(c.amount / totalExpense * 100)}%)`).join(', ');
        monthlyKeyword = await callDeepSeekRole('nijika', [
          { role: 'user', content: `根据本月消费数据写一句元气满满的月度总结（40字以内，日文假名+汉字，像年度听歌报告风格，不用罗马音）：总支出¥${(totalExpense/100).toFixed(0)}，Top分类：${catSummary}，对比上期${prevTotalExpense > totalExpense ? '减少' : '增加'}` },
        ]);
      } catch (e) { console.error('Keyword gen failed:', e.message); }
    }
```

- [ ] **Step 4: 在月报分支添加人格分析**

同上仅月报时执行：

```javascript
    // --- AI 消费人格分析（仅月报） ---
    let personalityLabel = '';
    if (reportType === 'monthly') {
      try {
        // 取近三月数据
        const threeMonthsAgo = new Date(periodStart);
        threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 2);
        const threeMonthBills = await db.collection('bills')
          .where({
            user_id: openid, is_expense: true,
            date: _.gte(threeMonthsAgo).and(_.lte(periodEnd)),
          }).get();

        const total3m = threeMonthBills.data.reduce((s, b) => s + b.amount, 0);
        const shopAmt = threeMonthBills.data.filter(b => (catMap[b.category_id]||'') === '购物').reduce((s,b)=>s+b.amount,0);
        const foodAmt = threeMonthBills.data.filter(b => (catMap[b.category_id]||'') === '餐饮').reduce((s,b)=>s+b.amount,0);
        const socialAmt = threeMonthBills.data.filter(b => ['人情','娱乐'].includes(catMap[b.category_id]||'')).reduce((s,b)=>s+b.amount,0);
        const shopPct = total3m > 0 ? shopAmt / total3m : 0;
        const foodPct = total3m > 0 ? foodAmt / total3m : 0;
        const socialPct = total3m > 0 ? socialAmt / total3m : 0;

        let personalityType = 'バランス上手';
        if (shopPct > 0.3) personalityType = '衝動買い戦士';
        else if (socialPct > 0.25) personalityType = '社交キング';
        else if (foodPct > 0.35) personalityType = 'デリバリー依存症';

        const trendBills = threeMonthBills.data.sort((a,b) => new Date(a.date) - new Date(b.date));
        if (trendBills.length >= 2) {
          const firstHalf = trendBills.slice(0, Math.floor(trendBills.length/2)).reduce((s,b)=>s+b.amount,0);
          const secondHalf = trendBills.slice(Math.floor(trendBills.length/2)).reduce((s,b)=>s+b.amount,0);
          if (firstHalf > secondHalf * 1.15) personalityType = '節約の達人';
        }

        personalityLabel = await callDeepSeekRole('ryo', [
          { role: 'user', content: `写一句冷淡的消费人格分析（30字以内，日文假名+汉字，不用罗马音）：人格类型是「${personalityType}」` },
        ]);
      } catch (e) { console.error('Personality failed:', e.message); }
    }
```

- [ ] **Step 5: 将新字段存入 reports**

修改 `reports.add` 的 data，在 `stats` 对象中加入新字段。在已有 `stats` 构建后追加：

```javascript
    stats.anomaly_warning = anomalyWarning;
    stats.monthly_keyword = monthlyKeyword;
    stats.personality_label = personalityLabel;
```

修改 AI 建议生成，合并异常预警：

```javascript
    // 原有的 aiAdvice 生成后，如果有异常预警就前置
    if (anomalyWarning) {
      aiAdvice = anomalyWarning + '\n\n' + aiAdvice;
    }
```

- [ ] **Step 6: Commit**

```
git add cloudfunctions/generateReport/index.js
git commit -m "feat: add anomaly alerts, monthly keywords, and personality analysis to reports"
```

---

### Task 3: 报表详情页展示新字段

**Files:**
- Modify: `miniprogram/pages/report-detail/report-detail.js`
- Modify: `miniprogram/pages/report-detail/report-detail.wxml`

- [ ] **Step 1: report-detail.js — 解析新字段**

读取 `miniprogram/pages/report-detail/report-detail.js`。在 `loadReport` 方法中，`this.setData` 的 `report` 对象里添加：

```javascript
        monthlyKeyword: r.content?.monthly_keyword || '',
        personalityLabel: r.content?.personality_label || '',
```

- [ ] **Step 2: report-detail.wxml — 展示新卡片**

读取 `miniprogram/pages/report-detail/report-detail.wxml`。在 AI 建议卡片之前，添加月度关键词卡片和人格卡片：

```xml
  <view class="card" wx:if="{{report.monthlyKeyword}}">
    <text class="section-title">
      <view class="avatar-dot nijika"></view>
      今月のキーワード
    </text>
    <text class="keyword-text">{{report.monthlyKeyword}}</text>
  </view>

  <view class="card" wx:if="{{report.personalityLabel}}">
    <text class="section-title">
      <view class="avatar-dot ryo"></view>
      消費パーソナリティ
    </text>
    <text class="personality-text">{{report.personalityLabel}}</text>
  </view>
```

- [ ] **Step 3: report-detail.wxss — 样式**

读取 `miniprogram/pages/report-detail/report-detail.wxss`，追加：

```css
.avatar-dot.nijika { background: var(--nijika-yellow); }
.keyword-text { font-size: 30rpx; line-height: 1.8; color: var(--text-primary); }
.personality-text { font-size: 28rpx; line-height: 1.8; color: var(--text-secondary); }
```

- [ ] **Step 4: Commit**

```
git add miniprogram/pages/report-detail/
git commit -m "feat: display monthly keyword and personality label in report detail"
```

---

### Task 4: AI 消费日记云函数

**Files:**
- Create: `cloudfunctions/generateDiary/package.json`
- Create: `cloudfunctions/generateDiary/index.js`

- [ ] **Step 1: generateDiary/package.json**

```json
{
  "name": "generateDiary",
  "version": "1.0.0",
  "main": "index.js",
  "dependencies": {
    "wx-server-sdk": "latest"
  }
}
```

- [ ] **Step 2: generateDiary/index.js**

```javascript
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;
const https = require('https');

const DEEPSEEK_API_URL = 'api.deepseek.com';
const DEEPSEEK_API_KEY = process.env.DEEPSEEK_API_KEY;

function callDeepSeek(messages, maxTokens = 300) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify({ model: 'deepseek-chat', messages, max_tokens: maxTokens, temperature: 0.5 });
    const options = {
      hostname: DEEPSEEK_API_URL, path: '/v1/chat/completions', method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${DEEPSEEK_API_KEY}`, 'Content-Length': Buffer.byteLength(body) },
      timeout: 15000,
    };
    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        const parsed = JSON.parse(data);
        if (parsed.choices?.[0]) resolve(parsed.choices[0].message.content);
        else reject(new Error('DeepSeek error: ' + data));
      });
    });
    req.on('error', reject);
    req.on('timeout', () => { req.destroy(); reject(new Error('timeout')); });
    req.write(body);
    req.end();
  });
}

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext();

  try {
    const today = new Date();
    const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const end = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 23, 59, 59, 999);

    const bills = await db.collection('bills')
      .where({ user_id: OPENID, date: _.gte(start).and(_.lte(end)) }).get();

    if (bills.data.length === 0) {
      return { success: false, error: '今日还没有记账哦，先记一笔再来写日记吧〜' };
    }

    const cats = await db.collection('categories').where({ user_id: OPENID }).get();
    const catMap = {};
    cats.data.forEach(c => { catMap[c._id] = c.name; });

    const totalExpense = bills.data.filter(b => b.is_expense).reduce((s, b) => s + b.amount, 0);
    const totalIncome = bills.data.filter(b => !b.is_expense).reduce((s, b) => s + b.amount, 0);

    const billList = bills.data.map(b => {
      const name = catMap[b.category_id] || '其他';
      const sign = b.is_expense ? '-' : '+';
      return `${name} ${sign}¥${(b.amount/100).toFixed(0)}`;
    }).join('、');

    const prompt = `根据以下今日记账数据，写一段日常感日记（80-120字，日文假名+汉字，不用罗马音，用「〜」「♪」结尾）：

总支出 ¥${(totalExpense/100).toFixed(0)}
总收入 ¥${(totalIncome/100).toFixed(0)}
今日流水：${billList}
日期：${today.getMonth()+1}月${today.getDate()}日`;

    const content = await callDeepSeek([
      { role: 'system', content: '你是喜多郁代，阳光温暖的女高中生。写日记时语气日常、亲切，像在和朋友聊天。' },
      { role: 'user', content: prompt },
    ]);

    // 每个 date 最多一条，覆盖旧数据
    const existing = await db.collection('ai_diaries')
      .where({ user_id: OPENID, date: _.gte(start).and(_.lte(end)) }).get();
    if (existing.data.length > 0) {
      await db.collection('ai_diaries').doc(existing.data[0]._id).update({
        data: { content, total_expense: totalExpense, created_at: new Date() },
      });
    } else {
      await db.collection('ai_diaries').add({
        data: { user_id: OPENID, date: start, content, total_expense: totalExpense, created_at: new Date() },
      });
    }

    return { success: true, data: { content, totalExpense, date: start } };
  } catch (err) {
    console.error('[generateDiary]', err.message);
    return { success: false, error: '日记生成失败，请稍后再试' };
  }
};
```

- [ ] **Step 3: Commit**

```
git add cloudfunctions/generateDiary/
git commit -m "feat: add AI spending diary cloud function"
```

---

### Task 5: 消费日记页面

**Files:**
- Create: `miniprogram/pages/diary/diary.js`
- Create: `miniprogram/pages/diary/diary.json`
- Create: `miniprogram/pages/diary/diary.wxml`
- Create: `miniprogram/pages/diary/diary.wxss`
- Modify: `miniprogram/app.json` — 注册页面

- [ ] **Step 1: diary.json（喜多红导航栏）**

```json
{
  "usingComponents": {},
  "navigationBarBackgroundColor": "#CC4060",
  "navigationBarTitleText": "今日の日記"
}
```

- [ ] **Step 2: diary.wxml**

```xml
<view class="container">
  <image class="page-bg" src="/images/bg-kita.png" mode="aspectFill" />
  <view class="page-content">

  <view class="card" wx:if="{{!diary}}">
    <text class="section-title">今日の日記を書く</text>
    <text class="diary-hint">根据今天的记账数据，喜多帮你写一段日记〜♪</text>
    <button class="save-btn" bindtap="generateDiary" loading="{{loading}}">
      {{loading ? '生成中...' : '日記を生成'}}
    </button>
  </view>

  <view class="card" wx:if="{{diary}}">
    <text class="section-title">
      <view class="avatar-dot kita"></view>
      {{diaryDate}}
    </text>
    <text class="diary-content">{{diary.content}}</text>
    <view class="diary-meta">
      <text class="diary-expense">今日支出 ¥{{diaryExpense}}</text>
    </view>
  </view>

  <text class="section-title" wx:if="{{history.length > 0}}" style="margin-top:24rpx">過去の日記</text>
  <view class="card" wx:for="{{history}}" wx:key="_id" bindtap="viewDiary" data-id="{{item._id}}">
    <text class="diary-date">{{item.dateStr}}</text>
    <text class="diary-preview">{{item.preview}}</text>
  </view>

  </view>
</view>
```

- [ ] **Step 3: diary.js**

```javascript
const db = wx.cloud.database();
const { formatMoney } = require('../../utils/format');

Page({
  data: { diary: null, diaryDate: '', diaryExpense: '', history: [], loading: false },

  onShow() { this.loadHistory(); this.loadToday(); },

  async loadToday() {
    const app = getApp();
    if (app.globalData.loginPromise) await app.globalData.loginPromise;
    const today = new Date();
    const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const end = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 23, 59, 59, 999);
    const res = await db.collection('ai_diaries')
      .where({ user_id: app.globalData.openid, date: db.command.gte(start).and(db.command.lte(end)) }).get();
    if (res.data.length > 0) {
      const d = res.data[0];
      this.setData({
        diary: d,
        diaryDate: `${today.getMonth() + 1}月${today.getDate()}日`,
        diaryExpense: formatMoney(d.total_expense || 0),
      });
    }
  },

  async loadHistory() {
    const app = getApp();
    const res = await db.collection('ai_diaries')
      .where({ user_id: app.globalData.openid })
      .orderBy('date', 'desc').limit(20).get();
    const history = res.data.map(d => ({
      ...d,
      dateStr: new Date(d.date).toLocaleDateString('zh-CN', { month: 'long', day: 'numeric' }),
      preview: d.content ? d.content.slice(0, 40) + '...' : '',
    }));
    this.setData({ history });
  },

  async generateDiary() {
    this.setData({ loading: true });
    try {
      const res = await wx.cloud.callFunction({ name: 'generateDiary' });
      if (res.result.success) {
        wx.showToast({ title: '日記ができた！', icon: 'success' });
        this.loadToday();
        this.loadHistory();
      } else {
        wx.showToast({ title: res.result.error, icon: 'none' });
      }
    } catch {
      wx.showToast({ title: '生成失败', icon: 'none' });
    }
    this.setData({ loading: false });
  },
});
```

- [ ] **Step 4: diary.wxss**

```css
@import "../../app.wxss";

page { --border: rgba(232, 93, 117, 0.35); }

.page-bg { position: fixed; bottom: 0; right: 0; width: 100%; height: 100%; opacity: 0.22; z-index: 0; pointer-events: none; }
.page-content { position: relative; z-index: 1; }

.avatar-dot { display: inline-block; width: 32rpx; height: 32rpx; border-radius: 50%; margin-right: 8rpx; vertical-align: middle; }
.avatar-dot.kita { background: var(--kita-red); }

.diary-hint { font-size: 26rpx; color: var(--text-hint); display: block; margin-bottom: 24rpx; }
.save-btn { background: var(--kita-red); color: #fff; border-radius: 8rpx; margin-top: 16rpx; }

.diary-content { font-size: 30rpx; line-height: 2; color: var(--text-primary); display: block; }
.diary-meta { margin-top: 16rpx; }
.diary-expense { font-size: 24rpx; color: var(--text-hint); }

.diary-date { font-size: 28rpx; font-weight: 500; display: block; margin-bottom: 4rpx; }
.diary-preview { font-size: 24rpx; color: var(--text-hint); }
```

- [ ] **Step 5: 注册页面**

在 `miniprogram/app.json` 的 `pages` 数组中添加 `"pages/diary/diary"`

- [ ] **Step 6: Commit**

```
git add miniprogram/pages/diary/ miniprogram/app.json
git commit -m "feat: add AI spending diary page with Kita theme"
```

---

### Task 6: 首页日记入口

**Files:**
- Modify: `miniprogram/pages/index/index.wxml`
- Modify: `miniprogram/pages/index/index.js`

- [ ] **Step 1: index.wxml — 日记按钮**

在打卡卡片中，天数后面加一个入口按钮：

```xml
  <view class="streak-card card" wx:if="{{streakDays > 0}}">
    <text class="streak-text">已连续记账 <text class="streak-num">{{streakDays}}</text> 天</text>
    <view class="diary-entry" bindtap="goDiary">今日の日記 →</view>
  </view>
```

- [ ] **Step 2: index.js — 导航方法**

```javascript
goDiary() {
    wx.navigateTo({ url: '/pages/diary/diary' });
  },
```

- [ ] **Step 3: index.wxss — 入口样式**

```css
.diary-entry {
  margin-top: 8rpx;
  font-size: 24rpx;
  color: var(--bocchi-pink);
}
```

- [ ] **Step 4: Commit**

```
git add miniprogram/pages/index/
git commit -m "feat: add diary entry button on home page"
```

---

### Task 7: 存钱目标云函数

**Files:**
- Create: `cloudfunctions/savingsGoal/package.json`
- Create: `cloudfunctions/savingsGoal/index.js`

- [ ] **Step 1: savingsGoal/package.json**

```json
{
  "name": "savingsGoal",
  "version": "1.0.0",
  "main": "index.js",
  "dependencies": {
    "wx-server-sdk": "latest"
  }
}
```

- [ ] **Step 2: savingsGoal/index.js**

```javascript
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext();
  const { action, data } = event;

  try {
    switch (action) {
      case 'create': {
        const { name, target_amount, deadline } = data;
        const weeks = Math.max(1, Math.ceil((new Date(deadline) - new Date()) / (7 * 86400000)));
        const weekly_target = Math.round(target_amount / weeks);
        const res = await db.collection('savings_goals').add({
          data: { user_id: OPENID, name, target_amount, deadline: new Date(deadline), current_amount: 0, weekly_target, created_at: new Date() },
        });
        return { success: true, _id: res._id };
      }
      case 'update': {
        const { _id, current_amount } = data;
        await db.collection('savings_goals').doc(_id).update({ data: { current_amount } });
        return { success: true };
      }
      case 'get': {
        const res = await db.collection('savings_goals')
          .where({ user_id: OPENID }).orderBy('created_at', 'desc').limit(1).get();
        return { success: true, data: res.data[0] || null };
      }
      case 'delete': {
        await db.collection('savings_goals').doc(data._id).remove();
        return { success: true };
      }
      default:
        return { success: false, error: '未知操作' };
    }
  } catch (err) {
    return { success: false, error: err.message };
  }
};
```

- [ ] **Step 3: Commit**

```
git add cloudfunctions/savingsGoal/
git commit -m "feat: add savings goal CRUD cloud function"
```

---

### Task 8: 存钱目标页面

**Files:**
- Create: `miniprogram/pages/savings-goal/savings-goal.js/json/wxml/wxss`
- Modify: `miniprogram/app.json` — 注册页面

- [ ] **Step 1: savings-goal.json（虹夏黄导航栏）**

```json
{
  "usingComponents": {},
  "navigationBarBackgroundColor": "#D4891A",
  "navigationBarTitleText": "貯金の目標"
}
```

- [ ] **Step 2: savings-goal.wxml**

```xml
<view class="container">
  <image class="page-bg" src="/images/bg-nijika.png" mode="aspectFill" />
  <view class="page-content">

  <view class="card" wx:if="{{!goal}}">
    <text class="section-title">新しい目標</text>
    <view class="form-group">
      <text class="form-label">目標名</text>
      <input class="form-input" placeholder="例：日本旅行の資金" value="{{name}}" bindinput="onNameInput" />
    </view>
    <view class="form-group">
      <text class="form-label">目標金額（元）</text>
      <input class="form-input" placeholder="例：5000" value="{{targetAmount}}" bindinput="onTargetInput" type="digit" />
    </view>
    <view class="form-group">
      <text class="form-label">截止日期</text>
      <picker mode="date" value="{{deadline}}" bindchange="onDeadlineChange">
        <view class="picker">{{deadline || '请选择'}}</view>
      </picker>
    </view>
    <button class="save-btn" bindtap="createGoal">目標を設定</button>
  </view>

  <view class="card" wx:if="{{goal}}">
    <text class="section-title">{{goal.name}}</text>
    <view class="goal-ring-area">
      <canvas type="2d" id="goalRing" class="goal-ring-canvas"></canvas>
      <view class="goal-ring-text">
        <text class="goal-ring-pct">{{goalPct}}%</text>
      </view>
    </view>
    <text class="goal-detail">¥{{goalCurrentStr}} / ¥{{goalTargetStr}}</text>
    <text class="goal-weekly">毎週貯金目標：¥{{goalWeeklyStr}}</text>
    <text class="goal-deadline">締切：{{goalDeadlineStr}}</text>
    <button class="delete-btn" bindtap="deleteGoal">目標を削除</button>
  </view>

  </view>
</view>
```

- [ ] **Step 3: savings-goal.js**

```javascript
const db = wx.cloud.database();
const { formatMoney, centsToYuan, yuanToCents } = require('../../utils/format');

Page({
  data: {
    goal: null, name: '', targetAmount: '', deadline: '',
    goalPct: 0, goalCurrentStr: '', goalTargetStr: '', goalWeeklyStr: '', goalDeadlineStr: '',
  },

  onShow() { this.loadGoal(); },

  async loadGoal() {
    const app = getApp();
    if (app.globalData.loginPromise) await app.globalData.loginPromise;
    const res = await wx.cloud.callFunction({ name: 'savingsGoal', data: { action: 'get' } });
    if (res.result.success && res.result.data) {
      const g = res.result.data;
      const pct = g.target_amount > 0 ? Math.min(100, Math.round(g.current_amount / g.target_amount * 100)) : 0;
      this.setData({
        goal: g,
        goalPct: pct,
        goalCurrentStr: formatMoney(g.current_amount),
        goalTargetStr: formatMoney(g.target_amount),
        goalWeeklyStr: formatMoney(g.weekly_target),
        goalDeadlineStr: new Date(g.deadline).toLocaleDateString('zh-CN'),
      });
      if (pct > 0) setTimeout(() => this.drawGoalRing(pct), 200);
    }
  },

  onNameInput(e) { this.setData({ name: e.detail.value }); },
  onTargetInput(e) { this.setData({ targetAmount: e.detail.value }); },
  onDeadlineChange(e) { this.setData({ deadline: e.detail.value }); },

  async createGoal() {
    const { name, targetAmount, deadline } = this.data;
    if (!name || !targetAmount || !deadline) {
      wx.showToast({ title: '请完整填写', icon: 'none' }); return;
    }
    const res = await wx.cloud.callFunction({
      name: 'savingsGoal',
      data: { action: 'create', data: { name, target_amount: yuanToCents(targetAmount), deadline } },
    });
    if (res.result.success) {
      wx.showToast({ title: '目標を設定した！', icon: 'success' });
      this.loadGoal();
    }
  },

  async deleteGoal() {
    const r = await wx.showModal({ title: '確認', content: '删除这个目标吗？' });
    if (!r.confirm) return;
    await wx.cloud.callFunction({ name: 'savingsGoal', data: { action: 'delete', data: { _id: this.data.goal._id } } });
    this.setData({ goal: null });
  },

  drawGoalRing(percent) {
    const query = wx.createSelectorQuery();
    query.select('#goalRing').fields({ node: true, size: true }).exec((res) => {
      if (!res[0]?.node) return;
      const canvas = res[0].node;
      const ctx = canvas.getContext('2d');
      const dpr = wx.getSystemInfoSync().pixelRatio;
      const size = 160;
      canvas.width = size * dpr; canvas.height = size * dpr;
      ctx.scale(dpr, dpr);
      const cx = size / 2, cy = size / 2, r = size / 2 - 8;
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.lineWidth = 10; ctx.strokeStyle = '#F0E0E8'; ctx.stroke();
      const endAngle = -Math.PI/2 + Math.PI*2*Math.min(percent,100)/100;
      ctx.beginPath(); ctx.arc(cx, cy, r, -Math.PI/2, endAngle);
      ctx.lineWidth = 10; ctx.strokeStyle = '#F5A623'; ctx.lineCap = 'round'; ctx.stroke();
    });
  },
});
```

- [ ] **Step 4: savings-goal.wxss**

```css
@import "../../app.wxss";

page { --border: rgba(245, 166, 35, 0.35); }

.page-bg { position: fixed; bottom: 0; right: 0; width: 100%; height: 100%; opacity: 0.22; z-index: 0; pointer-events: none; }
.page-content { position: relative; z-index: 1; }

.form-group { margin-bottom: 24rpx; }
.form-label { display: block; margin-bottom: 8rpx; font-size: 28rpx; color: var(--text-secondary); }
.form-input { border: 3rpx solid var(--border); border-radius: 8rpx; padding: 16rpx; background: rgba(255,255,255,0.06); }
.picker { border: 3rpx solid var(--border); border-radius: 8rpx; padding: 16rpx; background: rgba(255,255,255,0.06); }
.save-btn { background: var(--nijika-yellow); color: #fff; border-radius: 8rpx; margin-top: 16rpx; }

.goal-ring-area { position: relative; width: 160rpx; height: 160rpx; margin: 0 auto 16rpx; }
.goal-ring-canvas { width: 160rpx; height: 160rpx; }
.goal-ring-text { position: absolute; top: 50%; left: 50%; transform: translate(-50%,-50%); text-align: center; }
.goal-ring-pct { font-size: 36rpx; font-weight: 700; color: var(--nijika-yellow); display: block; }
.goal-detail { text-align: center; font-size: 26rpx; color: var(--text-secondary); display: block; }
.goal-weekly { text-align: center; font-size: 24rpx; color: var(--text-hint); display: block; margin-top: 8rpx; }
.goal-deadline { text-align: center; font-size: 24rpx; color: var(--text-hint); display: block; margin-top: 4rpx; }
.delete-btn { background: transparent; color: var(--kita-red); border: 3rpx solid var(--kita-red); border-radius: 8rpx; margin-top: 24rpx; }
```

- [ ] **Step 5: 注册页面**

在 `miniprogram/app.json` 的 `pages` 数组中添加 `"pages/savings-goal/savings-goal"`

- [ ] **Step 6: Commit**

```
git add miniprogram/pages/savings-goal/ miniprogram/app.json
git commit -m "feat: add savings goal page with Nijika theme"
```

---

### Task 9: 首页目标圆环 + 设置入口

**Files:**
- Modify: `miniprogram/pages/index/index.wxml`
- Modify: `miniprogram/pages/index/index.js`
- Modify: `miniprogram/pages/index/index.wxss`
- Modify: `miniprogram/pages/profile/profile.wxml` — 加存钱目标入口
- Modify: `miniprogram/pages/profile/profile.js`
- Modify: `cloudfunctions/generateReport/index.js` — 周报中增加目标对比

- [ ] **Step 1: index.wxml — 预算圆环下方加目标圆环**

在预算圆环卡片后添加：

```xml
  <view class="goal-card card" wx:if="{{goal}}">
    <view class="goal-mini-ring-area">
      <canvas type="2d" id="goalMiniRing" class="goal-mini-canvas"></canvas>
      <text class="goal-mini-pct">{{goalPct}}%</text>
    </view>
    <text class="goal-mini-name">{{goal.name}}</text>
    <text class="goal-mini-amount">¥{{goalCurrentStr}} / ¥{{goalTargetStr}}</text>
  </view>
```

- [ ] **Step 2: index.js — 加载目标数据**

在 `loadAll` 中添加 `this.loadGoal()`，并添加方法：

```javascript
  async loadGoal() {
    const app = getApp();
    const res = await wx.cloud.callFunction({ name: 'savingsGoal', data: { action: 'get' } });
    if (res.result.success && res.result.data) {
      const g = res.result.data;
      const pct = g.target_amount > 0 ? Math.min(100, Math.round(g.current_amount / g.target_amount * 100)) : 0;
      this.setData({
        goal: g,
        goalPct: pct,
        goalCurrentStr: formatMoney(g.current_amount),
        goalTargetStr: formatMoney(g.target_amount),
      });
      if (pct > 0) setTimeout(() => {
        const query = wx.createSelectorQuery();
        query.select('#goalMiniRing').fields({ node: true, size: true }).exec((res) => {
          if (!res[0]?.node) return;
          const canvas = res[0].node;
          const ctx = canvas.getContext('2d');
          const dpr = wx.getSystemInfoSync().pixelRatio;
          const size = 80;
          canvas.width = size * dpr; canvas.height = size * dpr;
          ctx.scale(dpr, dpr);
          const cx = 40, cy = 40, r = 32;
          ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.lineWidth = 6; ctx.strokeStyle = '#F0E0E8'; ctx.stroke();
          const end = -Math.PI/2 + Math.PI*2*Math.min(pct,100)/100;
          ctx.beginPath(); ctx.arc(cx, cy, r, -Math.PI/2, end);
          ctx.lineWidth = 6; ctx.strokeStyle = '#F5A623'; ctx.lineCap = 'round'; ctx.stroke();
        });
      }, 300);
    }
  },
```

在 `data` 中加 `goal: null, goalPct: 0, goalCurrentStr: '', goalTargetStr: ''`

- [ ] **Step 3: index.wxss — 小圆环样式**

```css
.goal-card { text-align: center; }
.goal-mini-ring-area { position: relative; width: 80rpx; height: 80rpx; margin: 0 auto 8rpx; }
.goal-mini-canvas { width: 80rpx; height: 80rpx; }
.goal-mini-pct { position: absolute; top: 50%; left: 50%; transform: translate(-50%,-50%); font-size: 22rpx; font-weight: 700; color: var(--nijika-yellow); }
.goal-mini-name { font-size: 26rpx; font-weight: 500; display: block; }
.goal-mini-amount { font-size: 22rpx; color: var(--text-hint); display: block; }
```

- [ ] **Step 4: profile.wxml — 添加存钱目标菜单项**

在菜单列表中，预算设置下面加：

```xml
    <view class="menu-item" bindtap="goSavingsGoal" hover-class="menu-hover">
      <text class="menu-text">貯金の目標</text>
      <text class="menu-arrow">></text>
    </view>
```

- [ ] **Step 5: profile.js — 导航方法**

```javascript
goSavingsGoal() { wx.navigateTo({ url: '/pages/savings-goal/savings-goal' }); },
```

- [ ] **Step 6: generateReport — 周报目标对比**

在 `generateForUser` 中，周报分支（`reportType === 'weekly'`）追加：

```javascript
    let goalProgressMsg = '';
    try {
      const goal = await db.collection('savings_goals').where({ user_id: openid }).orderBy('created_at', 'desc').limit(1).get();
      if (goal.data.length > 0) {
        const g = goal.data[0];
        const weekSaving = totalIncome - totalExpense;
        const newTotal = (g.current_amount || 0) + Math.max(0, weekSaving);
        await db.collection('savings_goals').doc(g._id).update({ data: { current_amount: newTotal } });

        if (weekSaving >= g.weekly_target) {
          goalProgressMsg = await callDeepSeekRole('nijika', [
            { role: 'user', content: `写一句鼓励的话（20字以内，日文假名+汉字）：本周存了¥${(weekSaving/100).toFixed(0)}，达到目标¥${(g.weekly_target/100).toFixed(0)}` },
          ]);
        } else {
          goalProgressMsg = await callDeepSeekRole('nijika', [
            { role: 'user', content: `写一句鼓励的话（20字以内，日文假名+汉字）：本周只存了¥${(weekSaving/100).toFixed(0)}，目标¥${(g.weekly_target/100).toFixed(0)}，但别灰心` },
          ]);
        }
      }
    } catch (e) { console.error('Goal check failed:', e.message); }

    // 拼入 aiAdvice
    if (goalProgressMsg) {
      aiAdvice = (aiAdvice || '') + '\n\n💰 ' + goalProgressMsg;
    }
```

- [ ] **Step 7: Commit**

```
git add miniprogram/pages/index/ miniprogram/pages/profile/ cloudfunctions/generateReport/index.js
git commit -m "feat: add savings goal ring to home, entry in settings, weekly tracking in reports"
```

---

## 后续步骤

1. 部署所有云函数（`aiParse`、`generateReport`、`generateDiary`、`savingsGoal`）
2. 云开发控制台创建 `ai_diaries` 和 `savings_goals` 数据库集合
3. 重新编译，逐页验证
