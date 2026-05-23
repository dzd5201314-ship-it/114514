const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

const DEEPSEEK_API_URL = 'https://api.deepseek.com/v1/chat/completions';
const DEEPSEEK_API_KEY = process.env.DEEPSEEK_API_KEY;

async function callDeepSeek(messages, maxTokens = 200) {
  const response = await fetch(DEEPSEEK_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${DEEPSEEK_API_KEY}`,
    },
    body: JSON.stringify({
      model: 'deepseek-chat',
      messages,
      max_tokens: maxTokens,
      temperature: 0.1,
    }),
  });

  if (!response.ok) {
    throw new Error(`DeepSeek API error: ${response.status}`);
  }

  const data = await response.json();
  return data.choices[0].message.content;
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
    if (err instanceof SyntaxError) {
      return { success: false, error: 'AI 解析结果异常，请手动录入' };
    }
    return { success: false, error: 'AI 服务暂不可用，请手动录入' };
  }
};
