const defaultAvatar = 'cloud://default-avatar.png';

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
    this.autoLogin();
  },

  autoLogin() {
    wx.cloud.callFunction({
      name: 'login',
      success: (res) => {
        this.globalData.openid = res.result.openid;
      },
      fail: () => {
        wx.showToast({ title: '登录失败，请重试', icon: 'none' });
      },
    });
  },

  globalData: {
    openid: '',
    userProfile: null,
  },
});
