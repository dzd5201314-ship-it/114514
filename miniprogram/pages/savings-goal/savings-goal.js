const db = wx.cloud.database();
const { formatMoney, centsToYuan, yuanToCents } = require('../../utils/format');

Page({
  data: {
    goal: null, name: '', targetAmount: '', deadline: '',
    goalPct: 0, goalCurrentStr: '', goalTargetStr: '', goalWeeklyStr: '', goalDeadlineStr: '',
  },

  onShow() { this.loadGoal(); },

  async loadGoal() {
    const app = getApp();
    if (app.globalData.loginPromise) await app.globalData.loginPromise;
    const res = await wx.cloud.callFunction({ name: 'savingsGoal', data: { action: 'get' } });
    if (res.result.success && res.result.data) {
      const g = res.result.data;
      const pct = g.target_amount > 0 ? Math.min(100, Math.round(g.current_amount / g.target_amount * 100)) : 0;
      this.setData({
        goal: { _id: g._id, name: g.name },
        goalPct: pct,
        goalCurrentStr: formatMoney(g.current_amount),
        goalTargetStr: formatMoney(g.target_amount),
        goalWeeklyStr: formatMoney(g.weekly_target),
        goalDeadlineStr: new Date(g.deadline).toLocaleDateString('zh-CN'),
      });
      if (pct > 0) setTimeout(() => this.drawGoalRing(pct), 200);
    }
  },

  onNameInput(e) { this.setData({ name: e.detail.value }); },
  onTargetInput(e) { this.setData({ targetAmount: e.detail.value }); },
  onDeadlineChange(e) { this.setData({ deadline: e.detail.value }); },

  async createGoal() {
    const { name, targetAmount, deadline } = this.data;
    if (!name || !targetAmount || !deadline) {
      wx.showToast({ title: '请完整填写', icon: 'none' }); return;
    }
    const res = await wx.cloud.callFunction({
      name: 'savingsGoal',
      data: { action: 'create', data: { name, target_amount: yuanToCents(targetAmount), deadline } },
    });
    if (res.result.success) {
      wx.showToast({ title: '目標を設定した！', icon: 'success' });
      this.loadGoal();
    }
  },

  async deleteGoal() {
    const r = await wx.showModal({ title: '確認', content: '删除这个目标吗？' });
    if (!r.confirm) return;
    await wx.cloud.callFunction({ name: 'savingsGoal', data: { action: 'delete', data: { _id: this.data.goal._id } } });
    this.setData({ goal: null });
  },

  drawGoalRing(percent) {
    const query = wx.createSelectorQuery();
    query.select('#goalRing').fields({ node: true, size: true }).exec((res) => {
      if (!res[0]?.node) return;
      const canvas = res[0].node;
      const ctx = canvas.getContext('2d');
      const dpr = wx.getSystemInfoSync().pixelRatio;
      const size = 160;
      canvas.width = size * dpr; canvas.height = size * dpr;
      ctx.scale(dpr, dpr);
      const cx = size / 2, cy = size / 2, r = size / 2 - 8;
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.lineWidth = 10; ctx.strokeStyle = '#F0E0E8'; ctx.stroke();
      const endAngle = -Math.PI/2 + Math.PI*2*Math.min(percent,100)/100;
      ctx.beginPath(); ctx.arc(cx, cy, r, -Math.PI/2, endAngle);
      ctx.lineWidth = 10; ctx.strokeStyle = '#F5A623'; ctx.lineCap = 'round'; ctx.stroke();
    });
  },
});
