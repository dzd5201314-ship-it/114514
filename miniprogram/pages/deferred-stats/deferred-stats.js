const db = wx.cloud.database();
const { formatMoney } = require('../../utils/format');

Page({
  data: {
    totalStr: '¥0.00',
    modes: [],
    monthLabel: '',
    year: 0,
    month: 0,
  },

  onShow() {
    const now = new Date();
    this.setData({ year: now.getFullYear(), month: now.getMonth() + 1 });
    this.loadData();
  },

  async loadData() {
    const app = getApp();
    if (app.globalData.loginPromise) await app.globalData.loginPromise;
    const { year, month } = this.data;

    const start = new Date(year, month - 1, 1);
    const end = new Date(year, month, 0, 23, 59, 59, 999);
    this.setData({ monthLabel: `${year}年${month}月` });

    // 获取延迟消费方式列表
    const modeRes = await db.collection('deferred_modes')
      .where({ user_id: app.globalData.openid }).get();
    const modeMap = {};
    modeRes.data.forEach(m => { modeMap[m._id] = m; });

    // 查询本月所有延迟消费账单
    const bills = await db.collection('bills')
      .where({
        user_id: app.globalData.openid,
        is_expense: true,
        deferred_mode_id: db.command.neq(''),
        date: db.command.gte(start).and(db.command.lte(end)),
      }).get();

    const byMode = {};
    bills.data.forEach(b => {
      if (!byMode[b.deferred_mode_id]) byMode[b.deferred_mode_id] = 0;
      byMode[b.deferred_mode_id] += b.amount;
    });

    const total = Object.values(byMode).reduce((s, a) => s + a, 0);
    const maxAmt = Math.max(...Object.values(byMode), 1);

    const modes = Object.entries(byMode).map(([modeId, amount]) => {
      const m = modeMap[modeId] || { name: '已删除的方式', alert_threshold: 0 };
      const pct = Math.round(amount / maxAmt * 100);
      let barClass = 'normal';
      if (m.alert_threshold > 0 && amount >= m.alert_threshold) barClass = 'over';
      else if (m.alert_threshold > 0 && amount >= m.alert_threshold * 0.8) barClass = 'warn';
      return {
        name: m.name,
        amountStr: formatMoney(amount),
        percent: pct,
        barClass,
        threshold: m.alert_threshold,
        thresholdStr: m.alert_threshold > 0 ? formatMoney(m.alert_threshold) : '',
        isOver: barClass === 'over',
        isNear: barClass === 'warn',
      };
    });

    this.setData({ totalStr: formatMoney(total), modes });
  },

  prevMonth() {
    let { year, month } = this.data;
    month--;
    if (month <= 0) { month = 12; year--; }
    this.setData({ year, month });
    this.loadData();
  },

  nextMonth() {
    const now = new Date();
    let { year, month } = this.data;
    if (year === now.getFullYear() && month === now.getMonth() + 1) return;
    month++;
    if (month > 12) { month = 1; year++; }
    this.setData({ year, month });
    this.loadData();
  },
});
