const db = wx.cloud.database();
const { centsToYuan } = require('../../utils/format');

const CHART_COLORS = [
  '#E95295', '#F5A623', '#5B8DEF', '#E85D75', '#A29BFE',
  '#FD79A8', '#00CEC9', '#FDCB6E', '#74B9FF', '#55EFC4',
];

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

    // Build chart data from byCategory
    const byCategory = content.byCategory || {};
    const chartData = [];
    let colorIdx = 0;
    for (const [name, amount] of Object.entries(byCategory)) {
      if (amount > 0) {
        chartData.push({
          name,
          amount,
          amountStr: centsToYuan(amount),
          color: CHART_COLORS[colorIdx % CHART_COLORS.length],
          pct: totalExpense > 0 ? Math.round((amount / totalExpense) * 100) : 0,
        });
        colorIdx++;
      }
    }
    // Sort by amount descending
    chartData.sort((a, b) => b.amount - a.amount);
    const hasChart = chartData.length > 1;

    this.setData({
      report: {
        ...r,
        typeText: r.type === 'weekly' ? '周报' : '月报',
        expenseStr: centsToYuan(totalExpense),
        incomeStr: centsToYuan(content.totalIncome || 0),
        periodLabel: `${new Date(r.period_start).getMonth() + 1}/${new Date(r.period_start).getDate()} - ${new Date(r.period_end).getMonth() + 1}/${new Date(r.period_end).getDate()}`,
        topCategories: (content.topCategories || []).map((c) => ({ ...c, amountStr: centsToYuan(c.amount) })),
        aiAdvice: r.ai_advice,
        monthlyKeyword: r.content?.monthly_keyword || '',
        personalityLabel: r.content?.personality_label || '',
        changeText, changeDirection,
        hasChart,
        chartData,
      },
    });

    if (hasChart) {
      // Delay to let canvas mount
      setTimeout(() => this.drawPieChart(chartData, totalExpense), 200);
    }
  },

  drawPieChart(chartData, totalExpense) {
    const query = wx.createSelectorQuery();
    query.select('#pieChart')
      .fields({ node: true, size: true })
      .exec((res) => {
        if (!res[0] || !res[0].node) return;
        const canvas = res[0].node;
        const ctx = canvas.getContext('2d');
        const dpr = wx.getSystemInfoSync().pixelRatio;

        const size = 260; // display size
        canvas.width = size * dpr;
        canvas.height = size * dpr;
        ctx.scale(dpr, dpr);

        const cx = size / 2;
        const cy = size / 2;
        const r = size / 2 - 10;

        // Draw pie
        let startAngle = -Math.PI / 2;
        for (const item of chartData) {
          const sliceAngle = (item.amount / totalExpense) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.arc(cx, cy, r, startAngle, startAngle + sliceAngle);
          ctx.closePath();
          ctx.fillStyle = item.color;
          ctx.fill();
          startAngle += sliceAngle;
        }

        // Center white circle (donut effect)
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.55, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
      });
  },
});
