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
    // 获取用户分类列表用于匹配
    const cats = await db.collection('categories')
      .where({ user_id: OPENID }).get();
    const categoryNames = cats.data.map((c) => `${c.name}(${c.type})`).join('、');

    const today = new Date();
    const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

    const prompt = `你是一个记账助手。从用户输入中提取金额、分类、日期和备注。

用户已有分类：${categoryNames}

当前日期：${todayStr}

请从以下输入中提取信息，返回严格 JSON 格式（不要包含 markdown 标记）：
{
  "amount": 数字（单位元，如 30.5），
  "category": "匹配的分类名" 或 "其他",
  "date": "YYYY-MM-DD 格式，如果用户提到相对日期请推算，未提及默认为今天",
  "remark": "备注" 或 ""
}

如果金额完全无法识别，amount 设为 null。

输入：${input}`;

    const result = await callDeepSeek([
      { role: 'system', content: '你是一个精准的记账数据提取助手。只返回 JSON，不返回其他内容。' },
      { role: 'user', content: prompt },
    ]);

    // 清理可能的 markdown 包裹
    const jsonStr = result.replace(/```json\n?/g, '').replace(/```/g, '').trim();
    const parsed = JSON.parse(jsonStr);

    if (parsed.amount === null || parsed.amount === undefined) {
      return { success: false, error: '未能识别金额，请手动录入' };
    }

    // 金额转为分
    parsed.amount = Math.round(parsed.amount * 100);

    // 匹配分类 ID
    const matchedCat = cats.data.find(
      (c) => c.name === parsed.category && c.type === 'expense'
    );
    parsed.category_id = matchedCat ? matchedCat._id : null;
    parsed.matched_category = parsed.category;

    return { success: true, data: parsed };
  } catch (err) {
    console.error('[aiParse] Error:', err.message, err.stack);
    if (err instanceof SyntaxError) {
      return { success: false, error: 'AI 解析结果异常，请手动录入' };
    }
    return { success: false, error: 'AI 服务暂不可用，请手动录入' };
  }
};
