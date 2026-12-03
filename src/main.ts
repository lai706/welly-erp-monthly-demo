import { createApp } from 'vue'
import { createPinia } from 'pinia'
import PrimeVue from 'primevue/config'
import zhTW from 'primelocale/zh-TW.json'
import 'primeicons/primeicons.css'
import './styles/base.css'

import App from './App.vue'
import router from './router'
import { AppPreset } from './theme'

const app = createApp(App)

app.use(createPinia())
app.use(router)
app.use(PrimeVue, {
  theme: {
    preset: AppPreset,
    options: {
      // 目前只做淺色版面；此 class 不會被套用，因此不隨系統切換深色模式
      darkModeSelector: '.app-dark',
    },
  },
  locale: zhTW['zh-TW'],
})

app.mount('#app')
