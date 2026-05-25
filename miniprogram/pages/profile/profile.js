Page({
  data: { unreadCount: 0 },

  onShow() { this.loadUnreadCount(); },

  async loadUnreadCount() {
    const db = wx.cloud.database();
    const app = getApp();
    const res = await db.collection('notifications')
      .where({ user_id: app.globalData.openid, is_read: false }).count();
    this.setData({ unreadCount: res.total });
  },

  goCategories() { wx.navigateTo({ url: '/pages/categories/categories' }); },
  goDeferredModes() { wx.navigateTo({ url: '/pages/deferred-modes/deferred-modes' }); },
  goBudget() { wx.navigateTo({ url: '/pages/budget/budget' }); },
  goDeferredStats() { wx.navigateTo({ url: '/pages/deferred-stats/deferred-stats' }); },
  goSavingsGoal() { wx.navigateTo({ url: '/pages/savings-goal/savings-goal' }); },
  goNotifications() { wx.navigateTo({ url: '/pages/notifications/notifications' }); },
  goAbout() { wx.showModal({ title: '收支助手', content: 'v1.0.0\n个人收支管理工具', showCancel: false }); },
});
