const db = wx.cloud.database();
const { formatMoney } = require('../../utils/format');

Page({
  data: { diary: null, diaryDate: '', diaryExpense: '', diaryIncome: '', history: [], loading: false, viewingHistory: false },

  onShow() { this.loadHistory(); this.loadToday(); },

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
        viewingHistory: false,
      });
    }
  },

  async loadHistory() {
    const app = getApp();
    if (app.globalData.loginPromise) await app.globalData.loginPromise;
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const res = await db.collection('ai_diaries')
      .where({ user_id: app.globalData.openid })
      .orderBy('date', 'desc').limit(20).get();
    // 排除今日日记（已在上方卡片显示）
    const history = res.data
      .filter(d => new Date(d.date) < todayStart)
      .map(d => ({
        ...d,
        dateStr: new Date(d.date).toLocaleDateString('zh-CN', { month: 'long', day: 'numeric' }),
        preview: d.content ? d.content.slice(0, 40) + '...' : '',
      }));
    this.setData({ history });
  },

  async viewDiary(e) {
    const id = e.currentTarget.dataset.id;
    const res = await db.collection('ai_diaries').doc(id).get();
    if (res.data) {
      const d = res.data;
      const dt = new Date(d.date);
      this.setData({
        diary: d,
        diaryDate: `${dt.getMonth() + 1}月${dt.getDate()}日`,
        diaryExpense: formatMoney(d.total_expense || 0),
        diaryIncome: formatMoney(d.total_income || 0),
        viewingHistory: true,
      });
    }
  },

  showToday() {
    this.loadToday();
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
          viewingHistory: false,
        });
        wx.showToast({ title: '日記ができた！', icon: 'success' });
        this.loadHistory();
      } else {
        wx.showToast({ title: res.result.error, icon: 'none' });
      }
    } catch {
      wx.showToast({ title: '生成失败', icon: 'none' });
    }
    this.setData({ loading: false });
  },
});
