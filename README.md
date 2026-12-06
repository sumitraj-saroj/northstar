# Northstar - Calm Momentum-Style New Tab

A cinematic, adaptive light/dark Chrome New Tab extension (`Manifest V3`) built around a centered editorial hero, pill web search, slide-out Tasks drawer, and per-mode Unsplash or offline scenic photography.

## Features

- **Live Light & Dark Modes:** Follows `prefers-color-scheme` live via `matchMedia` without reloading, using CSS variables on `:root` overridden for dark mode, with adaptive scrims and frosted glass readability in both modes.
- **Per-Mode Unsplash Wallpapers & Fallbacks:** Supports separate Unsplash collection IDs for light and dark modes (`GET /photos/random` with `orientation=landscape` and `content_filter=high`), cached once per day per mode in `chrome.storage.local` with one-time `download_location` tracking, `"Photo by NAME on Unsplash"` attribution, preloaded crossfades, `"Refresh wallpaper"`, and bundled local fallback images ([nordic-coast.jpg](wallpapers/nordic-coast.jpg) for light, [alpine-mist.jpg](wallpapers/alpine-mist.jpg) for dark).
- **Centered Hero Stack, AI Bangs & `@` Tab/Bookmark Search:** Time-aware greeting (`Good morning / afternoon / evening, Sumit`), large `Playfair Display` clock, main focus commitment, and pill-shaped glass search bar (`Press / to search`) with built-in AI & site bangs (`!gem`, `!gpt`, `!cl`, `!p`, `!g`, `!yt`, `!gh`, plus custom bangs in Settings). Type `@` (`@tabs` or `@bm`) to search and jump directly to open Chrome tabs or bookmarks. `!gem` auto-fills and submits your prompt on `gemini.google.com` via a scoped content script.
- **Slide-Out Tasks Drawer (`Tasks · N`):** Bottom-right glass trigger (or press `N`) opens a 360px floating drawer with Enter-to-add, round checkboxes, a `Daily` recurring routine toggle (auto-resets unchecked every morning), Priority dot toggle, hover delete, `Clear done`, and carryover. `Esc` or outside click closes it.
- **Zen Photo-Only Mode (`Z`):** Click **Zen** in the top bar or press `Z` to fade out all dashboard UI and view only the background wallpaper (`Z`, `Esc`, or **Exit Zen (Z)** restores the UI).

## Install in Chrome (Unpacked)

1. Open Chrome and navigate to `chrome://extensions`.
2. Turn on **Developer mode** (top-right toggle).
3. Click **Load unpacked** and select `/home/sumit/Projects/search-extension`.
4. Press `Ctrl+T` to open a new tab, and optionally add your Unsplash Access Key and collection IDs in **Settings**.

## Run Unit Tests

```bash
npm test
```
