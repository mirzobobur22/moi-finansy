import { createApp } from 'vue'
import App from './App.vue'
import './style.css'
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').then(registration => {
      const announce = () => { if (registration.waiting && navigator.serviceWorker.controller) window.dispatchEvent(new Event('finance-update-ready')) }
      announce()
      const watchInstall = () => registration.installing?.addEventListener('statechange', announce)
      watchInstall()
      registration.addEventListener('updatefound', watchInstall)
    }).catch(() => console.error('Service worker registration failed'))
  })
}

// Register the load handler before mounting, so an application error cannot
// prevent a later service worker update from being discovered.
createApp(App).mount('#app')
const currentUrl = new URL(location.href)
if (currentUrl.searchParams.has('recover')) {
  currentUrl.searchParams.delete('recover')
  history.replaceState(history.state, '', currentUrl.href)
}
