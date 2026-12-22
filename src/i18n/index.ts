// We load Czech as the primary default language while keeping English one tap away for bilingual households.
// Source: https://react.i18next.com/latest/using-with-hooks
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import cs from './locales/cs.json';
import en from './locales/en.json';

const savedLang = (() => {
  try {
    const val = globalThis.localStorage?.getItem('barfiq_lang');
    return val === 'en' ? 'en' : 'cs';
  } catch {
    return 'cs';
  }
})();

// We immediately align the document language attribute with the saved locale so screen readers use the right voice from first load.
if (typeof document !== 'undefined') {
  document.documentElement.lang = savedLang;
}

void i18n.use(initReactI18next).init({
  resources: {
    cs: { translation: cs },
    en: { translation: en },
  },
  lng: savedLang,
  fallbackLng: 'cs',
  interpolation: {
    escapeValue: false,
  },
});

export default i18n;
