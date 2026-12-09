import { createI18n } from 'vue-i18n'
import zhCN from './locales/zh-CN'

const i18n = createI18n({
  legacy: false, // 使用Composition API
  locale: 'zh-CN',
  fallbackLocale: 'zh-CN',
  messages: {
    'zh-CN': zhCN
  },
  globalInjection: true // 注入$t到所有组件
})

export default i18n
