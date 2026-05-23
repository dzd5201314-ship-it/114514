const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

const DEFAULT_EXPENSE_CATEGORIES = [
  { name: '餐饮', icon: 'food', color: '#FF6B6B', type: 'expense', is_default: true },
  { name: '交通', icon: 'transport', color: '#4ECDC4', type: 'expense', is_default: true },
  { name: '购物', icon: 'cart', color: '#FFD93D', type: 'expense', is_default: true },
  { name: '住房', icon: 'home', color: '#6C5CE7', type: 'expense', is_default: true },
  { name: '娱乐', icon: 'game', color: '#A29BFE', type: 'expense', is_default: true },
  { name: '医疗', icon: 'medical', color: '#FD79A8', type: 'expense', is_default: true },
  { name: '教育', icon: 'edu', color: '#00CEC9', type: 'expense', is_default: true },
  { name: '人情', icon: 'gift', color: '#FDCB6E', type: 'expense', is_default: true },
  { name: '日用', icon: 'daily', color: '#74B9FF', type: 'expense', is_default: true },
  { name: '其他', icon: 'other', color: '#B2BEC3', type: 'expense', is_default: true },
];

const DEFAULT_INCOME_CATEGORIES = [
  { name: '工资', icon: 'salary', color: '#00B894', type: 'income', is_default: true },
  { name: '兼职', icon: 'parttime', color: '#55EFC4', type: 'income', is_default: true },
  { name: '投资', icon: 'invest', color: '#81ECEC', type: 'income', is_default: true },
  { name: '退款', icon: 'refund', color: '#DFE6E9', type: 'income', is_default: true },
  { name: '其他', icon: 'other', color: '#B2BEC3', type: 'income', is_default: true },
];

exports.main = async (event, context) => {
  try {
    const { OPENID } = cloud.getWXContext();
    if (!OPENID) return { success: false, error: '无法获取用户身份' };

    const existing = await db.collection('categories')
      .where({ user_id: OPENID }).count();
    if (existing.total > 0) {
      return { success: true, initialized: false, message: '分类已存在' };
    }
    const allCategories = [...DEFAULT_EXPENSE_CATEGORIES, ...DEFAULT_INCOME_CATEGORIES]
      .map((c) => ({ ...c, user_id: OPENID, _openid: OPENID, budget_limit: 0, created_at: new Date() }));
    await Promise.all(allCategories.map((cat) =>
      db.collection('categories').add({ data: cat })
    ));
    return { success: true, initialized: true, count: allCategories.length };
  } catch (err) {
    return { success: false, error: err.message || '初始化分类失败' };
  }
};
