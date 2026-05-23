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

  onShow() { this.loadAll(); },

  async loadAll() {
    const app = getApp();
    // Wait for login to complete before loading data
    if (app.globalData.loginPromise) {
      await app.globalData.loginPromise;
    }
    const now = new Date();
    const { start, end } = getMonthRange(now.getFullYear(), now.getMonth() + 1);
    await Promise.all([
      this.loadProfile(),
      this.loadMonthStats(start, end),
      this.loadBudget(now),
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
    wx.navigateTo({ url: '/pages/notifications/notifications' });
  },

  onPullDownRefresh() {
    this.loadAll().then(() => wx.stopPullDownRefresh());
  },
});
