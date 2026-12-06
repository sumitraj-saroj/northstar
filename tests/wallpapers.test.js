import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildUnsplashRandomUrl,
  parseUnsplashPhoto,
  shouldFetchUnsplashForMode,
  fetchUnsplashWallpaper,
  trackUnsplashDownload,
  resolveWallpaperForMode,
} from '../src/wallpapers.js';

test('buildUnsplashRandomUrl sets landscape, high content filter, and optional collection', () => {
  const withoutCollection = buildUnsplashRandomUrl({});
  assert.match(withoutCollection, /orientation=landscape/);
  assert.match(withoutCollection, /content_filter=high/);
  assert.doesNotMatch(withoutCollection, /collections=/);

  const withCollection = buildUnsplashRandomUrl({ collectionId: '317099' });
  assert.match(withCollection, /collections=317099/);
});

test('shouldFetchUnsplashForMode checks key, daily cache freshness, and collection match', () => {
  const baseSettings = {
    unsplashAccessKey: 'demo-key',
    unsplashLightCollectionId: '111',
    unsplashDarkCollectionId: '222',
    customWallpaperDataUrl: '',
    customWallpaperUrl: '',
  };

  assert.equal(
    shouldFetchUnsplashForMode({
      settings: { ...baseSettings, unsplashAccessKey: '' },
      cacheByMode: {},
      mode: 'light',
      todayKey: '2026-12-06',
    }),
    false
  );

  assert.equal(
    shouldFetchUnsplashForMode({
      settings: baseSettings,
      cacheByMode: { light: null, dark: null },
      mode: 'light',
      todayKey: '2026-12-06',
    }),
    true
  );

  assert.equal(
    shouldFetchUnsplashForMode({
      settings: baseSettings,
      cacheByMode: {
        light: { dateKey: '2026-12-06', collectionId: '111', url: 'https://img.example/1.jpg' },
        dark: null,
      },
      mode: 'light',
      todayKey: '2026-12-06',
    }),
    false
  );

  // Dark mode still needs its own daily fetch
  assert.equal(
    shouldFetchUnsplashForMode({
      settings: baseSettings,
      cacheByMode: {
        light: { dateKey: '2026-12-06', collectionId: '111', url: 'https://img.example/1.jpg' },
        dark: null,
      },
      mode: 'dark',
      todayKey: '2026-12-06',
    }),
    true
  );

  // Changed collection ID invalidates today's cache
  assert.equal(
    shouldFetchUnsplashForMode({
      settings: { ...baseSettings, unsplashLightCollectionId: '999' },
      cacheByMode: {
        light: { dateKey: '2026-12-06', collectionId: '111', url: 'https://img.example/1.jpg' },
      },
      mode: 'light',
      todayKey: '2026-12-06',
    }),
    true
  );
});

test('fetchUnsplashWallpaper and trackUnsplashDownload send Client-ID header and parse attribution', async () => {
  const calls = [];
  const mockFetch = async (url, init) => {
    calls.push({ url, init });
    if (url.includes('/photos/random')) {
      return {
        ok: true,
        json: async () => ({
          urls: { raw: 'https://images.unsplash.com/photo-123' },
          user: { name: 'Ansel Adams', links: { html: 'https://unsplash.com/@ansel' } },
          links: { download_location: 'https://api.unsplash.com/photos/123/download?ixid=abc' },
        }),
      };
    }
    return { ok: true, json: async () => ({ url: 'ok' }) };
  };

  const entry = await fetchUnsplashWallpaper({
    accessKey: 'test-key-123',
    collectionId: '317099',
    dateKey: '2026-12-06',
    fetchImpl: mockFetch,
  });

  assert.equal(calls.length, 1);
  assert.equal(calls[0].init.headers.Authorization, 'Client-ID test-key-123');
  assert.equal(entry.photographerName, 'Ansel Adams');
  assert.match(entry.photographerUrl, /utm_source=northstar/);
  assert.match(entry.url, /w=1920/);

  const tracked = await trackUnsplashDownload({
    downloadLocation: entry.downloadLocation,
    accessKey: 'test-key-123',
    fetchImpl: mockFetch,
  });
  assert.equal(tracked, true);
  assert.equal(calls.length, 2);
  assert.equal(calls[1].url, 'https://api.unsplash.com/photos/123/download?ixid=abc');
  assert.equal(calls[1].init.headers.Authorization, 'Client-ID test-key-123');
});

test('parseUnsplashPhoto throws on invalid payload and resolveWallpaperForMode falls back per mode', () => {
  assert.throws(() => parseUnsplashPhoto({}, { dateKey: '2026-12-06' }), /Unexpected response/);

  const settings = {
    unsplashAccessKey: '',
    lightFallbackWallpaperId: 'nordic-coast',
    darkFallbackWallpaperId: 'alpine-mist',
    customWallpaperDataUrl: '',
    customWallpaperUrl: '',
  };

  const lightRes = resolveWallpaperForMode(settings, { light: null, dark: null }, 'light');
  assert.equal(lightRes.source, 'fallback');
  assert.equal(lightRes.url, 'wallpapers/nordic-coast.jpg');

  const darkRes = resolveWallpaperForMode(settings, { light: null, dark: null }, 'dark');
  assert.equal(darkRes.source, 'fallback');
  assert.equal(darkRes.url, 'wallpapers/alpine-mist.jpg');
});
