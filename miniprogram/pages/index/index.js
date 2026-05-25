const { formatMoney, getMonthRange } = require('../../utils/format');
const db = wx.cloud.database();

Page({
  data: {
    streakDays: 0,
    monthExpenseStr: '¥0.00',
    monthIncomeStr: '¥0.00',
    balanceStr: '¥0.00',
    budgetPercent: 0,
    budgetSpentStr: '',
    budgetTotalStr: '',
    budgetRemainStr: '',
    goal: null, goalPct: 0, goalCurrentStr: '', goalTargetStr: '',
    categoryBudgets: [],
    recentBills: [],
    unreadCount: 0,
  },

  onShow() { this.loadAll(); },

  async loadAll() {
    const app = getApp();
    if (app.globalData.loginPromise) {
      await app.globalData.loginPromise;
    }
    const now = new Date();
    const { start, end } = getMonthRange(now.getFullYear(), now.getMonth() + 1);
    await Promise.all([
      this.loadProfile(),
      this.loadMonthStats(start, end),
      this.loadBudget(now),
      this.loadGoal(),
      this.loadCategoryBudgets(start, end),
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
    this.setData({
      monthExpenseStr: formatMoney(expense),
      monthIncomeStr: formatMoney(income),
      balanceStr: formatMoney(income - expense),
      _monthExpense: expense,
      _monthIncome: income,
    });
  },

  async loadBudget(now) {
    const app = getApp();
    const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const res = await db.collection('budgets')
      .where({ user_id: app.globalData.openid, month }).get();
    const expense = this.data._monthExpense || 0;
    if (res.data.length > 0 && res.data[0].total_budget > 0) {
      const total = res.data[0].total_budget;
      const pct = Math.round((expense / total) * 100);
      this.setData({
        budgetPercent: pct,
        budgetSpentStr: formatMoney(expense),
        budgetTotalStr: formatMoney(total),
        budgetRemainStr: pct >= 100 ? '已超支' : '剩余 ' + formatMoney(total - expense),
      });
      if (pct > 0) {
        setTimeout(() => this.drawBudgetRing(pct), 200);
      }
    } else {
      this.setData({ budgetPercent: 0 });
    }
  },

  async loadCategoryBudgets(start, end) {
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
        _id: cat._id, name: cat.name, limit: cat.budget_limit, spent,
        spentStr: formatMoney(spent),
        limitStr: formatMoney(cat.budget_limit),
        percent: cat.budget_limit > 0 ? Math.round((spent / cat.budget_limit) * 100) : 0,
      };
    });
    this.setData({ categoryBudgets: catBudgets });
  },

  async loadRecentBills() {
    const app = getApp();
    const res = await db.collection('bills')
      .where({ user_id: app.globalData.openid })
      .orderBy('date', 'desc').limit(30).get();

    const catRes = await db.collection('categories')
      .where({ user_id: app.globalData.openid }).get();
    const catMap = {};
    catRes.data.forEach((c) => { catMap[c._id] = c.name; });

    // 按日期分组，同一天内按录入时间升序（早录入在上）
    const grouped = {};
    for (const b of res.data) {
      const dateKey = new Date(b.date).toDateString();
      if (!grouped[dateKey]) grouped[dateKey] = [];
      grouped[dateKey].push(b);
    }
    const sorted = [];
    for (const [, group] of Object.entries(grouped)) {
      group.sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
      sorted.push(...group);
    }

    const bills = sorted.slice(0, 15).map((b) => ({
      _id: b._id,
      categoryName: catMap[b.category_id] || '未知',
      remark: b.remark,
      is_expense: b.is_expense,
      amountStr: (b.is_expense ? '-' : '+') + formatMoney(b.amount),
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
        let color = '#E95295';
        if (percent >= 100) color = '#E85D75';
        else if (percent >= 80) color = '#F5A623';

        ctx.beginPath();
        ctx.arc(cx, cy, r, -Math.PI / 2, endAngle);
        ctx.lineWidth = lineWidth;
        ctx.strokeStyle = color;
        ctx.lineCap = 'round';
        ctx.stroke();
      });
  },

  async loadGoal() {
    const app = getApp();
    const res = await wx.cloud.callFunction({ name: 'savingsGoal', data: { action: 'get' } });
    if (res.result.success && res.result.data) {
      const g = res.result.data;
      const pct = g.target_amount > 0 ? Math.min(100, Math.round(g.current_amount / g.target_amount * 100)) : 0;
      this.setData({
        goal: { _id: g._id, name: g.name },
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

  goNotifications() {
    wx.navigateTo({ url: '/pages/notifications/notifications' });
  },

  goDiary() {
    wx.navigateTo({ url: '/pages/diary/diary' });
  },

  editBill(e) {
    const id = e.currentTarget.dataset.id;
    wx.navigateTo({ url: '/pages/bill-edit/bill-edit?id=' + id });
  },

  onPullDownRefresh() {
    this.loadAll().then(() => wx.stopPullDownRefresh());
  },
});
