const db = wx.cloud.database();

Page({
  data: {
    expenseCategories: [],
    incomeCategories: [],
    showModal: false,
    editingId: '',
    formName: '',
    formBudget: '',
    formType: 'expense',
  },

  onShow() {
    this.loadCategories();
  },

  async loadCategories() {
    const app = getApp();
    if (app.globalData.loginPromise) {
      await app.globalData.loginPromise;
    }
    const res = await db.collection('categories')
      .where({ user_id: app.globalData.openid })
      .get();
    const expense = res.data.filter((c) => c.type === 'expense');
    const income = res.data.filter((c) => c.type === 'income');
    this.setData({ expenseCategories: expense, incomeCategories: income });
  },

  addCategory(e) {
    this.setData({
      showModal: true,
      editingId: '',
      formName: '',
      formBudget: '',
      formType: e.currentTarget.dataset.type,
    });
  },

  editCategory(e) {
    const id = e.currentTarget.dataset.id;
    const cat = [...this.data.expenseCategories, ...this.data.incomeCategories]
      .find((c) => c._id === id);
    this.setData({
      showModal: true, editingId: id,
      formName: cat.name,
      formBudget: cat.budget_limit ? (cat.budget_limit / 100).toString() : '',
      formType: cat.type,
    });
  },

  onNameInput(e) { this.setData({ formName: e.detail.value }); },
  onBudgetInput(e) { this.setData({ formBudget: e.detail.value }); },

  async saveCategory() {
    const { editingId, formName, formBudget, formType } = this.data;
    if (!formName.trim()) {
      wx.showToast({ title: '请输入分类名称', icon: 'none' });
      return;
    }
    const app = getApp();
    const budgetLimit = Math.round((parseFloat(formBudget) || 0) * 100);
    if (editingId) {
      await db.collection('categories').doc(editingId).update({
        data: { name: formName.trim(), budget_limit: budgetLimit },
      });
    } else {
      await db.collection('categories').add({
        data: {
          user_id: app.globalData.openid,
          name: formName.trim(),
          icon: 'default',
          color: '#999999',
          type: formType,
          budget_limit: budgetLimit,
          is_default: false,
          created_at: new Date(),
        },
      });
    }
    this.setData({ showModal: false });
    this.loadCategories();
  },

  async deleteCategory(e) {
    const id = e.currentTarget.dataset.id;
    const res = await wx.showModal({
      title: '确认删除',
      content: '删除后该分类下的流水不受影响，但不可恢复',
    });
    if (res.confirm) {
      await db.collection('categories').doc(id).remove();
      this.loadCategories();
    }
  },

  closeModal() { this.setData({ showModal: false }); },
});
