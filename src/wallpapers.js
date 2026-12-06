/**
 * Dual-mode (light / dark) Wallpaper & Unsplash API system for Northstar.
 * - Bundled local fallback photograph per mode (nordic-coast for light, alpine-mist for dark)
 * - Unsplash GET /photos/random with orientation=landscape, content_filter=high, per-mode collection IDs
 * - Once-per-day-per-mode caching and one-time download_location tracking
 * - Preload helper for zero-flash crossfade swaps
 */

export const BUILTIN_WALLPAPERS = [
  {
    id: 'alpine-mist',
    name: 'Alpine Mist',
    uri: 'wallpapers/alpine-mist.jpg',
    preview: '#1c2633',
  },
  {
    id: 'nordic-coast',
    name: 'Nordic Coast',
    uri: 'wallpapers/nordic-coast.jpg',
    preview: '#5b6670',
  },
  {
    id: 'forest-fog',
    name: 'Forest Fog',
    uri: 'wallpapers/forest-fog.jpg',
    preview: '#2f3d39',
  },
  {
    id: 'desert-dusk',
    name: 'Desert Dusk',
    uri: 'wallpapers/desert-dusk.jpg',
    preview: '#222430',
  },
];

export const MODE_FALLBACK_WALLPAPER = {
  light: 'nordic-coast',
  dark: 'alpine-mist',
};

export function getBuiltinWallpaper(wallpaperId) {
  return BUILTIN_WALLPAPERS.find((w) => w.id === wallpaperId) || BUILTIN_WALLPAPERS[0];
}

export function getFallbackWallpaperForMode(mode = 'dark', settings = {}) {
  const customId =
    mode === 'light' ? settings.lightFallbackWallpaperId : settings.darkFallbackWallpaperId;
  const fallbackId = customId || MODE_FALLBACK_WALLPAPER[mode] || 'alpine-mist';
  return getBuiltinWallpaper(fallbackId);
}

/**
 * Build Unsplash random photo endpoint with orientation=landscape, content_filter=high,
 * and optional collection ID for the active theme mode.
 */
export function buildUnsplashRandomUrl({ collectionId = '' } = {}) {
  const params = new URLSearchParams({
    orientation: 'landscape',
    content_filter: 'high',
  });
  const cleanCollection = String(collectionId || '').trim();
  if (cleanCollection) {
    params.set('collections', cleanCollection);
  }
  return `https://api.unsplash.com/photos/random?${params.toString()}`;
}

export function buildUnsplashAttributionUrl(rawUrl) {
  const base = String(rawUrl || 'https://unsplash.com').trim();
  try {
    const u = new URL(base);
    u.searchParams.set('utm_source', 'northstar');
    u.searchParams.set('utm_medium', 'referral');
    return u.toString();
  } catch {
    return 'https://unsplash.com/?utm_source=northstar&utm_medium=referral';
  }
}

export function parseUnsplashPhoto(photo, { dateKey, collectionId = '' }) {
  if (!photo || typeof photo !== 'object' || !photo.urls) {
    throw new Error('Unexpected response from Unsplash API.');
  }
  const rawUrl = photo.urls.raw
    ? `${photo.urls.raw}${photo.urls.raw.includes('?') ? '&' : '?'}w=1920&auto=format&fit=crop&q=82`
    : photo.urls.full || photo.urls.regular;

  if (!rawUrl) {
    throw new Error('Unsplash photo did not include an image URL.');
  }

  return {
    dateKey,
    collectionId: String(collectionId || '').trim(),
    url: rawUrl,
    photographerName: photo.user?.name || 'Unsplash Photographer',
    photographerUrl: buildUnsplashAttributionUrl(
      photo.user?.links?.html || 'https://unsplash.com'
    ),
    unsplashUrl: buildUnsplashAttributionUrl('https://unsplash.com'),
    downloadLocation: photo.links?.download_location || '',
    downloadTracked: false,
  };
}

export function getCollectionIdForMode(settings, mode) {
  return mode === 'light'
    ? String(settings.unsplashLightCollectionId || '').trim()
    : String(settings.unsplashDarkCollectionId || '').trim();
}

export function isUnsplashCacheFresh(cacheEntry, modeSettingsCollectionId, todayKey) {
  if (!cacheEntry || !cacheEntry.url) return false;
  if (cacheEntry.dateKey !== todayKey) return false;
  return (cacheEntry.collectionId || '') === (modeSettingsCollectionId || '');
}

/**
 * Determine whether we should fetch a fresh Unsplash wallpaper for the given mode.
 */
export function shouldFetchUnsplashForMode({ settings, cacheByMode, mode, todayKey }) {
  const accessKey = String(settings.unsplashAccessKey || '').trim();
  if (!accessKey) return false;
  if (settings.customWallpaperDataUrl || settings.customWallpaperUrl) return false;
  const collectionId = getCollectionIdForMode(settings, mode);
  const entry = cacheByMode?.[mode];
  return !isUnsplashCacheFresh(entry, collectionId, todayKey);
}

/**
 * Call Unsplash GET /photos/random and return normalized cache entry.
 */
export async function fetchUnsplashWallpaper({
  accessKey,
  collectionId = '',
  dateKey,
  fetchImpl = globalThis.fetch,
}) {
  const cleanKey = String(accessKey || '').trim();
  if (!cleanKey) {
    throw new Error('Missing Unsplash access key.');
  }

  const endpoint = buildUnsplashRandomUrl({ collectionId });
  const response = await fetchImpl(endpoint, {
    headers: {
      Authorization: `Client-ID ${cleanKey}`,
      'Accept-Version': 'v1',
    },
  });

  if (!response.ok) {
    throw new Error(`Unsplash request failed (${response.status}).`);
  }

  const payload = await response.json();
  return parseUnsplashPhoto(payload, { dateKey, collectionId });
}

/**
 * Trigger Unsplash download_location endpoint once when a new wallpaper is set.
 */
export async function trackUnsplashDownload({
  downloadLocation,
  accessKey,
  fetchImpl = globalThis.fetch,
}) {
  const cleanLoc = String(downloadLocation || '').trim();
  const cleanKey = String(accessKey || '').trim();
  if (!cleanLoc || !cleanKey) return false;

  try {
    const res = await fetchImpl(cleanLoc, {
      headers: {
        Authorization: `Client-ID ${cleanKey}`,
        'Accept-Version': 'v1',
      },
    });
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * Resolve the active wallpaper and optional Unsplash attribution for the given mode.
 * Uses custom upload/URL first if set, else cached daily Unsplash photo (if key present),
 * else the mode's bundled local fallback photograph.
 */
export function resolveWallpaperForMode(settings, cacheByMode, mode) {
  if (settings.customWallpaperDataUrl) {
    return { url: settings.customWallpaperDataUrl, attribution: null, source: 'custom-file' };
  }
  if (settings.customWallpaperUrl) {
    return { url: settings.customWallpaperUrl, attribution: null, source: 'custom-url' };
  }

  const hasKey = Boolean(String(settings.unsplashAccessKey || '').trim());
  const cached = cacheByMode?.[mode];
  if (hasKey && cached?.url) {
    return {
      url: cached.url,
      attribution: {
        photographerName: cached.photographerName,
        photographerUrl: cached.photographerUrl,
        unsplashUrl: cached.unsplashUrl || buildUnsplashAttributionUrl('https://unsplash.com'),
      },
      source: 'unsplash',
    };
  }

  const fallback = getFallbackWallpaperForMode(mode, settings);
  return { url: fallback.uri, attribution: null, source: 'fallback' };
}

/**
 * Preload an image URL before swapping layers so crossfades never flash blank.
 */
export function preloadImageUrl(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = async () => {
      try {
        if (typeof img.decode === 'function') {
          await img.decode();
        }
      } catch {
        // Ignore decode rejection if onload succeeded
      }
      resolve(url);
    };
    img.onerror = () => reject(new Error(`Could not load image: ${url}`));
    img.src = url;
  });
}

/**
 * Compress an uploaded image File into a crisp JPEG data URL
 * so it persists reliably in chrome.storage.local.
 */
export function compressImageFile(file, maxWidth = 1920, maxHeight = 1080, quality = 0.84) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) {
      reject(new Error('Please select a valid image file.'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Selected file could not be decoded as an image.'));
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width, maxHeight / img.height);
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}
