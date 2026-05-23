const db = wx.cloud.database();
const { centsToYuan } = require('../../utils/format');

Page({
  data: { categories: [], categoryNames: [], selectedIndex: 0, compareData: [] },

  onLoad() { this.loadCategories(); },

  async loadCategories() {
    const app = getApp();
    const res = await db.collection('categories')
      .where({ user_id: app.globalData.openid, type: 'expense' }).get();
    this.setData({ categories: res.data, categoryNames: res.data.map((c) => c.name) });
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
      months.push({ year: adjY, month: adjM, label: `${adjY}年${adjM}月` });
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
