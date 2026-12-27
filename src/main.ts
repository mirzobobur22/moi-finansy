import { createApp } from 'vue'
import App from './App.vue'
import './style.css'
createApp(App).mount('#app')

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').then(registration => {
      const announce = () => { if (registration.waiting && navigator.serviceWorker.controller) window.dispatchEvent(new Event('finance-update-ready')) }
      announce()
      registration.addEventListener('updatefound', () => registration.installing?.addEventListener('statechange', announce))
    }).catch(() => console.error('Service worker registration failed'))
  })
}
