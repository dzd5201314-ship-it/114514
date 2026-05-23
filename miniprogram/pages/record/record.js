const db = wx.cloud.database();
const { yuanToCents } = require('../../utils/format');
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

  switchMode(e) { this.setData({ mode: e.currentTarget.dataset.mode }); },

  onAiTextInput(e) { this.setData({ aiText: e.detail.value }); },
  useExample(e) { this.setData({ aiText: e.currentTarget.dataset.text }); },

  async parseAiText() {
    this.setData({ parsing: true });
    try {
      const res = await wx.cloud.callFunction({
        name: 'aiParse',
        data: { input: this.data.aiText, type: 'text' },
      });
      if (res.result.success) {
        this.setData({ parsedData: res.result.data });
        wx.showToast({ title: '识别成功，请确认', icon: 'success' });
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

  async submitBill() {
    const { mode, parsedData, formAmount, formRemark, formDate,
            categories, categoryIndex, isExpense,
            consumeType, deferredModes, deferredModeIndex } = this.data;
    const app = getApp();

    let amount, categoryId, dateStr;

    if (mode === 'manual') {
      if (!formAmount || parseFloat(formAmount) <= 0) {
        wx.showToast({ title: '请输入有效金额', icon: 'none' });
        return;
      }
      if (parseFloat(formAmount) > 100000) {
        const confirmRes = await new Promise((resolve) => {
          wx.showModal({
            title: '确认', content: '金额较大，确认无误吗？',
            success: resolve,
          });
        });
        if (!confirmRes.confirm) return;
      }
      amount = yuanToCents(formAmount);
      categoryId = categories[categoryIndex]?._id;
      dateStr = formDate;
    } else {
      if (!parsedData) {
        wx.showToast({ title: '请先进行 AI 识别', icon: 'none' });
        return;
      }
      amount = parsedData.amount;
      categoryId = parsedData.category_id || categories[categoryIndex]?._id;
      dateStr = parsedData.date || this.todayStr();
    }

    const recordData = {
      user_id: app.globalData.openid,
      amount,
      category_id: categoryId,
      date: new Date(dateStr),
      remark: mode === 'manual' ? formRemark : (parsedData?.remark || ''),
      is_expense: isExpense,
      deferred_mode_id: consumeType === 'deferred'
        ? deferredModes[deferredModeIndex]?._id || ''
        : '',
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
        aiText: '', voiceText: '', formAmount: '', formRemark: '', parsedData: null,
      });
    } catch {
      wx.showToast({ title: '记账失败，请重试', icon: 'none' });
    }
    this.setData({ submitting: false });
  },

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
