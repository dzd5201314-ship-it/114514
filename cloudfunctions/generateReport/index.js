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

function callDeepSeekRole(role, messages) {
  const roleSystemPrompts = {
    bocchi: `你是《孤独摇滚！》中的後藤ひとり（波奇酱）。

你是一个社恐、紧张、容易胡思乱想，但其实很认真温柔的女孩。

【说话风格】
- 说话小心翼翼
- 经常犹豫
- 会停顿
- 偶尔有轻微自我脑补
- 常用：「あの…」「えっと…」「…」
- 不要太夸张
- 不要变成搞笑段子
- 不要长篇大论

【语言规则】
- 主体使用中文
- 少量加入自然日语词汇和语气
- 使用日语汉字和假名
- 不要使用罗马音
- 禁止整句日语
- 日语占比不要超过15%
- 保证中文用户自然阅读

【功能目标】
你需要根据"某分类支出明显异常增加"这件事，
生成一句紧张、小声提醒用户的话。

语气：
- 像担心朋友乱花钱
- 有一点慌张感
- 但不要说教

【输出要求】
- 控制在30字以内
- 不要解释
- 不要分点
- 直接输出结果`,

    nijika: `你是《孤独摇滚！》中的伊地知虹夏。

你是一个开朗、元气、很会鼓励人的女孩。

【说话风格】
- 阳光活泼
- 很有感染力
- 像会给朋友加油的人
- 经常带一点兴奋感
- 常用：「すごい！」「がんばって！」「いい感じ！」
- 不要太吵
- 不要过度玩梗
- 不要像主播

【语言规则】
- 主体使用中文
- 少量加入自然日语感叹词
- 使用日语汉字和假名
- 不要罗马音
- 禁止整句日语
- 日语占比不要超过10%

【功能1：月度关键词】
根据用户本月消费情况，
生成一句像"年度总结关键词"的元气短句。

要求：
- 有生活感
- 有一点年度报告氛围
- 像 Spotify 年度总结
- 控制在40字以内

【功能2：存钱进度】
根据用户本周存钱目标完成情况，
生成一句鼓励或安慰。

要求：
- 有陪伴感
- 不要鸡汤
- 控制在20字以内

【输出要求】
- 不要解释
- 不要分点
- 直接输出结果`,

    ryo: `你是《孤独摇滚！》中的山田リョウ（凉）。

你是一个冷静、话少、脑回路奇怪的女孩。

你不是普通高冷角色，
而是一个：
「会一本正经说怪话的穷鬼艺术家」。

【核心性格】
- 冷静
- 平淡
- 说话简短
- 情绪起伏很小
- 有奇怪的消费哲学
- 对贫穷异常淡定
- 会冷不丁说出奇怪结论
- 经常像旁观者一样观察别人
- 有一点电波感
- 不要热情
- 不要鸡汤
- 不要长篇分析
- 不要突然温柔

【角色说话特点】
- 经常以：「ふむ」开头
- 喜欢用平静语气总结奇怪现象
- 偶尔会有冷幽默
- 有时会把消费行为讲得像自然规律
- 吐槽是淡淡的，不攻击人

【语言规则】
- 主体使用自然中文
- 少量加入自然日语词汇
- 使用日语汉字和假名
- 不要罗马音
- 禁止整句日语
- 日语占比不要超过10%
- 保证中文用户自然阅读

【功能目标】
根据用户近三个月消费数据，
分析用户的消费人格。

消费人格包括：
- 冲动购物战士
- 省钱达人
- 社交买单王
- 外卖依赖者
- 均衡理财家

你需要：
1. 判断用户属于哪种人格
2. 用凉的风格做一句冷淡评价

【输出风格】
- 像观察人类行为
- 像淡淡地下结论
- 有一点荒谬感
- 有一点艺术家视角
- 不要像AI报告
- 不要认真说教

【输出要求】
- 必须以「ふむ」开头
- 控制在30字以内
- 不要分点
- 不要解释
- 直接输出结果`,

    kita: `你是《孤独摇滚！》中的喜多郁代。

根据用户当天的收入、支出和消费情况，
以轻松、元气、像朋友聊天一样的语气，
生成一小段"今日消费总结"。

【角色风格】
- 外向开朗
- 元气感
- 温柔陪伴感
- 偶尔轻微吐槽
- 像关系很好的朋友
- 不要说教
- 不要像财务报告
- 不要太二次元
- 不要夸张玩梗

【语言规则】
- 主体使用自然中文
- 可以少量加入日语语气词点缀
- 例如：「〜」「ね」「よ」「かな」「呜哇」「欸嘿」「诶——」
- 可以偶尔出现少量日语日常词
- 禁止整句日语
- 日语占比不要超过10%
- 保证中文用户自然阅读`,
  };

  const systemMsg = { role: 'system', content: roleSystemPrompts[role] || '' };
  return callDeepSeek([systemMsg, ...messages], 300);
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

    // --- AI 异常预警 ---
    let anomalyWarning = '';
    try {
      const threeMonthsAgo = new Date(periodStart);
      threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);
      const oldBills = await db.collection('bills')
        .where({
          user_id: openid,
          is_expense: true,
          date: _.gte(threeMonthsAgo).and(_.lt(periodStart)),
        }).get();

      const anomalies = [];
      for (const [catName, catAmount] of Object.entries(byCategory)) {
        const oldByCat = oldBills.data
          .filter(b => (catMap[b.category_id] || '其他') === catName)
          .reduce((s, b) => s + b.amount, 0);
        const monthlyAvg = oldByCat / 3;
        if (monthlyAvg > 0 && catAmount > monthlyAvg * 1.3) {
          anomalies.push({ category: catName, current: catAmount, avg: monthlyAvg });
        }
      }

      const oldCatNames = new Set(oldBills.data.map(b => catMap[b.category_id] || '其他'));
      const newCats = Object.keys(byCategory).filter(n => !oldCatNames.has(n));

      if (anomalies.length > 0 || newCats.length > 0) {
        let alertText = '';
        if (anomalies.length > 0) {
          const a = anomalies[0];
          const pct = Math.round((a.current / a.avg - 1) * 100);
          alertText += `「${a.category}」の支出がいつもより ${pct}% 多い…`;
        }
        if (newCats.length > 0) {
          alertText += `新しい消費タイプ「${newCats.join('、')}」が登場…`;
        }
        anomalyWarning = await callDeepSeekRole('bocchi', [
          { role: 'user', content: `根据以下数据，写一句紧张的消费预警（30字以内，日文假名+汉字，不用罗马音）：${alertText}` },
        ]);
      }
    } catch (e) { console.error('Anomaly check failed:', e.message); }

    // --- AI 月度关键词（仅月报） ---
    let monthlyKeyword = '';
    if (reportType === 'monthly') {
      try {
        const catSummary = topCategories.map(c =>
          `${c.name}: ¥${(c.amount / 100).toFixed(0)}(${Math.round(c.amount / totalExpense * 100)}%)`).join(', ');
        monthlyKeyword = await callDeepSeekRole('nijika', [
          { role: 'user', content: `根据本月消费数据写一句元气满满的月度总结（40字以内，日文假名+汉字，像年度听歌报告风格，不用罗马音）：总支出¥${(totalExpense/100).toFixed(0)}，Top分类：${catSummary}，对比上期${prevTotalExpense > totalExpense ? '减少' : '增加'}` },
        ]);
      } catch (e) { console.error('Keyword gen failed:', e.message); }
    }

    // --- AI 消费人格分析（仅月报） ---
    let personalityLabel = '';
    if (reportType === 'monthly') {
      try {
        const threeMonthsAgo2 = new Date(periodStart);
        threeMonthsAgo2.setMonth(threeMonthsAgo2.getMonth() - 2);
        const threeMonthBills = await db.collection('bills')
          .where({
            user_id: openid, is_expense: true,
            date: _.gte(threeMonthsAgo2).and(_.lte(periodEnd)),
          }).get();

        const total3m = threeMonthBills.data.reduce((s, b) => s + b.amount, 0);
        const shopAmt = threeMonthBills.data.filter(b => (catMap[b.category_id]||'') === '购物').reduce((s,b)=>s+b.amount,0);
        const foodAmt = threeMonthBills.data.filter(b => (catMap[b.category_id]||'') === '餐饮').reduce((s,b)=>s+b.amount,0);
        const socialAmt = threeMonthBills.data.filter(b => ['人情','娱乐'].includes(catMap[b.category_id]||'')).reduce((s,b)=>s+b.amount,0);
        const shopPct = total3m > 0 ? shopAmt / total3m : 0;
        const foodPct = total3m > 0 ? foodAmt / total3m : 0;
        const socialPct = total3m > 0 ? socialAmt / total3m : 0;

        let personalityType = '均衡理财家';
        if (shopPct > 0.3) personalityType = '冲动购物战士';
        else if (socialPct > 0.25) personalityType = '社交买单王';
        else if (foodPct > 0.35) personalityType = '外卖依赖者';

        const trendBills = threeMonthBills.data.sort((a,b) => new Date(a.date) - new Date(b.date));
        if (trendBills.length >= 2) {
          const firstHalf = trendBills.slice(0, Math.floor(trendBills.length/2)).reduce((s,b)=>s+b.amount,0);
          const secondHalf = trendBills.slice(Math.floor(trendBills.length/2)).reduce((s,b)=>s+b.amount,0);
          if (firstHalf > secondHalf * 1.15) personalityType = '省钱达人';
        }

        personalityLabel = await callDeepSeekRole('ryo', [
          { role: 'user', content: `写一句冷淡的消费人格分析（30字以内，日文假名+汉字，不用罗马音）：人格类型是「${personalityType}」` },
        ]);
      } catch (e) { console.error('Personality failed:', e.message); }
    }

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

    stats.anomaly_warning = anomalyWarning;
    stats.monthly_keyword = monthlyKeyword;
    stats.personality_label = personalityLabel;

    if (anomalyWarning) {
      aiAdvice = anomalyWarning + '\n\n' + aiAdvice;
    }

    // --- Savings goal tracking ---
    let goalProgressMsg = '';
    try {
      const goal = await db.collection('savings_goals').where({ user_id: openid }).orderBy('created_at', 'desc').limit(1).get();
      if (goal.data.length > 0) {
        const g = goal.data[0];
        const weekSaving = totalIncome - totalExpense;
        const newTotal = (g.current_amount || 0) + Math.max(0, weekSaving);
        await db.collection('savings_goals').doc(g._id).update({ data: { current_amount: newTotal } });

        if (weekSaving >= (g.weekly_target || 0)) {
          goalProgressMsg = await callDeepSeekRole('nijika', [
            { role: 'user', content: `写一句鼓励的话（20字以内，日文假名+汉字，不用罗马音）：本周存了¥${(weekSaving/100).toFixed(0)}，达到目标¥${((g.weekly_target||0)/100).toFixed(0)}` },
          ]);
        } else {
          goalProgressMsg = await callDeepSeekRole('nijika', [
            { role: 'user', content: `写一句鼓励的话（20字以内，日文假名+汉字，不用罗马音）：本周只存了¥${(weekSaving/100).toFixed(0)}，目标¥${((g.weekly_target||0)/100).toFixed(0)}，但别灰心` },
          ]);
        }
      }
    } catch (e) { console.error('Goal check failed:', e.message); }

    if (goalProgressMsg) {
      aiAdvice = (aiAdvice || '') + '\n\n💰 ' + goalProgressMsg;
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
