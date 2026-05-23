const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;

exports.main = async () => {
  try {
    const now = new Date();
    const today = now.getDate();

    const allModes = await db.collection('deferred_modes').get();

    for (const mode of allModes.data) {
      let daysUntilRepay = mode.repayment_day - today;
      if (daysUntilRepay < 0) daysUntilRepay += 30;

      if (daysUntilRepay !== 3 && daysUntilRepay !== 1) continue;

      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
      const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);

      const bills = await db.collection('bills')
        .where({
          user_id: mode.user_id,
          deferred_mode_id: mode._id,
          date: _.gte(monthStart).and(_.lte(monthEnd)),
        }).get();

      const totalDeferred = bills.data.reduce((s, b) => s + b.amount, 0);

      await db.collection('notifications').add({
        data: {
          user_id: mode.user_id, _openid: mode.user_id, type: 'repayment',
          title: `${mode.name} 还款提醒`,
          content: `距离还款日还有 ${daysUntilRepay} 天，当前待还 ¥${(totalDeferred / 100).toFixed(2)}`,
          is_read: false, created_at: new Date(),
        },
      });

      if (mode.alert_threshold > 0 && totalDeferred >= mode.alert_threshold) {
        await db.collection('notifications').add({
          data: {
            user_id: mode.user_id, _openid: mode.user_id, type: 'threshold_warning',
            title: `${mode.name} 超出阈值`,
            content: `本月 ${mode.name} 消费 ¥${(totalDeferred / 100).toFixed(2)}，已超过设定的警告阈值 ¥${(mode.alert_threshold / 100).toFixed(2)}，请注意下月还款压力`,
            is_read: false, created_at: new Date(),
          },
        });
      }
    }

    // Clean up old notifications
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    await db.collection('notifications')
      .where({ created_at: _.lt(thirtyDaysAgo) })
      .remove();

    return { success: true, checkedAt: new Date() };
  } catch (err) {
    console.error('checkReminders failed:', err.message);
    return { success: false, error: err.message };
  }
};
