const db = wx.cloud.database();
const { centsToYuan } = require('../../utils/format');

Page({
  data: { reports: [] },

  onShow() { this.loadReports(); },

  async loadReports() {
    const app = getApp();
    const res = await db.collection('reports')
      .where({ user_id: app.globalData.openid })
      .orderBy('created_at', 'desc')
      .limit(50)
      .get();

    const reports = res.data.map((r) => {
      const start = new Date(r.period_start);
      const end = new Date(r.period_end);
      return {
        ...r,
        periodLabel: `${start.getMonth() + 1}/${start.getDate()} - ${end.getMonth() + 1}/${end.getDate()}`,
        expenseStr: centsToYuan(r.content?.totalExpense || 0),
        timeStr: this.formatTime(r.created_at),
      };
    });
    this.setData({ reports });
  },

  viewReport(e) {
    wx.navigateTo({ url: `/pages/report-detail/report-detail?id=${e.currentTarget.dataset.id}` });
  },

  goCompare() { wx.navigateTo({ url: '/pages/category-compare/category-compare' }); },

  async generateCurrentReport() {
    wx.showLoading({ title: '生成中...' });
    try {
      await wx.cloud.callFunction({ name: 'generateReport', data: { type: 'weekly' } });
      wx.hideLoading();
      wx.showToast({ title: '报告已刷新', icon: 'success' });
      this.loadReports();
    } catch {
      wx.hideLoading();
      wx.showToast({ title: '生成失败', icon: 'none' });
    }
  },

  async deleteReport(e) {
    const id = e.currentTarget.dataset.id;
    const res = await wx.showModal({ title: '削除確認', content: '删除这份报告？不会影响账单数据。' });
    if (!res.confirm) return;
    try {
      await db.collection('reports').doc(id).remove();
      wx.showToast({ title: '已删除', icon: 'success' });
      this.loadReports();
    } catch {
      wx.showToast({ title: '删除失败', icon: 'none' });
    }
  },

  formatTime(date) {
    const d = new Date(date);
    return `${d.getMonth() + 1}月${d.getDate()}日 ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
  },
});
