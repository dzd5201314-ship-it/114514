const db = wx.cloud.database();

const TYPE_MAP = {
  repayment: '还款提醒',
  budget_alert: '预算预警',
  report: '报表通知',
  threshold_warning: '额度警告',
};

Page({
  data: { notifications: [] },

  onShow() { this.loadNotifications(); },

  async loadNotifications() {
    const app = getApp();
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const res = await db.collection('notifications')
      .where({
        user_id: app.globalData.openid,
        created_at: db.command.gte(thirtyDaysAgo),
      })
      .orderBy('created_at', 'desc')
      .get();

    const notifications = res.data.map((n) => ({
      ...n,
      typeText: TYPE_MAP[n.type] || n.type,
      timeStr: this.formatTime(n.created_at),
    }));

    this.setData({ notifications });

    // Mark all as read
    const unreadIds = res.data.filter((n) => !n.is_read).map((n) => n._id);
    if (unreadIds.length > 0) {
      const batch = unreadIds.map((id) =>
        db.collection('notifications').doc(id).update({ data: { is_read: true } })
      );
      await Promise.all(batch);
    }
  },

  formatTime(date) {
    const d = new Date(date);
    const now = new Date();
    const diff = now - d;
    if (diff < 3600000) return `${Math.floor(diff / 60000)}分钟前`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}小时前`;
    return `${d.getMonth() + 1}月${d.getDate()}日`;
  },
});
