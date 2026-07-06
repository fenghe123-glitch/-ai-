import { createApp } from 'vue'
import './styles/design-tokens.css'
import './shims/uni-app'
import { setRouter, uni } from './shims/uni-app'
import { registerGlobalComponents } from './shims/components'
import router from './router'
import App from './App.vue'

const app = createApp(App)

registerGlobalComponents(app)
app.use(router)
setRouter(router)

app.mount('#app')
