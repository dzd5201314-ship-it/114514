const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

exports.main = async (event, context) => {
  try {
    const { OPENID } = cloud.getWXContext();
    if (!OPENID) return { success: false, error: '无法获取用户身份' };

    const profile = await db.collection('user_profile')
      .where({ user_id: OPENID })
      .get();
    if (profile.data.length === 0) {
      await db.collection('user_profile').add({
        data: {
          user_id: OPENID,
          _openid: OPENID,
          streak_days: 0,
          last_record_date: null,
          created_at: new Date(),
        },
      });
    }
    return { success: true, openid: OPENID };
  } catch (err) {
    return { success: false, error: err.message || '登录失败' };
  }
};
