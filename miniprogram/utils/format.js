// 金额：分 → 元（显示用）
function centsToYuan(cents) {
  return (cents / 100).toFixed(2);
}

// 金额：元 → 分（存储用）
function yuanToCents(yuan) {
  const num = parseFloat(yuan);
  return isNaN(num) ? 0 : Math.round(num * 100);
}

// 格式化金额显示（带千分位）
function formatMoney(cents) {
  const yuan = centsToYuan(cents);
  const parts = yuan.split('.');
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return '¥' + parts.join('.');
}

// 日期格式化
function formatDate(dateStr, fmt = 'YYYY-MM-DD') {
  const d = new Date(dateStr);
  const map = {
    YYYY: d.getFullYear(),
    MM: String(d.getMonth() + 1).padStart(2, '0'),
    DD: String(d.getDate()).padStart(2, '0'),
    HH: String(d.getHours()).padStart(2, '0'),
    mm: String(d.getMinutes()).padStart(2, '0'),
  };
  return fmt.replace(/YYYY|MM|DD|HH|mm/g, (k) => map[k]);
}

// 获取本周起止日期
function getWeekRange(date = new Date()) {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  const monday = new Date(d.setDate(diff));
  monday.setHours(0, 0, 0, 0);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  sunday.setHours(23, 59, 59, 999);
  return { start: monday, end: sunday };
}

// 获取自然月第一天和最后一天
function getMonthRange(year, month) {
  const start = new Date(year, month - 1, 1);
  const end = new Date(year, month, 0, 23, 59, 59, 999);
  return { start, end };
}

// 当月剩余天数
function remainingDaysInMonth() {
  const now = new Date();
  const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  return lastDay - now.getDate() + 1;
}

// 当月总天数
function daysInMonth() {
  return new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate();
}

module.exports = {
  centsToYuan,
  yuanToCents,
  formatMoney,
  formatDate,
  getWeekRange,
  getMonthRange,
  remainingDaysInMonth,
  daysInMonth,
};
