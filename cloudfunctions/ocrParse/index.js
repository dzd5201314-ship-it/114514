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
    req.on('error', (err) => reject(new Error(`DeepSeek request failed: ${err.message}`)));
    req.on('timeout', () => { req.destroy(); reject(new Error('DeepSeek request timeout')); });
    req.write(body);
    req.end();
  });
}

exports.main = async (event, context) => {
  const { imgBase64, cloudFileID } = event;
  const { OPENID } = cloud.getWXContext();

  if (!imgBase64 && !cloudFileID) {
    return { success: false, error: '未提供图片' };
  }

  try {
    // OCR：优先用腾讯云 OCR，失败降级提示
    let ocrText = '';

    try {
      // 尝试 cloud.openapi.ocr
      const ocrResult = await cloud.openapi.ocr.printedText({
        type: 'photo',
        imgBase64: imgBase64 || undefined,
      });
      if (ocrResult && ocrResult.printedText) {
        ocrText = ocrResult.printedText.map((item) => item.text).join(' ');
      }
    } catch (ocrErr) {
      console.error('OCR failed:', ocrErr.message);
      return {
        success: false,
        error: 'OCR 未开通。请在云开发控制台 → 扩展能力 中开通「图像处理-OCR」',
      };
    }

    if (!ocrText.trim()) {
      return { success: false, error: '未能识别图片中的文字，请确认图片清晰' };
    }

    // 获取用户分类
    const cats = await db.collection('categories')
      .where({ user_id: OPENID }).get();
    const expenseNames = cats.data.filter((c) => c.type === 'expense').map((c) => c.name).join('、');
    const incomeNames = cats.data.filter((c) => c.type === 'income').map((c) => c.name).join('、');

    const today = new Date();
    const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

    const prompt = `从账单截图的 OCR 文字中提取金额、分类、日期和类型。

支出分类：${expenseNames}
收入分类：${incomeNames}
当前日期：${todayStr}

OCR 识别文字：
${ocrText}

返回严格 JSON（不要 markdown）：
{
  "amount": 数字（元），
  "category": "分类名",
  "is_income": true/false,
  "date": "YYYY-MM-DD",
  "remark": "备注"
}
无法识别金额则 amount 为 null。通常账单截图里的金额是支付/收款金额，取那个数字。`;

    const result = await callDeepSeek([
      { role: 'system', content: '你是精准的账单数据提取助手。只返回 JSON。' },
      { role: 'user', content: prompt },
    ]);

    const jsonStr = result.replace(/```json\n?/g, '').replace(/```/g, '').trim();
    const parsed = JSON.parse(jsonStr);

    if (parsed.amount === null || parsed.amount === undefined) {
      return { success: false, error: '未能识别账单金额，请手动录入' };
    }

    parsed.amount = Math.round(parsed.amount * 100);
    const isIncome = parsed.is_income === true;
    const targetType = isIncome ? 'income' : 'expense';
    const matchedCat = cats.data.find(
      (c) => c.name === parsed.category && c.type === targetType
    );
    parsed.category_id = matchedCat ? matchedCat._id : null;
    parsed.matched_category = parsed.category;
    parsed.is_income = isIncome;

    return { success: true, data: parsed };
  } catch (err) {
    console.error('[ocrParse] Error:', err.message, err.stack);
    if (err instanceof SyntaxError) {
      return { success: false, error: 'AI 解析结果异常，请手动录入' };
    }
    return { success: false, error: 'AI 服务暂不可用，请手动录入' };
  }
};
