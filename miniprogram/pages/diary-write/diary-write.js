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
        diary: { _id: d._id, content: d.content },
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
          diary: { _id: d._id, content: d.content },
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

  async deleteDiary() {
    const diaryId = this.data.diary?._id;
    if (!diaryId) return;
    const res = await wx.showModal({ title: '削除確認', content: '删除这篇日记？不可恢复。' });
    if (!res.confirm) return;
    try {
      await db.collection('ai_diaries').doc(diaryId).remove();
      this.setData({ diary: null, isSaved: false });
      wx.showToast({ title: '已删除', icon: 'success' });
    } catch {
      wx.showToast({ title: '删除失败', icon: 'none' });
    }
  },

  async saveDiary() {
    const diaryId = this.data.diary?._id;
    if (!diaryId) {
      wx.showToast({ title: '日记记录未找到，请先生成', icon: 'none' });
      return;
    }

    try {
      await db.collection('ai_diaries').doc(diaryId).update({
        data: { is_saved: true },
      });
      this.setData({ isSaved: true });
      wx.showToast({ title: '保存成功！', icon: 'success' });
    } catch (err) {
      console.error('saveDiary error:', err);
      wx.showToast({ title: '保存失败，请重试', icon: 'none' });
    }
  },
});
