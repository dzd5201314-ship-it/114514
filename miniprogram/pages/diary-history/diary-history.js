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
      ...d,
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
        selected: d,
        selectedDate: `${dt.getMonth() + 1}月${dt.getDate()}日`,
        selectedExpense: formatMoney(d.total_expense || 0),
        selectedIncome: formatMoney(d.total_income || 0),
      });
    }
  },

  closeDetail() { this.setData({ selected: null }); },
});
