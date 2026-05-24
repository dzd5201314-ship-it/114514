const db = wx.cloud.database();
const { centsToYuan, yuanToCents } = require('../../utils/format');
const { calcStreak } = require('../../utils/streak');

Page({
  data: {
    mode: 'ai',
    parsing: false,
    submitting: false,
    aiText: '',
    recording: false,
    voiceText: '',
    formAmount: '',
    formDate: '',
    formRemark: '',
    isExpense: true,
    categoryNames: [],
    categories: [],
    categoryIndex: 0,
    parsedData: null,
    showConfirmCard: false,
    parsedAmount: '',
    parsedCategoryIdx: 0,
    parsedDate: '',
    parsedRemark: '',
    consumeType: 'instant',
    deferredModeNames: [],
    deferredModes: [],
    deferredModeIndex: 0,
    recorderManager: null,
  },

  onLoad() {
    this.setData({ recorderManager: wx.getRecorderManager() });
    this.setupRecorder();
    this.setData({ formDate: this.todayStr() });
  },

  onShow() {
    this.loadCategories();
    this.loadDeferredModes();
  },

  setupRecorder() {
    const rm = this.data.recorderManager;
    rm.onStop((res) => {
      this.setData({ recording: false });
      if (res.duration < 500) {
        wx.showToast({ title: '录音时间太短', icon: 'none' });
        return;
      }
      wx.showToast({ title: '语音记账将在后续版本支持', icon: 'none' });
    });
  },

  startRecord() {
    this.setData({ recording: true });
    this.data.recorderManager.start({
      duration: 60000,
      sampleRate: 16000,
      numberOfChannels: 1,
      encodeBitRate: 48000,
      format: 'mp3',
    });
  },

  stopRecord() {
    this.data.recorderManager.stop();
  },

  async loadCategories() {
    const app = getApp();
    if (app.globalData.loginPromise) {
      await app.globalData.loginPromise;
    }
    const res = await db.collection('categories')
      .where({ user_id: app.globalData.openid, type: 'expense' }).get();
    this.setData({
      categories: res.data,
      categoryNames: res.data.map((c) => c.name),
    });
  },

  async loadDeferredModes() {
    const app = getApp();
    if (app.globalData.loginPromise) {
      await app.globalData.loginPromise;
    }
    const res = await db.collection('deferred_modes')
      .where({ user_id: app.globalData.openid }).get();
    this.setData({
      deferredModes: res.data,
      deferredModeNames: res.data.map((m) => m.name),
    });
  },

  switchMode(e) { this.setData({ mode: e.currentTarget.dataset.mode, showConfirmCard: false, parsedData: null }); },

  onAiTextInput(e) { this.setData({ aiText: e.detail.value }); },
  useExample(e) { this.setData({ aiText: e.currentTarget.dataset.text }); },

  // AI 文本解析 — 成功后显示确认面板
  async parseAiText() {
    this.setData({ parsing: true, showConfirmCard: false });
    try {
      const res = await wx.cloud.callFunction({
        name: 'aiParse',
        data: { input: this.data.aiText, type: 'text' },
      });
      if (res.result.success) {
        const d = res.result.data;
        // 金额从分转回元显示
        const amountYuan = (d.amount / 100).toFixed(2);
        // 找匹配分类的索引
        let catIdx = 0;
        if (d.category_id) {
          const found = this.data.categories.findIndex((c) => c._id === d.category_id);
          if (found >= 0) catIdx = found;
        }
        this.setData({
          parsedData: d,
          showConfirmCard: true,
          parsedAmount: amountYuan,
          parsedCategoryIdx: catIdx,
          parsedDate: d.date || this.todayStr(),
          parsedRemark: d.remark || '',
        });
      } else {
        wx.showToast({ title: res.result.error, icon: 'none' });
        this.setData({ mode: 'manual' });
      }
    } catch {
      wx.showToast({ title: 'AI 服务暂不可用，请手动录入', icon: 'none' });
      this.setData({ mode: 'manual' });
    }
    this.setData({ parsing: false });
  },

  // 确认面板内的编辑操作
  onParsedAmountInput(e) { this.setData({ parsedAmount: e.detail.value }); },
  onParsedCategoryChange(e) { this.setData({ parsedCategoryIdx: parseInt(e.detail.value) }); },
  onParsedDateChange(e) { this.setData({ parsedDate: e.detail.value }); },
  onParsedRemarkInput(e) { this.setData({ parsedRemark: e.detail.value }); },

  // 取消确认
  cancelConfirm() {
    this.setData({ showConfirmCard: false, parsedData: null });
  },

  // 用户在确认面板点击确认提交
  async confirmAndSubmit() {
    await this.submitBillFromAiConfirm();
  },

  // 从 AI 确认面板提交
  async submitBillFromAiConfirm() {
    const { parsedAmount, parsedCategoryIdx, parsedDate, parsedRemark,
            consumeType, deferredModes, deferredModeIndex } = this.data;
    if (!parsedAmount || parseFloat(parsedAmount) <= 0) {
      wx.showToast({ title: '请输入有效金额', icon: 'none' });
      return;
    }
    if (parseFloat(parsedAmount) > 100000) {
      const confirmRes = await new Promise((resolve) => {
        wx.showModal({ title: '确认', content: '金额较大，确认无误吗？', success: resolve });
      });
      if (!confirmRes.confirm) return;
    }

    const amount = yuanToCents(parsedAmount);
    const categoryId = this.data.categories[parsedCategoryIdx]?._id;
    const dateStr = parsedDate;
    const deferredId = consumeType === 'deferred' ? deferredModes[deferredModeIndex]?._id || '' : '';

    await this.doSubmitBill(amount, categoryId, dateStr, parsedRemark, true, deferredId);
  },

  // 手动模式提交
  async submitBill() {
    const { formAmount, formRemark, formDate, categories, categoryIndex, isExpense,
            consumeType, deferredModes, deferredModeIndex } = this.data;
    if (!formAmount || parseFloat(formAmount) <= 0) {
      wx.showToast({ title: '请输入有效金额', icon: 'none' });
      return;
    }
    if (parseFloat(formAmount) > 100000) {
      const confirmRes = await new Promise((resolve) => {
        wx.showModal({ title: '确认', content: '金额较大，确认无误吗？', success: resolve });
      });
      if (!confirmRes.confirm) return;
    }

    const amount = yuanToCents(formAmount);
    const categoryId = categories[categoryIndex]?._id;
    const deferredId = consumeType === 'deferred' ? deferredModes[deferredModeIndex]?._id || '' : '';

    await this.doSubmitBill(amount, categoryId, formDate, formRemark, isExpense, deferredId);
  },

  // 统一提交逻辑
  async doSubmitBill(amount, categoryId, dateStr, remark, isExpense, deferredModeId) {
    const app = getApp();
    const recordData = {
      user_id: app.globalData.openid,
      amount,
      category_id: categoryId,
      date: new Date(dateStr),
      remark: remark || '',
      is_expense: isExpense,
      deferred_mode_id: deferredModeId,
      created_at: new Date(),
      updated_at: new Date(),
    };

    this.setData({ submitting: true });
    try {
      await db.collection('bills').add({ data: recordData });

      // Update streak
      const profileRes = await db.collection('user_profile')
        .where({ user_id: app.globalData.openid }).get();
      if (profileRes.data.length > 0) {
        const profile = profileRes.data[0];
        const streak = calcStreak(profile.last_record_date, profile.streak_days);
        await db.collection('user_profile').doc(profile._id).update({
          data: {
            streak_days: streak.streakDays,
            last_record_date: streak.lastRecordDate,
          },
        });
      }

      await this.checkBudgetThreshold();

      wx.showToast({ title: '记账成功', icon: 'success' });
      this.setData({
        aiText: '', voiceText: '', formAmount: '', formRemark: '',
        parsedData: null, showConfirmCard: false,
      });
    } catch {
      wx.showToast({ title: '记账失败，请重试', icon: 'none' });
    }
    this.setData({ submitting: false });
  },

  async parseVoiceText() {
    this.setData({ parsing: true });
    try {
      const res = await wx.cloud.callFunction({
        name: 'aiParse',
        data: { input: this.data.voiceText, type: 'text' },
      });
      if (res.result.success) {
        this.setData({ parsedData: res.result.data });
      } else {
        wx.showToast({ title: res.result.error, icon: 'none' });
        this.setData({ mode: 'manual' });
      }
    } catch {
      wx.showToast({ title: 'AI 服务暂不可用', icon: 'none' });
      this.setData({ mode: 'manual' });
    }
    this.setData({ parsing: false });
  },

  onAmountInput(e) { this.setData({ formAmount: e.detail.value }); },
  onRemarkInput(e) { this.setData({ formRemark: e.detail.value }); },
  onDateChange(e) { this.setData({ formDate: e.detail.value }); },
  onCategoryChange(e) { this.setData({ categoryIndex: parseInt(e.detail.value) }); },
  setType(e) { this.setData({ isExpense: e.currentTarget.dataset.type === 'expense' }); },
  setConsumeType(e) { this.setData({ consumeType: e.currentTarget.dataset.type }); },
  onDeferredModeChange(e) { this.setData({ deferredModeIndex: parseInt(e.detail.value) }); },

  async checkBudgetThreshold() {
    const app = getApp();
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);

    const billsRes = await db.collection('bills')
      .where({
        user_id: app.globalData.openid,
        is_expense: true,
        date: db.command.gte(start).and(db.command.lte(end)),
      }).get();

    const totalExpense = billsRes.data.reduce((sum, b) => sum + b.amount, 0);

    const budgetRes = await db.collection('budgets')
      .where({
        user_id: app.globalData.openid,
        month: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`,
      }).get();

    if (budgetRes.data.length > 0 && budgetRes.data[0].total_budget > 0) {
      const ratio = totalExpense / budgetRes.data[0].total_budget;
      if (ratio >= 1) {
        await db.collection('notifications').add({
          data: {
            user_id: app.globalData.openid, type: 'budget_alert',
            title: '预算超支', content: '本月支出已超出总预算，请留意',
            is_read: false, created_at: new Date(),
          },
        });
      } else if (ratio >= 0.8) {
        await db.collection('notifications').add({
          data: {
            user_id: app.globalData.openid, type: 'budget_alert',
            title: '预算预警',
            content: `本月支出已达总预算的 ${Math.round(ratio * 100)}%，剩余 ${((1 - ratio) * 100).toFixed(0)}%`,
            is_read: false, created_at: new Date(),
          },
        });
      }
    }
  },

  todayStr() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  },
});
