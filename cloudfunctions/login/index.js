const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext();
  const profile = await db.collection('user_profile')
    .where({ user_id: OPENID })
    .get();
  if (profile.data.length === 0) {
    await db.collection('user_profile').add({
      data: {
        user_id: OPENID,
        streak_days: 0,
        last_record_date: null,
        created_at: new Date(),
      },
    });
  }
  return { openid: OPENID };
};
