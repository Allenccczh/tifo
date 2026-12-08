module.exports = function (timeline) {
  const page = {
    data: { label: timeline ? 'B：开启朋友圈页面能力' : 'A：仅开启聊天分享（当前配置）', imagePath: '', errorText: '' },
    onLoad() {
      const info = wx.getSystemInfoSync()
      this.setData({ platform: info.platform, version: info.version, SDKVersion: info.SDKVersion })
    },
    onShareAppMessage() { return {} },
    onReady() {
      wx.createSelectorQuery().select('#shareProbe').fields({ node: true }).exec((result) => {
        const canvas = result[0] && result[0].node
        if (!canvas) return this.reportError('canvas', { errMsg: 'Canvas node missing' })
        canvas.width = 600
        canvas.height = 400
        const ctx = canvas.getContext('2d')
        ctx.fillStyle = '#fffdf6'
        ctx.fillRect(0, 0, 600, 400)
        ctx.fillStyle = '#00884b'
        ctx.font = 'bold 42px sans-serif'
        ctx.fillText('TiFo - Share Check', 40, 170)
        wx.canvasToTempFilePath({
          canvas,
          fileType: 'png',
          success: (image) => this.setData({ imagePath: image.tempFilePath }),
          fail: (error) => this.reportError('export', error),
        })
      })
    },
    share() {
      if (!this.data.imagePath) return
      wx.showShareImageMenu({
        path: this.data.imagePath,
        fail: (error) => this.reportError('share', error),
      })
    },
    reportError(stage, error) {
      const detail = JSON.stringify({ stage, imagePath: this.data.imagePath, ...error }, null, 2)
      this.setData({ errorText: detail })
      wx.showModal({ title: '完整接口结果', content: detail, showCancel: false })
    },
    switchPage() { wx.redirectTo({ url: '/pages/' + (timeline ? 'control' : 'timeline') + '/index' }) },
  }
  if (timeline) page.onShareTimeline = function () { return {} }
  return page
}
