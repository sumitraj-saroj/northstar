/**
 * Storage persistence layer for Northstar.
 * Uses chrome.storage.local in extension context, with automatic localStorage fallback
 * when previewed in a regular browser tab.
 */

import { toDateKey, createTask } from './taskEngine.js';

const STORAGE_KEY = 'northstar_dashboard_v1';

export const DEFAULT_QUICK_LINKS = [
  { id: 'link_gmail', label: 'Gmail', url: 'https://mail.google.com' },
  { id: 'link_calendar', label: 'Calendar', url: 'https://calendar.google.com' },
  { id: 'link_github', label: 'GitHub', url: 'https://github.com' },
  { id: 'link_drive', label: 'Drive', url: 'https://drive.google.com' },
  { id: 'link_docs', label: 'Docs', url: 'https://docs.google.com' },
  { id: 'link_gemini', label: 'Gemini', url: 'https://gemini.google.com' },
];

export function createDefaultState(todayKey = toDateKey()) {
  return {
    version: 1,
    initialized: true,
    settings: {
      userName: 'Sumit',
      use24Hour: false,
      quoteMode: 'per-tab',
      pinnedQuoteId: null,
      lightFallbackWallpaperId: 'nordic-coast',
      darkFallbackWallpaperId: 'alpine-mist',
      unsplashAccessKey: '',
      unsplashLightCollectionId: '',
      unsplashDarkCollectionId: '',
      customWallpaperUrl: '',
      customWallpaperDataUrl: '',
      backdropDim: 32,
      glassBlur: 20,
      focusMinutes: 25,
      breakMinutes: 5,
      showTimerWidget: false,
      showLinksWidget: false,
    },
    wallpaperCacheByMode: {
      light: null,
      dark: null,
    },
    tasks: [
      createTask({
        id: 'starter_1',
        title: "Review today's top priorities",
        date: todayKey,
        priority: 'high',
      }),
      createTask({
        id: 'starter_2',
        title: 'Finish main deep-work block',
        date: todayKey,
        priority: 'normal',
      }),
    ],
    focusByDate: {},
    customQuotes: [],
    customBangs: [],
    quickLinks: [...DEFAULT_QUICK_LINKS],
    focusSessionsByDate: {},
  };
}

function hasChromeStorage() {
  return typeof chrome !== 'undefined' && Boolean(chrome?.storage?.local);
}

export function mergeWithDefaults(raw, todayKey = toDateKey()) {
  const defaults = createDefaultState(todayKey);
  if (!raw || typeof raw !== 'object') return defaults;

  const rawSettings = raw.settings && typeof raw.settings === 'object' ? raw.settings : {};
  const rawCache =
    raw.wallpaperCacheByMode && typeof raw.wallpaperCacheByMode === 'object'
      ? raw.wallpaperCacheByMode
      : {};

  return {
    version: 1,
    initialized: true,
    settings: {
      ...defaults.settings,
      ...rawSettings,
    },
    wallpaperCacheByMode: {
      light: rawCache.light && typeof rawCache.light === 'object' ? rawCache.light : null,
      dark: rawCache.dark && typeof rawCache.dark === 'object' ? rawCache.dark : null,
    },
    tasks: Array.isArray(raw.tasks) ? raw.tasks : defaults.tasks,
    focusByDate: raw.focusByDate && typeof raw.focusByDate === 'object' ? raw.focusByDate : {},
    customQuotes: Array.isArray(raw.customQuotes) ? raw.customQuotes : [],
    customBangs: Array.isArray(raw.customBangs) ? raw.customBangs : [],
    quickLinks: Array.isArray(raw.quickLinks) ? raw.quickLinks : defaults.quickLinks,
    focusSessionsByDate:
      raw.focusSessionsByDate && typeof raw.focusSessionsByDate === 'object'
        ? raw.focusSessionsByDate
        : {},
  };
}

export async function loadState() {
  if (hasChromeStorage()) {
    const result = await chrome.storage.local.get(STORAGE_KEY);
    const raw = result?.[STORAGE_KEY];
    const state = mergeWithDefaults(raw);
    if (!raw) {
      await saveState(state);
    }
    return state;
  }

  try {
    const serialized = globalThis.localStorage?.getItem(STORAGE_KEY);
    if (!serialized) {
      const fresh = createDefaultState();
      await saveState(fresh);
      return fresh;
    }
    return mergeWithDefaults(JSON.parse(serialized));
  } catch {
    return createDefaultState();
  }
}

export async function saveState(state) {
  if (hasChromeStorage()) {
    await chrome.storage.local.set({ [STORAGE_KEY]: state });
    return;
  }

  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota issues in preview mode
  }
}

export function serializeBackup(state) {
  const exportPayload = {
    app: 'Northstar',
    exportedAt: new Date().toISOString(),
    data: {
      ...state,
      settings: {
        ...state.settings,
        // Never export secret API keys inside shared backups unless user keeps it locally
        unsplashAccessKey: '',
      },
    },
  };
  return JSON.stringify(exportPayload, null, 2);
}

export function parseBackup(jsonText) {
  const parsed = JSON.parse(jsonText);
  const candidate = parsed?.data && typeof parsed.data === 'object' ? parsed.data : parsed;
  if (!candidate || typeof candidate !== 'object' || !Array.isArray(candidate.tasks)) {
    throw new Error('Invalid Northstar backup file: missing tasks array');
  }
  return mergeWithDefaults(candidate);
}
