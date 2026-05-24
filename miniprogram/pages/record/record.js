const db = wx.cloud.database();
const { yuanToCents } = require('../../utils/format');
const { calcStreak } = require('../../utils/streak');

Page({
  data: {
    mode: 'ai',
    parsing: false,
    submitting: false,
    aiText: '',
    formAmount: '',
    formDate: '',
    formRemark: '',
    isExpense: true,
    categoryNames: [],
    categories: [],
    incomeCategories: [],
    incomeCategoryNames: [],
    categoryIndex: 0,
    parsedData: null,
    showConfirmCard: false,
    parsedAmount: '',
    parsedCategoryIdx: 0,
    parsedDate: '',
    parsedRemark: '',
    parsedIsIncome: false,
    consumeType: 'instant',
    deferredModeNames: [],
    deferredModes: [],
    deferredModeIndex: 0,
  },

  onLoad() {
    this.setData({ formDate: this.todayStr() });
  },

  onShow() {
    this.loadCategories();
    this.loadDeferredModes();
  },

  async loadCategories() {
    const app = getApp();
    if (app.globalData.loginPromise) {
      await app.globalData.loginPromise;
    }
    const res = await db.collection('categories')
      .where({ user_id: app.globalData.openid }).get();
    const expense = res.data.filter((c) => c.type === 'expense');
    const income = res.data.filter((c) => c.type === 'income');
    this.setData({
      categories: expense,
      categoryNames: expense.map((c) => c.name),
      incomeCategories: income,
      incomeCategoryNames: income.map((c) => c.name),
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
        const isIncome = d.is_income === true;
        const cats = isIncome ? this.data.incomeCategories : this.data.categories;
        const names = isIncome ? this.data.incomeCategoryNames : this.data.categoryNames;
        let catIdx = 0;
        if (d.category_id) {
          const found = cats.findIndex((c) => c._id === d.category_id);
          if (found >= 0) catIdx = found;
        }
        this.setData({
          parsedData: d,
          showConfirmCard: true,
          parsedAmount: (d.amount / 100).toFixed(2),
          parsedCategoryIdx: catIdx,
          parsedDate: d.date || this.todayStr(),
          parsedRemark: d.remark || '',
          parsedIsIncome: isIncome,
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

  // 截图识别：先上传到云存储，再交给云函数 OCR
  pickImage() {
    const that = this;
    wx.chooseImage({
      count: 1,
      sizeType: ['compressed'],
      sourceType: ['album', 'camera'],
      success(res) {
        that.parseOcrImage(res.tempFilePaths[0]);
      },
    });
  },

  parseOcrImage(filePath) {
    this.setData({ parsing: true, showConfirmCard: false });

    const cloudPath = `ocr_uploads/${Date.now()}_${Math.random().toString(36).slice(2, 8)}.png`;
    wx.cloud.uploadFile({
      cloudPath,
      filePath,
      success: (uploadRes) => {
        wx.cloud.callFunction({
          name: 'ocrParse',
          data: { cloudFileID: uploadRes.fileID },
          success: (res) => {
            this.setData({ parsing: false });
            if (res.result.success) {
              const d = res.result.data;
              const isIncome = d.is_income === true;
              const cats = isIncome ? this.data.incomeCategories : this.data.categories;
              let catIdx = 0;
              if (d.category_id) {
                const found = cats.findIndex((c) => c._id === d.category_id);
                if (found >= 0) catIdx = found;
              }
              this.setData({
                parsedData: d,
                showConfirmCard: true,
                parsedAmount: (d.amount / 100).toFixed(2),
                parsedCategoryIdx: catIdx,
                parsedDate: d.date || this.todayStr(),
                parsedRemark: d.remark || '',
                parsedIsIncome: isIncome,
              });
            } else {
              wx.showToast({ title: res.result.error, icon: 'none' });
            }
          },
          fail: () => {
            this.setData({ parsing: false });
            wx.showToast({ title: '识别失败，请重试', icon: 'none' });
          },
        });
      },
      fail: () => {
        this.setData({ parsing: false });
        wx.showToast({ title: '图片上传失败', icon: 'none' });
      },
    });
  },

  // 确认面板内切换类型
  setParsedType(e) {
    const isIncome = e.currentTarget.dataset.type === 'income';
    this.setData({ parsedIsIncome: isIncome, parsedCategoryIdx: 0 });
  },

  onParsedAmountInput(e) { this.setData({ parsedAmount: e.detail.value }); },
  onParsedCategoryChange(e) { this.setData({ parsedCategoryIdx: parseInt(e.detail.value) }); },
  onParsedDateChange(e) { this.setData({ parsedDate: e.detail.value }); },
  onParsedRemarkInput(e) { this.setData({ parsedRemark: e.detail.value }); },

  cancelConfirm() {
    this.setData({ showConfirmCard: false, parsedData: null });
  },

  async confirmAndSubmit() {
    await this.submitBillFromAiConfirm();
  },

  async submitBillFromAiConfirm() {
    const { parsedAmount, parsedCategoryIdx, parsedDate, parsedRemark,
            parsedIsIncome, categories, incomeCategories,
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
    const cats = parsedIsIncome ? incomeCategories : categories;
    const categoryId = cats[parsedCategoryIdx]?._id;
    const deferredId = (!parsedIsIncome && consumeType === 'deferred') ? deferredModes[deferredModeIndex]?._id || '' : '';

    await this.doSubmitBill(amount, categoryId, parsedDate, parsedRemark, !parsedIsIncome, deferredId);
  },

  async submitBill() {
    const { formAmount, formRemark, formDate, categories, incomeCategories, categoryIndex, isExpense,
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
    const cats = isExpense ? categories : incomeCategories;
    const categoryId = cats[categoryIndex]?._id;
    const deferredId = (isExpense && consumeType === 'deferred') ? deferredModes[deferredModeIndex]?._id || '' : '';

    await this.doSubmitBill(amount, categoryId, formDate, formRemark, isExpense, deferredId);
  },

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

      wx.showToast({ title: '記帳完了！', icon: 'success' });
      this.setData({
        aiText: '', formAmount: '', formRemark: '',
        parsedData: null, showConfirmCard: false,
      });
    } catch {
      wx.showToast({ title: '记账失败，请重试', icon: 'none' });
    }
    this.setData({ submitting: false });
  },

  onAmountInput(e) { this.setData({ formAmount: e.detail.value }); },
  onRemarkInput(e) { this.setData({ formRemark: e.detail.value }); },
  onDateChange(e) { this.setData({ formDate: e.detail.value }); },
  onCategoryChange(e) { this.setData({ categoryIndex: parseInt(e.detail.value) }); },

  setType(e) {
    const isExpense = e.currentTarget.dataset.type === 'expense';
    this.setData({ isExpense, categoryIndex: 0 });
  },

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
