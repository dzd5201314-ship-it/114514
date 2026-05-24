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

    const prompt = `根据以下今日记账数据，写一段日常感日记（80-120字，日文假名+汉字，不用罗马音，用「〜」「♪」结尾）：

总支出 ¥${(totalExpense/100).toFixed(0)}
总收入 ¥${(totalIncome/100).toFixed(0)}
今日流水：${billList}
日期：${today.getMonth()+1}月${today.getDate()}日`;

    const content = await callDeepSeek([
      { role: 'system', content: '你是喜多郁代，阳光温暖的女高中生。写日记时语气日常、亲切，像在和朋友聊天。' },
      { role: 'user', content: prompt },
    ]);

    const existing = await db.collection('ai_diaries')
      .where({ user_id: OPENID, date: _.gte(start).and(_.lte(end)) }).get();
    if (existing.data.length > 0) {
      await db.collection('ai_diaries').doc(existing.data[0]._id).update({
        data: { content, total_expense: totalExpense, created_at: new Date() },
      });
    } else {
      await db.collection('ai_diaries').add({
        data: { user_id: OPENID, date: start, content, total_expense: totalExpense, created_at: new Date() },
      });
    }

    return { success: true, data: { content, totalExpense, date: start } };
  } catch (err) {
    console.error('[generateDiary]', err.message);
    return { success: false, error: '日记生成失败，请稍后再试' };
  }
};
