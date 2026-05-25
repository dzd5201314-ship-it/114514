# 个人收支助手 - 项目概览

## 项目简介

这是一款基于微信小程序的个人收支管理工具，采用《孤独摇滚！》动漫主题 UI 设计，集成 DeepSeek AI 能力，提供智能记账、预算管控、数据分析和消费日记等功能。

**项目名称：** 本日の記帳 (finance-tracker)  
**平台：** 微信小程序  
**后端：** 微信云开发 (CloudBase)  
**AI 服务：** DeepSeek API  
**主题：** 孤独摇滚四人四色设计系统

---

## 技术架构

```
微信小程序前端 (miniprogram/)
      │
微信云开发 CloudBase
├── 云函数 (cloudfunctions/)
│   ├── 业务逻辑
│   ├── 定时任务
│   └── AI 调用中转
└── 云数据库 (NoSQL)
      │
DeepSeek API (通过云函数调用)
```

---

## 项目规模

- **总大小：** 27MB
- **前端文件：** 50 个 (.js/.wxml/.wxss)
- **云函数：** 7 个
- **代码行数：** ~3,700 行 (前端 + 云函数)
- **页面数量：** 17 个页面
- **数据表：** 9 个集合

---

## 核心功能模块

### 1. 四人四色主题系统

每个 Tab 对应《孤独摇滚！》中的一位角色，拥有独立配色和气质：

| Tab | 角色 | 性格 | 主色 | 色值 |
|-----|------|------|------|------|
| 本日の記帳 | 後藤ひとり (波奇酱) | 社恐、认真 | 波奇粉 | #E95295 |
| 記帳 | 伊地知虹夏 | 开朗、元气 | 虹夏黄 | #F5A623 |
| レポート | 山田リョウ (凉) | 冷静、寡言 | 凉蓝 | #5B8DEF |
| 設定 | 喜多郁代 | 阳光、社交 | 喜多红 | #E85D75 |

### 2. 智能记账

- **自然语言输入：** "今天打车花了30" → AI 自动解析金额、分类、日期
- **语音输入：** 录音后 AI 识别并解析
- **手动录入：** 传统表单填写
- **智能分类预测：** AI 返回主分类 + 备选分类
- **消费类型：** 即时消费 / 延迟消费（花呗、美团月付等）

### 3. 预算管控

- **双层预算：** 总预算 + 分类预算
- **实时进度：** 圆环进度条可视化
- **智能提醒：** 80% 接近提醒 + 100% 超支通知
- **首月折算：** 按自然月剩余天数等比折算

### 4. 数据分析与报表

#### 周报 (每周日 20:00 自动生成)
- 本周支出 vs 上周对比
- 分类占比图
- Top 消费分类
- AI 消费建议

#### 月报 (每月最后一天 20:00 自动生成)
- 支出 vs 收入对比
- 月度趋势分析
- 分类占比
- **AI 月度关键词** (虹夏语气，类似 Spotify Wrapped)
- **消费人格分析** (凉的冷淡语气)
- **异常预警** (波奇酱紧张语气)

#### 横向对比
- 本周 vs 上周
- 本月 vs 上月

#### 纵向对比
- 选定分类的近几个月变化趋势

### 5. AI 驱动功能

#### AI 消费日记
- **触发：** 手动点击"今日の日記を書く"
- **角色：** 喜多郁代 (阳光、日常感)
- **内容：** 根据当日流水生成 80-120 字的消费日记
- **历史：** 可查看过往日记，自动清理 15 天前记录

#### AI 异常预警
- **分类异常：** 某分类支出超过近三月平均 30%
- **新消费类型：** 出现之前从未有过的分类
- **角色：** 波奇酱 (紧张、小声提醒)

#### AI 月度关键词
- **触发：** 月报生成时
- **角色：** 虹夏 (元气、活泼)
- **风格：** 类似年度听歌报告

#### 消费人格分析
- **标签库：** 冲动购物战士、外卖依赖者、省钱达人、社交买单王、均衡理财家
- **角色：** 凉 (冷静、三无、艺术家视角)
- **分析周期：** 近三个月数据

### 6. 存钱目标追踪

- **目标设置：** 名称 + 金额 + 截止日期
- **智能计算：** AI 自动计算每周存钱目标
- **进度展示：** 首页小圆环显示进度
- **周报追踪：** 对比实际储蓄 vs 目标，虹夏语气鼓励

### 7. 延迟消费管理

- **多方式管理：** 花呗、美团月付、信用卡等
- **还款提醒：** 还款日前 3 天、1 天站内通知
- **警告阈值：** 当月延迟消费总额超限提醒
- **月度统计：** 各方式待还总额

### 8. 激励系统

- **连续记账天数：** 每日首次记账计数
- **首页展示：** 打卡卡片显示连续天数
- **中断重置：** 超过一天未记账则重置为 1

---

## 云函数列表

| 函数名 | 功能 | 触发方式 |
|--------|------|---------|
| `login` | 用户登录，获取 openid | 小程序启动时 |
| `initCategories` | 初始化预设分类 | 首次登录时 |
| `aiParse` | AI 解析自然语言/语音记账 | 用户记账时 |
| `generateReport` | 生成周报/月报 + AI 分析 | 定时触发 (周日 20:00 / 月末 20:00) |
| `generateDiary` | 生成 AI 消费日记 | 用户手动触发 |
| `checkReminders` | 检查还款提醒 | 定时触发 (每日 9:00) |
| `savingsGoal` | 存钱目标 CRUD | 用户操作时 |

---

## 数据库设计

### 核心数据表

#### bills (流水记录)
- 唯一数据源，所有统计实时计算
- 金额以分为单位存储 (避免浮点精度问题)
- 支持即时消费和延迟消费

#### categories (收支分类)
- 预设分类：餐饮、交通、购物、住房、娱乐、医疗、教育、人情、日用、其他
- 支持用户自定义分类
- 分类预算上限设置

#### budgets (预算设置)
- 按月存储总预算
- 首月按剩余天数折算

#### reports (报告快照)
- 存储已生成的周报/月报
- 包含统计数据 + AI 建议
- 支持历史回溯

#### deferred_modes (延迟消费方式)
- 用户自定义延迟消费方式
- 还款日 + 警告阈值

#### notifications (站内通知)
- 还款提醒、预算告警、报告生成、阈值警告
- 保留 30 天，超期自动清理

#### user_profile (用户扩展信息)
- 连续记账天数
- 最后记账日期

#### ai_diaries (AI 消费日记)
- 每日最多一条
- 自动清理 15 天前记录

#### savings_goals (存钱目标)
- 目标金额、截止日期
- 当前进度、每周目标

---

## 页面结构

```
pages/
├── index/              # 首页 (概览、预算进度、流水列表)
├── record/             # 记账页 (AI/语音/手动)
├── report/             # 报表列表
├── report-detail/      # 报表详情
├── category-compare/   # 分类纵向对比
├── profile/            # 设置页
├── notifications/      # 通知列表
├── categories/         # 分类管理
├── deferred-modes/     # 延迟消费管理
├── budget/             # 预算设置
├── savings-goal/       # 存钱目标
├── bill-edit/          # 账单编辑
├── diary/              # 消费日记中心 (入口页)
├── diary-write/        # 写日记页
└── diary-history/      # 日记历史
```

---

## 技术要点

### 前端
- **框架：** 微信小程序原生开发
- **样式：** WXSS + CSS 变量系统
- **状态管理：** 全局 globalData
- **Canvas：** 圆环进度条绘制

### 后端
- **云函数：** Node.js + wx-server-sdk
- **数据库：** 微信云数据库 (NoSQL)
- **定时任务：** 云函数定时触发器

### AI 集成
- **API：** DeepSeek Chat API
- **调用方式：** 云函数中转 (HTTPS)
- **超时设置：** 5-15 秒
- **降级策略：** AI 失败自动切换手动录入

### 数据安全
- **金额存储：** 整数分为单位
- **用户隔离：** openid 作为用户标识
- **权限控制：** 云数据库权限规则

---

## 设计原则

### UI 设计
- **动漫风格做"表情"，记账功能做"大脑"**
- 卡片圆角 12rpx + 右上角切角
- 角色色系极淡投影
- 去掉横线分隔，用间距分隔

### 角色使用边界
- ✅ 允许：TabBar 大头照、Toast 小头像、空状态插图、卡片装饰
- ❌ 禁止：角色立绘占据内容区、拿乐器、动画特效、大面积插画

### AI 语言规则
- **主体使用中文**
- 少量加入日语语气词点缀 (〜、ね、よ、かな)
- 可偶尔出现日语日常词
- 禁止整句日语
- 日语占比不超过 10-15%

---

## 开发历史

### 最近提交 (近 15 次)
1. `598833e` - refactor: diary split into hub/write/history pages, add 15-day auto cleanup
2. `0304b42` - fix: always show history section with empty state on diary page
3. `7dc4455` - fix: wait for login in loadHistory, exclude today from history list
4. `8c514cf` - fix: diary expense field naming, add income display, store income in DB
5. `4f226aa` - fix: viewable diary history, remove double ¥ symbol
6. `50bb675` - feat: upgrade Ryo prompt to 'broke artist' persona with weird philosophy
7. `98e4de9` - fix: Ryo personality analysis output Chinese-only, labels in Chinese
8. `e3ff4d8` - feat: upgrade all four character role prompts with detailed definitions
9. `5a827fb` - feat: upgrade Kita diary prompt with detailed character definition
10. `6e958a5` - fix: diary language Chinese-first, Japanese tone particles only
11. `653171b` - fix: use cloud function return data directly for diary display
12. `b79ae3d` - fix: sort recent bills by date desc, same-date by created_at asc
13. `31ed5c6` - feat: add report delete button and auto-invalidate when bills are added/modified/deleted
14. `679527f` - feat: add savings goal tracking with cloud function, page, home ring, and report integration
15. `c69d4a7` - feat: add AI spending diary cloud function, page, and home entry

---

## 文档结构

```
docs/superpowers/
├── plans/
│   ├── 2026-05-24-personal-finance-tracker-plan.md
│   ├── 2026-05-24-bocchi-the-rock-ui-plan.md
│   └── 2026-05-24-ai-features-expansion-plan.md
└── specs/
    ├── 2026-05-24-personal-finance-tracker-design.md
    ├── 2026-05-24-bocchi-the-rock-ui-design.md
    └── 2026-05-24-ai-features-expansion-design.md
```

---

## 环境配置

### 微信云开发
- **环境 ID：** cloud1-d5gdkokixe9355996
- **AppID：** wxcf5e43cd9fab8a31
- **项目名称：** finance-tracker

### 环境变量
- `DEEPSEEK_API_KEY` - DeepSeek API 密钥 (云函数环境变量)

---

## 特色亮点

1. **动漫主题深度融合：** 不仅是换皮，四个角色的性格融入 AI 输出语气
2. **AI 能力全面集成：** 从记账解析到消费分析，7 个场景使用 AI
3. **角色化 AI 输出：** 每个 AI 功能都有对应角色的语气和性格
4. **数据驱动决策：** 异常预警、人格分析基于真实数据规则
5. **用户体验优化：** AI 失败自动降级、首月预算折算、连续记账激励
6. **视觉设计克制：** 角色元素点缀而不干扰功能
7. **中日混合语言：** 自然的语言风格，不过度二次元

---

## 待优化方向

1. **离线能力：** 当前需联网使用，可考虑本地缓存
2. **数据导出：** 支持导出 Excel/CSV
3. **多账本：** 支持家庭账本、旅行账本等
4. **图表增强：** 更多可视化图表类型
5. **社交功能：** 好友对比、排行榜（可选）
6. **深夜消费标签：** 需记录交易时间戳
7. **预算建议：** AI 根据历史数据推荐预算

---

## 总结

这是一个功能完整、设计精美、AI 深度集成的个人收支管理小程序。通过《孤独摇滚！》主题包装，将枯燥的记账变得有趣且有陪伴感。DeepSeek AI 的集成不仅降低了记账门槛，还提供了有价值的消费洞察。

**核心价值：** 让记账变得简单、有趣、有洞察。
