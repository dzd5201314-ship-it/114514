const db = wx.cloud.database();

Page({
  data: {
    modes: [],
    showModal: false,
    editingId: '',
    formName: '',
    formDay: '',
    formDayIndex: 0,
    formThreshold: '',
    dayOptions: Array.from({ length: 28 }, (_, i) => String(i + 1)),
  },

  onShow() { this.loadModes(); },

  async loadModes() {
    const app = getApp();
    if (app.globalData.loginPromise) {
      await app.globalData.loginPromise;
    }
    const res = await db.collection('deferred_modes')
      .where({ user_id: app.globalData.openid }).get();
    this.setData({ modes: res.data });
  },

  showAddModal() {
    this.setData({
      showModal: true, editingId: '',
      formName: '', formDay: '', formDayIndex: 0, formThreshold: '',
    });
  },

  editMode(e) {
    const m = this.data.modes.find((x) => x._id === e.currentTarget.dataset.id);
    this.setData({
      showModal: true, editingId: m._id,
      formName: m.name, formDay: String(m.repayment_day),
      formDayIndex: m.repayment_day - 1,
      formThreshold: m.alert_threshold ? (m.alert_threshold / 100).toString() : '',
    });
  },

  onNameInput(e) { this.setData({ formName: e.detail.value }); },
  onThresholdInput(e) { this.setData({ formThreshold: e.detail.value }); },
  onDayChange(e) {
    this.setData({
      formDayIndex: parseInt(e.detail.value),
      formDay: this.data.dayOptions[e.detail.value],
    });
  },

  async saveMode() {
    const { editingId, formName, formDay, formThreshold } = this.data;
    if (!formName.trim() || !formDay) {
      wx.showToast({ title: '请完整填写信息', icon: 'none' });
      return;
    }
    const app = getApp();
    const data = {
      name: formName.trim(),
      repayment_day: parseInt(formDay),
      alert_threshold: Math.round((parseFloat(formThreshold) || 0) * 100),
    };
    if (editingId) {
      await db.collection('deferred_modes').doc(editingId).update({ data });
    } else {
      await db.collection('deferred_modes').add({
        data: { ...data, user_id: app.globalData.openid, created_at: new Date() },
      });
    }
    this.setData({ showModal: false });
    this.loadModes();
  },

  async deleteMode(e) {
    const res = await wx.showModal({ title: '确认删除', content: '删除后不可恢复' });
    if (res.confirm) {
      await db.collection('deferred_modes').doc(e.currentTarget.dataset.id).remove();
      this.loadModes();
    }
  },

  closeModal() { this.setData({ showModal: false }); },
});
