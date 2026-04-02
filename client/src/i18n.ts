import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';

import koCommon from '../../locales/ko/common.json';
import koAuth from '../../locales/ko/auth.json';
import koChat from '../../locales/ko/chat.json';
import koAgent from '../../locales/ko/agent.json';
import koAdmin from '../../locales/ko/admin.json';
import koError from '../../locales/ko/error.json';
import koHome from '../../locales/ko/home.json';
import koCallnask from '../../locales/ko/callnask.json';
import koSafeShare from '../../locales/ko/safeShare.json';

import enCommon from '../../locales/en/common.json';
import enAuth from '../../locales/en/auth.json';
import enChat from '../../locales/en/chat.json';
import enAgent from '../../locales/en/agent.json';
import enAdmin from '../../locales/en/admin.json';
import enError from '../../locales/en/error.json';
import enHome from '../../locales/en/home.json';
import enCallnask from '../../locales/en/callnask.json';
import enSafeShare from '../../locales/en/safeShare.json';

import jpCommon from '../../locales/jp/common.json';
import jpAuth from '../../locales/jp/auth.json';
import jpChat from '../../locales/jp/chat.json';
import jpAgent from '../../locales/jp/agent.json';
import jpAdmin from '../../locales/jp/admin.json';
import jpError from '../../locales/jp/error.json';
import jpHome from '../../locales/jp/home.json';
import jpCallnask from '../../locales/jp/callnask.json';
import jpSafeShare from '../../locales/jp/safeShare.json';

import esCommon from '../../locales/es/common.json';
import esAuth from '../../locales/es/auth.json';
import esChat from '../../locales/es/chat.json';
import esAgent from '../../locales/es/agent.json';
import esAdmin from '../../locales/es/admin.json';
import esError from '../../locales/es/error.json';
import esHome from '../../locales/es/home.json';
import esCallnask from '../../locales/es/callnask.json';
import esSafeShare from '../../locales/es/safeShare.json';

import ptCommon from '../../locales/pt/common.json';
import ptAuth from '../../locales/pt/auth.json';
import ptChat from '../../locales/pt/chat.json';
import ptAgent from '../../locales/pt/agent.json';
import ptAdmin from '../../locales/pt/admin.json';
import ptError from '../../locales/pt/error.json';
import ptHome from '../../locales/pt/home.json';
import ptCallnask from '../../locales/pt/callnask.json';
import ptSafeShare from '../../locales/pt/safeShare.json';

import phCommon from '../../locales/ph/common.json';
import phAuth from '../../locales/ph/auth.json';
import phChat from '../../locales/ph/chat.json';
import phAgent from '../../locales/ph/agent.json';
import phAdmin from '../../locales/ph/admin.json';
import phError from '../../locales/ph/error.json';
import phHome from '../../locales/ph/home.json';
import phCallnask from '../../locales/ph/callnask.json';
import phSafeShare from '../../locales/ph/safeShare.json';

import zhCommon from '../../locales/zh/common.json';
import zhAuth from '../../locales/zh/auth.json';
import zhChat from '../../locales/zh/chat.json';
import zhAgent from '../../locales/zh/agent.json';
import zhAdmin from '../../locales/zh/admin.json';
import zhError from '../../locales/zh/error.json';
import zhHome from '../../locales/zh/home.json';
import zhCallnask from '../../locales/zh/callnask.json';
import zhSafeShare from '../../locales/zh/safeShare.json';

import thCommon from '../../locales/th/common.json';
import thAuth from '../../locales/th/auth.json';
import thChat from '../../locales/th/chat.json';
import thAgent from '../../locales/th/agent.json';
import thAdmin from '../../locales/th/admin.json';
import thError from '../../locales/th/error.json';
import thHome from '../../locales/th/home.json';
import thCallnask from '../../locales/th/callnask.json';
import thSafeShare from '../../locales/th/safeShare.json';

import hiCommon from '../../locales/hi/common.json';
import hiAuth from '../../locales/hi/auth.json';
import hiChat from '../../locales/hi/chat.json';
import hiAgent from '../../locales/hi/agent.json';
import hiAdmin from '../../locales/hi/admin.json';
import hiError from '../../locales/hi/error.json';
import hiHome from '../../locales/hi/home.json';
import hiCallnask from '../../locales/hi/callnask.json';
import hiSafeShare from '../../locales/hi/safeShare.json';

import ruCommon from '../../locales/ru/common.json';
import ruAuth from '../../locales/ru/auth.json';
import ruChat from '../../locales/ru/chat.json';
import ruAgent from '../../locales/ru/agent.json';
import ruAdmin from '../../locales/ru/admin.json';
import ruError from '../../locales/ru/error.json';
import ruHome from '../../locales/ru/home.json';
import ruCallnask from '../../locales/ru/callnask.json';
import ruSafeShare from '../../locales/ru/safeShare.json';

const resources = {
  ko: {
    common: koCommon,
    auth: koAuth,
    chat: koChat,
    agent: koAgent,
    admin: koAdmin,
    error: koError,
    home: koHome,
    callnask: koCallnask,
    safeShare: koSafeShare,
  },
  en: {
    common: enCommon,
    auth: enAuth,
    chat: enChat,
    agent: enAgent,
    admin: enAdmin,
    error: enError,
    home: enHome,
    callnask: enCallnask,
    safeShare: enSafeShare,
  },
  jp: {
    common: jpCommon,
    auth: jpAuth,
    chat: jpChat,
    agent: jpAgent,
    admin: jpAdmin,
    error: jpError,
    home: jpHome,
    callnask: jpCallnask,
    safeShare: jpSafeShare,
  },
  es: {
    common: esCommon,
    auth: esAuth,
    chat: esChat,
    agent: esAgent,
    admin: esAdmin,
    error: esError,
    home: esHome,
    callnask: esCallnask,
    safeShare: esSafeShare,
  },
  pt: {
    common: ptCommon,
    auth: ptAuth,
    chat: ptChat,
    agent: ptAgent,
    admin: ptAdmin,
    error: ptError,
    home: ptHome,
    callnask: ptCallnask,
    safeShare: ptSafeShare,
  },
  ph: {
    common: phCommon,
    auth: phAuth,
    chat: phChat,
    agent: phAgent,
    admin: phAdmin,
    error: phError,
    home: phHome,
    callnask: phCallnask,
    safeShare: phSafeShare,
  },
  zh: {
    common: zhCommon,
    auth: zhAuth,
    chat: zhChat,
    agent: zhAgent,
    admin: zhAdmin,
    error: zhError,
    home: zhHome,
    callnask: zhCallnask,
    safeShare: zhSafeShare,
  },
  th: {
    common: thCommon,
    auth: thAuth,
    chat: thChat,
    agent: thAgent,
    admin: thAdmin,
    error: thError,
    home: thHome,
    callnask: thCallnask,
    safeShare: thSafeShare,
  },
  hi: {
    common: hiCommon,
    auth: hiAuth,
    chat: hiChat,
    agent: hiAgent,
    admin: hiAdmin,
    error: hiError,
    home: hiHome,
    callnask: hiCallnask,
    safeShare: hiSafeShare,
  },
  ru: {
    common: ruCommon,
    auth: ruAuth,
    chat: ruChat,
    agent: ruAgent,
    admin: ruAdmin,
    error: ruError,
    home: ruHome,
    callnask: ruCallnask,
    safeShare: ruSafeShare,
  },
};

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources,
    defaultNS: 'common',
    ns: ['common', 'auth', 'chat', 'agent', 'admin', 'error', 'home', 'callnask', 'safeShare'],
    fallbackLng: 'en',
    supportedLngs: ['ko', 'en', 'jp', 'es', 'pt', 'ph', 'zh', 'th', 'hi', 'ru'],
    detection: {
      order: ['localStorage', 'navigator', 'htmlTag'],
      caches: ['localStorage'],
      lookupLocalStorage: 'i18nextLng',
    },
    interpolation: {
      escapeValue: false,
    },
    react: {
      useSuspense: false,
    },
  });

export default i18n;
