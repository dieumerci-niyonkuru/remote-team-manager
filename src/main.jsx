import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './index.css'
import { polyfillCountryFlagEmojis } from 'country-flag-emoji-polyfill'
import flagFontUrl from 'country-flag-emoji-polyfill/dist/TwemojiCountryFlags.woff2?url'

// Windows has no pictures for country flags and shows two letters instead
// ("RW" for Rwanda). Where that happens, load a small font that has only the
// flags; the font is served with the app, never from another site.
polyfillCountryFlagEmojis('Twemoji Country Flags', flagFontUrl)

ReactDOM.createRoot(document.getElementById('root')).render(
  <App />
)

// Register PWA Service Worker
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.getRegistrations().then(registrations => {
    for (let registration of registrations) {
      registration.unregister()
      console.log('SW unregistered successfully')
    }
  })
}
