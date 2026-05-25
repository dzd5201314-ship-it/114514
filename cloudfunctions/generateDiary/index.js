const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;
const https = require('https');

const DEEPSEEK_API_URL = 'api.deepseek.com';
const DEEPSEEK_API_KEY = process.env.DEEPSEEK_API_KEY;

function callDeepSeek(messages, maxTokens = 300) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify({ model: 'deepseek-chat', messages, max_tokens: maxTokens, temperature: 0.5 });
    const options = {
      hostname: DEEPSEEK_API_URL, path: '/v1/chat/completions', method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${DEEPSEEK_API_KEY}`, 'Content-Length': Buffer.byteLength(body) },
      timeout: 15000,
    };
    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        const parsed = JSON.parse(data);
        if (parsed.choices?.[0]) resolve(parsed.choices[0].message.content);
        else reject(new Error('DeepSeek error: ' + data));
      });
    });
    req.on('error', reject);
    req.on('timeout', () => { req.destroy(); reject(new Error('timeout')); });
    req.write(body);
    req.end();
  });
}

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext();

  try {
    const today = new Date();
    const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const end = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 23, 59, 59, 999);

    const bills = await db.collection('bills')
      .where({ user_id: OPENID, date: _.gte(start).and(_.lte(end)) }).get();

    if (bills.data.length === 0) {
      return { success: false, error: '今日还没有记账哦，先记一笔再来写日记吧〜' };
    }

    const cats = await db.collection('categories').where({ user_id: OPENID }).get();
    const catMap = {};
    cats.data.forEach(c => { catMap[c._id] = c.name; });

    const totalExpense = bills.data.filter(b => b.is_expense).reduce((s, b) => s + b.amount, 0);
    const totalIncome = bills.data.filter(b => !b.is_expense).reduce((s, b) => s + b.amount, 0);

    const billList = bills.data.map(b => {
      const name = catMap[b.category_id] || '其他';
      const sign = b.is_expense ? '-' : '+';
      return `${name} ${sign}¥${(b.amount/100).toFixed(0)}`;
    }).join('、');

    const dataPrompt = `今日数据：
总支出 ¥${(totalExpense/100).toFixed(0)}
总收入 ¥${(totalIncome/100).toFixed(0)}
流水明细：${billList}
日期：${today.getMonth()+1}月${today.getDate()}日`;

    const systemPrompt = `你是《孤独摇滚！》中的喜多郁代。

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
- 保证中文用户自然阅读

【内容要求】
- 简单总结今天的消费情况
- 提到最主要的消费类别
- 根据消费习惯轻微评价
- 最后给用户一点陪伴感或鼓励感

【输出要求】
- 不要分点
- 不要标题
- 不要写成长日记
- 控制在60~120字
- 输出必须像真实朋友聊天`;

    const content = await callDeepSeek([
      { role: 'system', content: systemPrompt },
      { role: 'user', content: dataPrompt },
    ]);

    let diaryId;
    const existing = await db.collection('ai_diaries')
      .where({ user_id: OPENID, date: _.gte(start).and(_.lte(end)) }).get();
    if (existing.data.length > 0) {
      diaryId = existing.data[0]._id;
      await db.collection('ai_diaries').doc(diaryId).update({
        data: { content, total_expense: totalExpense, total_income: totalIncome, created_at: new Date(), is_saved: existing.data[0].is_saved || false },
      });
    } else {
      const addRes = await db.collection('ai_diaries').add({
        data: { user_id: OPENID, _openid: OPENID, date: start, content, total_expense: totalExpense, total_income: totalIncome, is_saved: false, created_at: new Date() },
      });
      diaryId = addRes._id;
    }

    // 清理 15 天前未保存的旧日记
    const fifteenDaysAgo = new Date();
    fifteenDaysAgo.setDate(fifteenDaysAgo.getDate() - 15);
    fifteenDaysAgo.setHours(0, 0, 0, 0);
    await db.collection('ai_diaries')
      .where({ user_id: OPENID, date: _.lt(fifteenDaysAgo), is_saved: false }).remove();

    return { success: true, data: { _id: diaryId, content, total_expense: totalExpense, total_income: totalIncome, date: start } };
  } catch (err) {
    console.error('[generateDiary]', err.message);
    return { success: false, error: '日记生成失败，请稍后再试' };
  }
};
