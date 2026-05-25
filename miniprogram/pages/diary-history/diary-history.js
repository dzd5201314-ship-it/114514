const db = wx.cloud.database();
const { formatMoney } = require('../../utils/format');

Page({
  data: { list: [], selected: null, selectedDate: '', selectedExpense: '', selectedIncome: '' },

  onShow() { this.loadList(); },

  async loadList() {
    const app = getApp();
    if (app.globalData.loginPromise) await app.globalData.loginPromise;
    const res = await db.collection('ai_diaries')
      .where({ user_id: app.globalData.openid })
      .orderBy('date', 'desc').limit(50).get();
    const list = res.data.map(d => ({
      _id: d._id,
      content: d.content,
      total_expense: d.total_expense,
      total_income: d.total_income,
      is_saved: d.is_saved,
      dateStr: new Date(d.date).toLocaleDateString('zh-CN', { month: 'long', day: 'numeric' }),
      preview: d.content ? d.content.slice(0, 40) + '...' : '',
    }));
    this.setData({ list });
  },

  async viewDetail(e) {
    const id = e.currentTarget.dataset.id;
    const res = await db.collection('ai_diaries').doc(id).get();
    if (res.data) {
      const d = res.data;
      const dt = new Date(d.date);
      this.setData({
        selected: { _id: d._id, content: d.content },
        selectedDate: `${dt.getMonth() + 1}月${dt.getDate()}日`,
        selectedExpense: formatMoney(d.total_expense || 0),
        selectedIncome: formatMoney(d.total_income || 0),
      });
    }
  },

  async deleteSelected() {
    const id = this.data.selected?._id;
    if (!id) return;
    const res = await wx.showModal({ title: '削除確認', content: '删除这篇日记？不可恢复。' });
    if (!res.confirm) return;
    try {
      await db.collection('ai_diaries').doc(id).remove();
      this.setData({ selected: null });
      wx.showToast({ title: '已删除', icon: 'success' });
      this.loadList();
    } catch {
      wx.showToast({ title: '删除失败', icon: 'none' });
    }
  },

  closeDetail() { this.setData({ selected: null }); },
});
