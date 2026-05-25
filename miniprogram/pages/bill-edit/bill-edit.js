const db = wx.cloud.database();
const { centsToYuan, yuanToCents } = require('../../utils/format');

Page({
  data: {
    billId: '',
    amountYuan: '',
    isExpense: true,
    dateStr: '',
    remark: '',
    expenseCategories: [],
    expenseCategoryNames: [],
    incomeCategories: [],
    incomeCategoryNames: [],
    categoryIndex: 0,
    consumeType: 'instant',
    deferredModes: [],
    deferredModeNames: [],
    deferredModeIndex: 0,
    saving: false,
  },

  onLoad(options) {
    this.setData({ billId: options.id });
    this.loadCategories();
    this.loadDeferredModes();
    this.loadBill(options.id);
  },

  async loadCategories() {
    const app = getApp();
    if (app.globalData.loginPromise) await app.globalData.loginPromise;
    const res = await db.collection('categories')
      .where({ user_id: app.globalData.openid }).get();
    const expense = res.data.filter((c) => c.type === 'expense');
    const income = res.data.filter((c) => c.type === 'income');
    this.setData({
      expenseCategories: expense,
      expenseCategoryNames: expense.map((c) => c.name),
      incomeCategories: income,
      incomeCategoryNames: income.map((c) => c.name),
    });
  },

  async loadDeferredModes() {
    const app = getApp();
    if (app.globalData.loginPromise) await app.globalData.loginPromise;
    const res = await db.collection('deferred_modes')
      .where({ user_id: app.globalData.openid }).get();
    this.setData({
      deferredModes: res.data,
      deferredModeNames: res.data.map((m) => m.name),
    });
  },

  async loadBill(id) {
    const res = await db.collection('bills').doc(id).get();
    const b = res.data;
    const isExpense = b.is_expense;
    const cats = isExpense
      ? this.data.expenseCategories
      : this.data.incomeCategories;
    const catIdx = cats.findIndex((c) => c._id === b.category_id);
    let dmIdx = 0;
    if (b.deferred_mode_id) {
      const found = this.data.deferredModes.findIndex((m) => m._id === b.deferred_mode_id);
      if (found >= 0) dmIdx = found;
    }

    this.setData({
      amountYuan: centsToYuan(b.amount),
      isExpense,
      dateStr: this.formatDateStr(b.date),
      remark: b.remark || '',
      categoryIndex: catIdx >= 0 ? catIdx : 0,
      consumeType: b.deferred_mode_id ? 'deferred' : 'instant',
      deferredModeIndex: dmIdx,
    });
  },

  onAmountInput(e) { this.setData({ amountYuan: e.detail.value }); },
  onRemarkInput(e) { this.setData({ remark: e.detail.value }); },
  onDateChange(e) { this.setData({ dateStr: e.detail.value }); },

  onCategoryChange(e) {
    this.setData({ categoryIndex: parseInt(e.detail.value) });
  },

  setType(e) {
    const isExpense = e.currentTarget.dataset.type === 'expense';
    this.setData({ isExpense, categoryIndex: 0, consumeType: 'instant' });
  },

  setConsumeType(e) {
    this.setData({ consumeType: e.currentTarget.dataset.type });
  },

  onDeferredModeChange(e) {
    this.setData({ deferredModeIndex: parseInt(e.detail.value) });
  },

  async saveBill() {
    const { billId, amountYuan, isExpense, dateStr, remark,
            expenseCategories, incomeCategories, categoryIndex,
            consumeType, deferredModes, deferredModeIndex } = this.data;

    if (!amountYuan || parseFloat(amountYuan) <= 0) {
      wx.showToast({ title: '请输入有效金额', icon: 'none' });
      return;
    }

    const amount = yuanToCents(amountYuan);
    const cats = isExpense ? expenseCategories : incomeCategories;
    const categoryId = cats[categoryIndex]?._id;
    const deferredId = (isExpense && consumeType === 'deferred')
      ? deferredModes[deferredModeIndex]?._id || '' : '';

    this.setData({ saving: true });
    try {
      await db.collection('bills').doc(billId).update({
        data: {
          amount,
          is_expense: isExpense,
          category_id: categoryId,
          date: new Date(dateStr),
          remark: remark || '',
          deferred_mode_id: deferredId,
          updated_at: new Date(),
        },
      });
      await this.invalidateReports(dateStr);
      wx.showToast({ title: '修改成功', icon: 'success' });
      setTimeout(() => wx.navigateBack(), 1000);
    } catch {
      wx.showToast({ title: '修改失败', icon: 'none' });
    }
    this.setData({ saving: false });
  },

  async deleteBill() {
    const res = await wx.showModal({
      title: '确认删除',
      content: '删除后不可恢复，确定要删除这条账单吗？',
      confirmColor: '#f44336',
    });
    if (!res.confirm) return;

    try {
      await db.collection('bills').doc(this.data.billId).remove();
      await this.invalidateReports(this.data.dateStr);
      wx.showToast({ title: '已删除', icon: 'success' });
      setTimeout(() => {
        wx.navigateBack();
      }, 1000);
    } catch {
      wx.showToast({ title: '删除失败', icon: 'none' });
    }
  },

  async invalidateReports(billDate) {
    const app = getApp();
    const d = new Date(billDate);
    // 查找覆盖该日期的所有报告
    const res = await db.collection('reports')
      .where({
        user_id: app.globalData.openid,
        period_start: db.command.lte(d),
        period_end: db.command.gte(d),
      }).get();
    if (res.data.length > 0) {
      const ids = res.data.map(r => r._id);
      await Promise.all(ids.map(id => db.collection('reports').doc(id).remove()));
    }
  },

  formatDateStr(date) {
    const d = new Date(date);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  },
});
