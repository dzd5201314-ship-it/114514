// 检查并更新连续记账天数
function calcStreak(lastRecordDate, streakDays) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  if (!lastRecordDate) {
    return { streakDays: 1, lastRecordDate: today };
  }

  const last = new Date(lastRecordDate);
  last.setHours(0, 0, 0, 0);

  const diffDays = Math.floor((today - last) / (1000 * 60 * 60 * 24));

  if (diffDays === 0) {
    // 今天记过，不变
    return { streakDays, lastRecordDate: today };
  } else if (diffDays === 1) {
    // 昨天记过，+1
    return { streakDays: streakDays + 1, lastRecordDate: today };
  } else {
    // 中断，重置为 1
    return { streakDays: 1, lastRecordDate: today };
  }
}

module.exports = { calcStreak };
