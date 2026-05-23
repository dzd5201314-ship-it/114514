const db = wx.cloud.database();
const _ = db.command;

function getCollection(name) {
  return db.collection(name);
}

// 获取当前用户 openid
function getOpenid() {
  const app = getApp();
  return app.globalData.openid;
}

// 按用户过滤查询
function userQuery(collectionName, extraCondition = {}) {
  return getCollection(collectionName).where({
    user_id: getOpenid(),
    ...extraCondition,
  });
}

// 按月查询流水
function getBillsByMonth(year, month) {
  const { start, end } = require('./format').getMonthRange(year, month);
  return userQuery('bills', {
    date: _.gte(start).and(_.lte(end)),
  }).orderBy('date', 'desc').get();
}

// 按周查询流水
function getBillsByWeek(date) {
  const { start, end } = require('./format').getWeekRange(date);
  return userQuery('bills', {
    date: _.gte(start).and(_.lte(end)),
  }).orderBy('date', 'desc').get();
}

module.exports = {
  db,
  _,
  getCollection,
  getOpenid,
  userQuery,
  getBillsByMonth,
  getBillsByWeek,
};
