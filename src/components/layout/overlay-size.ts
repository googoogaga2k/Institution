// 弹窗按任务密度选档；侧栏为对照阅读保留主页面空间。移动端由 Astryx 按视口收窄。
export const overlaySize = {
  dialog: { compact: '28rem', standard: '44rem', data: '72rem' },
  drawer: { preview: '40rem', detail: '52rem' },
  dialogMaxHeight: 'min(88dvh, 60rem)',
} as const
