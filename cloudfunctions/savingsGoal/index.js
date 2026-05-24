const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext();
  const { action, data } = event;

  try {
    switch (action) {
      case 'create': {
        const { name, target_amount, deadline } = data;
        const weeks = Math.max(1, Math.ceil((new Date(deadline) - new Date()) / (7 * 86400000)));
        const weekly_target = Math.round(target_amount / weeks);
        const res = await db.collection('savings_goals').add({
          data: { user_id: OPENID, name, target_amount, deadline: new Date(deadline), current_amount: 0, weekly_target, created_at: new Date() },
        });
        return { success: true, _id: res._id };
      }
      case 'update': {
        const { _id, current_amount } = data;
        await db.collection('savings_goals').doc(_id).update({ data: { current_amount } });
        return { success: true };
      }
      case 'get': {
        const res = await db.collection('savings_goals')
          .where({ user_id: OPENID }).orderBy('created_at', 'desc').limit(1).get();
        return { success: true, data: res.data[0] || null };
      }
      case 'delete': {
        await db.collection('savings_goals').doc(data._id).remove();
        return { success: true };
      }
      default:
        return { success: false, error: '未知操作' };
    }
  } catch (err) {
    return { success: false, error: err.message };
  }
};
