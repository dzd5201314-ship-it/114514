const db = wx.cloud.database();
const { centsToYuan, yuanToCents } = require('../../utils/format');

Page({
  data: { totalBudgetYuan: '', categories: [] },

  onShow() { this.loadData(); },

  async loadData() {
    const app = getApp();
    if (app.globalData.loginPromise) {
      await app.globalData.loginPromise;
    }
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
        data: { user_id: app.globalData.openid, month, total_budget: totalBudget, created_at: new Date() },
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
