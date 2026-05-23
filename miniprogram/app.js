App({
  onLaunch() {
    console.log('[APP] onLaunch start');
    if (!wx.cloud) {
      console.error('请使用 2.2.3 或以上的基础库以使用云能力');
      return;
    }
    wx.cloud.init({
      env: 'cloud1-d5gdkokixe9355996',
      traceUser: true,
    });
    console.log('[APP] cloud.init done, calling login...');
    this.globalData.loginPromise = this.autoLogin();
  },

  autoLogin() {
    return new Promise((resolve, reject) => {
      wx.cloud.callFunction({
        name: 'login',
        success: (res) => {
          console.log('[APP] login success:', res.result);
          this.globalData.openid = res.result.openid;
          console.log('[APP] calling initCategories...');
          wx.cloud.callFunction({
            name: 'initCategories',
            success: (r) => console.log('[APP] initCategories success:', r.result),
            fail: (err) => console.error('[APP] initCategories fail:', err),
          });
          resolve(res.result.openid);
        },
        fail: (err) => {
          console.error('[APP] login fail:', err);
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