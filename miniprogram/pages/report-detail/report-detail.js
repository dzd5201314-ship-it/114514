const db = wx.cloud.database();
const { centsToYuan } = require('../../utils/format');

Page({
  data: { report: {} },

  onLoad(options) { this.loadReport(options.id); },

  async loadReport(id) {
    const res = await db.collection('reports').doc(id).get();
    const r = res.data;
    const content = r.content || {};

    const prevExpense = content.prevTotalExpense || 0;
    const totalExpense = content.totalExpense || 0;
    let changeText = '无上期数据';
    let changeDirection = '';
    if (prevExpense > 0) {
      const pct = Math.round(((totalExpense - prevExpense) / prevExpense) * 100);
      changeText = pct >= 0 ? `+${pct}%` : `${pct}%`;
      changeDirection = pct >= 0 ? 'expense' : 'income';
    }

    this.setData({
      report: {
        ...r,
        typeText: r.type === 'weekly' ? '周报' : '月报',
        expenseStr: centsToYuan(totalExpense),
        incomeStr: centsToYuan(content.totalIncome || 0),
        periodLabel: `${new Date(r.period_start).getMonth() + 1}/${new Date(r.period_start).getDate()} - ${new Date(r.period_end).getMonth() + 1}/${new Date(r.period_end).getDate()}`,
        topCategories: (content.topCategories || []).map((c) => ({ ...c, amountStr: centsToYuan(c.amount) })),
        aiAdvice: r.ai_advice,
        changeText, changeDirection,
      },
    });
  },
});
