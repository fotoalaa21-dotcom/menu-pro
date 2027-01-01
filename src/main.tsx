import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { getSavedLanguagePreference, applyDocumentLanguage } from './utils/translations';
import { toLatinDigits } from './utils/formatters';

// Immediately apply auto-detected browser language & RTL/LTR direction before first paint
applyDocumentLanguage(getSavedLanguagePreference());

// Guard against browser-level IndexedDB closing/hidden rejections when iframes or tabs lose focus
if (typeof window !== 'undefined') {
  window.addEventListener('unhandledrejection', (event) => {
    const reason = event.reason;
    const msg = typeof reason === 'string' ? reason : reason?.message || '';
    if (
      msg.includes('Database is closing') ||
      msg.includes('closing/hidden') ||
      msg.includes('The database connection is closing')
    ) {
      event.preventDefault();
      console.warn('Handled benign IndexedDB lifecycle rejection:', msg);
    }
  });

  if (import.meta.env.DEV && 'serviceWorker' in navigator) {
    navigator.serviceWorker.getRegistrations().then((regs) => {
      regs.forEach((reg) => {
        const scriptUrl = reg.active?.scriptURL || reg.installing?.scriptURL || reg.waiting?.scriptURL || '';
        if (scriptUrl.includes('dev-sw.js')) {
          reg.unregister().catch(() => {});
        }
      });
    }).catch(() => {});
  }
}

// Force English (Western: 0-9) numerals globally across the entire website
const origNumToLocaleString = Number.prototype.toLocaleString;
Number.prototype.toLocaleString = function(locales?: Intl.LocalesArgument, options?: Intl.NumberFormatOptions) {
  if (!locales || (typeof locales === 'string' && (locales.startsWith('ar') || locales === 'default'))) {
    return toLatinDigits(origNumToLocaleString.call(this, 'en-US', options));
  }
  return toLatinDigits(origNumToLocaleString.call(this, locales, options));
};

const normalizeArabicLocale = (locales?: Intl.LocalesArgument): Intl.LocalesArgument => {
  if (typeof locales === 'string' && locales.startsWith('ar')) {
    return `${locales.split('-u-')[0]}-u-nu-latn`;
  }
  return locales || 'ar-EG-u-nu-latn';
};

const origDateToLocaleString = Date.prototype.toLocaleString;
Date.prototype.toLocaleString = function(locales?: Intl.LocalesArgument, options?: Intl.DateTimeFormatOptions) {
  return toLatinDigits(origDateToLocaleString.call(this, normalizeArabicLocale(locales), options));
};

const origDateToLocaleDateString = Date.prototype.toLocaleDateString;
Date.prototype.toLocaleDateString = function(locales?: Intl.LocalesArgument, options?: Intl.DateTimeFormatOptions) {
  return toLatinDigits(origDateToLocaleDateString.call(this, normalizeArabicLocale(locales), options));
};

const origDateToLocaleTimeString = Date.prototype.toLocaleTimeString;
Date.prototype.toLocaleTimeString = function(locales?: Intl.LocalesArgument, options?: Intl.DateTimeFormatOptions) {
  return toLatinDigits(origDateToLocaleTimeString.call(this, normalizeArabicLocale(locales), options));
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
