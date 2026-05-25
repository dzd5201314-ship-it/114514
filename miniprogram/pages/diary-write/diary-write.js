const db = wx.cloud.database();
const { formatMoney } = require('../../utils/format');

Page({
  data: { diary: null, diaryDate: '', diaryExpense: '', diaryIncome: '', loading: false, isSaved: false },

  onShow() { this.loadToday(); },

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
        diaryIncome: formatMoney(d.total_income || 0),
        isSaved: d.is_saved || false,
      });
    } else {
      this.setData({ diary: null, isSaved: false });
    }
  },

  async generateDiary() {
    this.setData({ loading: true });
    try {
      const res = await wx.cloud.callFunction({ name: 'generateDiary' });
      if (res.result.success) {
        const d = res.result.data;
        const t = new Date();
        this.setData({
          diary: d,
          diaryDate: `${t.getMonth() + 1}月${t.getDate()}日`,
          diaryExpense: formatMoney(d.total_expense || 0),
          diaryIncome: formatMoney(d.total_income || 0),
          isSaved: false,
        });
        wx.showToast({ title: '日記ができた！', icon: 'success' });
      } else {
        wx.showToast({ title: res.result.error, icon: 'none' });
      }
    } catch {
      wx.showToast({ title: '生成失败', icon: 'none' });
    }
    this.setData({ loading: false });
  },

  async saveDiary() {
    if (!this.data.diary) {
      wx.showToast({ title: '请先生成日记', icon: 'none' });
      return;
    }

    try {
      const app = getApp();
      if (app.globalData.loginPromise) await app.globalData.loginPromise;
      const today = new Date();
      const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
      const end = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 23, 59, 59, 999);

      const res = await db.collection('ai_diaries')
        .where({ user_id: app.globalData.openid, date: db.command.gte(start).and(db.command.lte(end)) }).get();

      if (res.data.length > 0) {
        await db.collection('ai_diaries').doc(res.data[0]._id).update({
          data: { is_saved: true },
        });
        this.setData({ isSaved: true });
        wx.showToast({ title: '保存成功！', icon: 'success' });
      } else {
        wx.showToast({ title: '日记记录未找到，请先生成', icon: 'none' });
      }
    } catch (err) {
      console.error('saveDiary error:', err);
      wx.showToast({ title: '保存失败，请重试', icon: 'none' });
    }
  },
});
