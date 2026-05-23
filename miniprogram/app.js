App({
  onLaunch() {
    if (!wx.cloud) {
      console.error('请使用 2.2.3 或以上的基础库以使用云能力');
      return;
    }
    wx.cloud.init({
      env: 'your-env-id',
      traceUser: true,
    });
    this.globalData.loginPromise = this.autoLogin();
  },

  autoLogin() {
    return new Promise((resolve, reject) => {
      wx.cloud.callFunction({
        name: 'login',
        success: (res) => {
          this.globalData.openid = res.result.openid;
          wx.cloud.callFunction({
            name: 'initCategories',
            fail: (err) => console.error('分类初始化失败:', err),
          });
          resolve(res.result.openid);
        },
        fail: (err) => {
          wx.showToast({ title: '登录失败，请重试', icon: 'none' });
          reject(err);
        },
      });
    });
  },

  globalData: {
    openid: '',
    userProfile: null,
    loginPromise: null,
  },
});
