const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const https = require('https');

const DEEPSEEK_API_URL = 'api.deepseek.com';
const DEEPSEEK_API_KEY = process.env.DEEPSEEK_API_KEY;

function callDeepSeek(messages, maxTokens = 200) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify({
      model: 'deepseek-chat',
      messages,
      max_tokens: maxTokens,
      temperature: 0.1,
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
      timeout: 10000,
    };

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          if (!parsed.choices || !parsed.choices[0]) {
            reject(new Error(`DeepSeek API response error: ${data}`));
          } else {
            resolve(parsed.choices[0].message.content);
          }
        } catch (err) {
          reject(err);
        }
      });
    });

    req.on('error', (err) => {
      reject(new Error(`DeepSeek request failed: ${err.message}`));
    });

    req.on('timeout', () => {
      req.destroy();
      reject(new Error('DeepSeek request timeout'));
    });

    req.write(body);
    req.end();
  });
}

exports.main = async (event, context) => {
  const { input, type = 'text' } = event;
  const { OPENID } = cloud.getWXContext();

  if (!input || !input.trim()) {
    return { success: false, error: '输入为空' };
  }

  try {
    const cats = await db.collection('categories')
      .where({ user_id: OPENID }).get();
    const expenseNames = cats.data.filter(c => c.type === 'expense').map(c => c.name).join('、');
    const incomeNames = cats.data.filter(c => c.type === 'income').map(c => c.name).join('、');

    const today = new Date();
    const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

    const prompt = `你是一个记账助手。从用户输入中提取金额、分类、日期、类型和备注。

用户已有支出分类：${expenseNames}
用户已有收入分类：${incomeNames}

当前日期：${todayStr}

请从以下输入中提取信息，返回严格 JSON 格式（不要包含 markdown 标记）：
{
  "amount": 数字（单位元，如 30.5），
  "primary_category": "最匹配的分类名",
  "secondary_category": "次匹配的分类名或空字符串",
  "is_income": true表示收入，false表示支出,
  "date": "YYYY-MM-DD 格式，如果用户提到相对日期请推算，未提及默认为今天",
  "remark": "备注" 或 ""
}

判断收入/支出的规则：
- 提到"工资"、"收入"、"到账"、"发钱"、"退款"、"兼职"、"赚了"、"奖金"、"红包"等 → is_income 为 true
- 提到"花了"、"买了"、"消费"、"支出"、"付款"、"缴费"、"还钱"等 → is_income 为 false
- 如果没有明确提示，默认为 false

如果金额完全无法识别，amount 设为 null。

输入：${input}`;

    const result = await callDeepSeek([
      { role: 'system', content: '你是一个精准的记账数据提取助手。只返回 JSON，不返回其他内容。' },
      { role: 'user', content: prompt },
    ]);

    const jsonStr = result.replace(/```json\n?/g, '').replace(/```/g, '').trim();
    const parsed = JSON.parse(jsonStr);

    if (parsed.amount === null || parsed.amount === undefined) {
      return { success: false, error: '未能识别金额，请手动录入' };
    }

    parsed.amount = Math.round(parsed.amount * 100);

    // 根据 is_income 匹配对应类型的分类
    const isIncome = parsed.is_income === true;
    const targetType = isIncome ? 'income' : 'expense';

    const matchedPrimary = cats.data.find(
      (c) => c.name === parsed.primary_category && c.type === targetType
    );
    parsed.category_id = matchedPrimary ? matchedPrimary._id : null;
    parsed.matched_category = parsed.primary_category;

    const matchedSecondary = cats.data.find(
      (c) => c.name === parsed.secondary_category && c.type === targetType
    );
    parsed.secondary_category_id = matchedSecondary ? matchedSecondary._id : null;
    parsed.secondary_category_name = parsed.secondary_category || '';
    parsed.is_income = isIncome;

    return { success: true, data: parsed };
  } catch (err) {
    console.error('[aiParse] Error:', err.message, err.stack);
    if (err instanceof SyntaxError) {
      return { success: false, error: 'AI 解析结果异常，请手动录入' };
    }
    return { success: false, error: 'AI 服务暂不可用，请手动录入' };
  }
};
