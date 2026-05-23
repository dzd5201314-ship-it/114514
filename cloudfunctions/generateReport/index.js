const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;
const https = require('https');

const DEEPSEEK_API_URL = 'api.deepseek.com';
const DEEPSEEK_API_KEY = process.env.DEEPSEEK_API_KEY;

function getWeekRange(targetDate) {
  const d = new Date(targetDate);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  const monday = new Date(d.getFullYear(), d.getMonth(), diff);
  monday.setHours(0, 0, 0, 0);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  sunday.setHours(23, 59, 59, 999);
  return { start: monday, end: sunday };
}

function callDeepSeek(messages) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify({
      model: 'deepseek-chat',
      messages,
      max_tokens: 500,
      temperature: 0.3,
    });

    const options = {
      hostname: DEEPSEEK_API_URL,
      path: '/v1/chat/completions',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${DEEPSEEK_API_KEY}`,
        'Content-Length': Buffer.byteLength(body),
      },
      timeout: 15000,
    };

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          if (!parsed.choices || !parsed.choices[0]) {
            reject(new Error('DeepSeek returned unexpected response'));
          } else {
            resolve(parsed.choices[0].message.content);
          }
        } catch (err) {
          reject(err);
        }
      });
    });

    req.on('error', (err) => {
      console.error('DeepSeek API error:', err.message);
      reject(err);
    });

    req.on('timeout', () => {
      req.destroy();
      reject(new Error('DeepSeek request timeout'));
    });

    req.write(body);
    req.end();
  });
}

async function generateForUser(openid, reportType, periodStart, periodEnd, label) {
  try {
    const bills = await db.collection('bills')
      .where({
        user_id: openid,
        date: _.gte(periodStart).and(_.lte(periodEnd)),
      }).get();

    const expenses = bills.data.filter((b) => b.is_expense);
    const income = bills.data.filter((b) => !b.is_expense);
    const totalExpense = expenses.reduce((s, b) => s + b.amount, 0);
    const totalIncome = income.reduce((s, b) => s + b.amount, 0);

    if (expenses.length === 0) {
      return; // Skip users with no expenses this period
    }

    const catMap = {};
    const cats = await db.collection('categories').where({ user_id: openid }).get();
    cats.data.forEach((c) => { catMap[c._id] = c.name; });

    const byCategory = {};
    expenses.forEach((b) => {
      const name = catMap[b.category_id] || '其他';
      byCategory[name] = (byCategory[name] || 0) + b.amount;
    });

    const topCategories = Object.entries(byCategory)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([name, amount]) => ({ name, amount }));

    const deferredBills = expenses.filter((b) => b.deferred_mode_id);
    const deferredTotal = deferredBills.reduce((s, b) => s + b.amount, 0);

    const stats = { totalExpense, totalIncome, billCount: expenses.length, topCategories, byCategory, deferredTotal };

    // Previous period comparison
    let prevStart, prevEnd;
    if (reportType === 'weekly') {
      prevStart = new Date(periodStart);
      prevStart.setDate(prevStart.getDate() - 7);
      prevEnd = new Date(periodStart);
      prevEnd.setDate(prevEnd.getDate() - 1);
      prevEnd.setHours(23, 59, 59, 999);
    } else {
      prevStart = new Date(periodStart.getFullYear(), periodStart.getMonth() - 1, 1);
      prevEnd = new Date(periodStart.getFullYear(), periodStart.getMonth(), 0, 23, 59, 59, 999);
    }

    const prevBills = await db.collection('bills')
      .where({ user_id: openid, is_expense: true, date: _.gte(prevStart).and(_.lte(prevEnd)) }).get();
    const prevTotalExpense = prevBills.data.reduce((s, b) => s + b.amount, 0);
    stats.prevTotalExpense = prevTotalExpense;

    // AI advice
    let aiAdvice = '';
    try {
      const categoryBreakdown = topCategories.map((c) => `${c.name}: ¥${(c.amount / 100).toFixed(2)}`).join(', ');
      const prompt = `你是个人财务顾问。基于以下${label}数据给出2-3条简洁有用的消费建议（总共100字以内）：

总支出：¥${(totalExpense / 100).toFixed(2)}
总收入：¥${(totalIncome / 100).toFixed(2)}
同期对比：${prevTotalExpense > 0 ? (prevTotalExpense > totalExpense ? `比上期减少 ${(((prevTotalExpense - totalExpense) / prevTotalExpense) * 100).toFixed(0)}%` : `比上期增加 ${(((totalExpense - prevTotalExpense) / prevTotalExpense) * 100).toFixed(0)}%`) : '无上期数据'}
消费分类：${categoryBreakdown}
${deferredTotal > 0 ? `延迟消费：¥${(deferredTotal / 100).toFixed(2)}（需关注还款）` : ''}

请直接给出建议，不用 markdown。`;
      aiAdvice = await callDeepSeek([
        { role: 'system', content: '你是专业的个人财务顾问，给出简洁实用的建议。' },
        { role: 'user', content: prompt },
      ]);
    } catch (err) {
      aiAdvice = 'AI 建议暂时不可用';
    }

    await db.collection('reports').add({
      data: {
        user_id: openid, _openid: openid, type: reportType,
        period_start: periodStart, period_end: periodEnd,
        content: stats, ai_advice: aiAdvice,
        created_at: new Date(),
      },
    });

    await db.collection('notifications').add({
      data: {
        user_id: openid, _openid: openid, type: 'report',
        title: `${label}已生成`,
        content: `总支出 ¥${(totalExpense / 100).toFixed(2)}${prevTotalExpense > 0 ? '，比上期' + (prevTotalExpense > totalExpense ? '减少' : '增加') : ''}`,
        is_read: false, created_at: new Date(),
      },
    });
  } catch (err) {
    console.error(`Failed to generate report for user ${openid}:`, err.message);
  }
}

exports.main = async (event, context) => {
  const { type } = event;
  const now = new Date();

  // Determine report type from trigger if not explicitly passed
  let reportType = type;
  if (!reportType) {
    // Auto-detect from day of week vs end of month
    const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    if (now.getDate() === lastDay) {
      reportType = 'monthly';
    } else {
      reportType = 'weekly';
    }
  }

  // Monthly report: only run on last day of month
  if (reportType === 'monthly') {
    const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    if (now.getDate() !== lastDay) {
      return { skipped: true, reason: '不是本月最后一天' };
    }
  }

  let periodStart, periodEnd, label;
  if (reportType === 'weekly') {
    const range = getWeekRange(now);
    periodStart = range.start;
    periodEnd = range.end;
    label = `周报 (${periodStart.getMonth() + 1}/${periodStart.getDate()} - ${periodEnd.getMonth() + 1}/${periodEnd.getDate()})`;
  } else {
    periodStart = new Date(now.getFullYear(), now.getMonth(), 1);
    periodEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
    label = `月报 (${now.getFullYear()}年${now.getMonth() + 1}月)`;
  }

  // Paginate through all users
  const pageSize = 100;
  let offset = 0;
  let hasMore = true;

  while (hasMore) {
    const users = await db.collection('user_profile').skip(offset).limit(pageSize).get();
    if (users.data.length < pageSize) hasMore = false;

    await Promise.all(users.data.map((u) =>
      generateForUser(u.user_id, reportType, periodStart, periodEnd, label)
    ));
    offset += pageSize;
  }

  return { success: true, type: reportType, processedAt: new Date() };
};
