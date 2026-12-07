# Northstar

[![CI](https://github.com/sumitraj-saroj/northstar/actions/workflows/ci.yml/badge.svg)](https://github.com/sumitraj-saroj/northstar/actions/workflows/ci.yml)
![Manifest V3](https://img.shields.io/badge/Chrome-Manifest%20V3-0f766e?style=flat-square)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue?style=flat-square)](LICENSE)

A calm, cinematic Chrome & Firefox New Tab extension (`Manifest V3`) built around a centered editorial hero, frosted glass pill search with AI bangs and open-tab/bookmark search, a slide-out Tasks drawer with daily recurring routines, Zen photo-only mode, and adaptive light/dark scenic photography.

![Northstar New Tab Dashboard](docs/preview.png)

## Features

- **Adaptive Light & Dark Modes:** Tracks `prefers-color-scheme` live via `matchMedia` with zero page reload, using CSS variables across surfaces, scrims, and frosted glass panels.
- **Per-Mode Unsplash Wallpapers & Offline Fallbacks:** Supports separate Unsplash collection IDs for light and dark themes (`GET /photos/random` with `orientation=landscape` and `content_filter=high`), cached once per day per mode in `chrome.storage.local` with `download_location` reporting, `"Photo by NAME on Unsplash"` attribution, preloaded crossfades, manual `"Refresh wallpaper"`, and bundled local fallback photography ([nordic-coast.jpg](wallpapers/nordic-coast.jpg), [alpine-mist.jpg](wallpapers/alpine-mist.jpg), [forest-fog.jpg](wallpapers/forest-fog.jpg), and [desert-dusk.jpg](wallpapers/desert-dusk.jpg)).
- **Centered Hero & Self-Hosted Typography:** Displays a time-aware greeting, `Playfair Display` tabular clock with top-right `AM`/`PM`, borderless underline main focus commitment, and bottom-pinned serif quote with `Inter` UI typography (fonts bundled locally in [fonts/](fonts)).
- **AI & Site Search Bangs (`!`):** Built-in bangs for `!gem` (Gemini), `!gpt` (ChatGPT), `!cl` (Claude), `!p` (Perplexity), `!g` (Google), `!yt` (YouTube), and `!gh` (GitHub), plus custom bangs configurable in Settings. Typing `!gem <prompt>` auto-fills and submits on `gemini.google.com` via a scoped content script ([geminiContent.js](src/geminiContent.js)).
- **Open-Tab & Bookmark Search (`@`):** Type `@` (all), `@tabs` (open tabs), or `@bm` (bookmarks) in the search pill to filter and jump straight to an existing tab or saved bookmark.
- **Slide-Out Tasks Drawer (`Tasks · N`):** Floating 360px drawer (`N` key or bottom-right pill) with Enter-to-add, round completion checkboxes, a `Daily` recurring habit toggle that resets unchecked each morning, priority dot toggle, hover delete, `Clear done`, and overdue carryover.
- **Zen / Photo-Only Mode (`Z`):** Fades out the entire dashboard UI to enjoy the clean wallpaper; press `Z`, `Esc`, or **Exit Zen (Z)** to restore.
- **Optional Focus Timer & Quick Links:** Minimal Pomodoro-style timer and Quick Links popovers available when toggled in Settings, plus JSON backup export/import.

## Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `/` | Focus the search bar |
| `N` | Open the Tasks drawer |
| `Z` | Toggle Zen photo-only mode |
| `Esc` | Close active popover, Tasks drawer, or exit Zen mode |
| `!` + `Space` / `Tab` | Lock a search bang (e.g., `!gem `, `!gpt `) |
| `@` / `@tabs` / `@bm` | Search and jump to open Chrome tabs or bookmarks |
| `ArrowUp` / `ArrowDown` | Navigate bang or `@` search suggestions |
| `Backspace` (at start) | Clear the currently locked search bang chip |

## Built-In Search Bangs

| Prefix | Aliases | Destination |
| --- | --- | --- |
| `!gem` | `!gemini` | Gemini (`gemini.google.com`, with auto-fill prompt handoff) |
| `!gpt` | `!chatgpt`, `!oai` | ChatGPT (`chatgpt.com/?q=...`) |
| `!cl` | `!claude` | Claude (`claude.ai/new?q=...`) |
| `!p` | `!px`, `!perplexity` | Perplexity (`perplexity.ai/search?q=...`) |
| `!g` | `!google` | Google Search |
| `!yt` | `!youtube` | YouTube Search |
| `!gh` | `!github` | GitHub Search |

You can add or remove custom URL templates (`https://example.com/search?q=%s`) inside **Settings -> Search Bangs**.

## Installation

### Chrome / Chromium / Edge

1. Clone this repository:

   ```bash
   git clone https://github.com/sumitraj-saroj/northstar.git
   ```

2. Open Chrome and navigate to `chrome://extensions`.
3. Enable **Developer mode** in the top-right corner.
4. Click **Load unpacked** and select the cloned `northstar` folder.
5. Open a new tab (`Ctrl+T` / `Cmd+T`).

### Firefox (115+)

1. Open Firefox and navigate to `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on...** and select [manifest.json](manifest.json) inside the cloned `northstar` folder.
3. Open a new tab (`Ctrl+T` / `Cmd+T`). If prompted by Firefox MV3 for optional site permissions (such as `api.unsplash.com` or `gemini.google.com`), grant access in `about:addons` -> **Northstar** -> **Permissions** (or when prompted via **Refresh wallpaper**).

*(Note: Standard release Firefox clears temporary add-ons on browser restart; for persistent unsigned local testing, use Firefox Developer Edition or Nightly with `xpinstall.signatures.required` set to `false`.)*

## Optional Unsplash Setup

Northstar ships with bundled offline wallpapers and works out of the box with no API key. If you want daily Unsplash photography:

1. Create an application in the [Unsplash Developer Portal](https://unsplash.com/developers) to get an **Access Key**.
2. Open **Settings** (top-right on the Northstar page), paste your Access Key, and optionally set separate **Light collection ID** and **Dark collection ID** values.
3. Click **Refresh wallpaper** to fetch immediately. Your key stays in local extension storage on your browser.

## Permissions & Privacy

All preferences, tasks, focus entries, custom quotes, bangs, and wallpaper caches remain local to your browser via `chrome.storage.local` (with `localStorage` fallback when previewed outside Chrome).

- `storage`: Persist tasks, focus commitments, custom quotes, bangs, settings, and cached daily wallpapers.
- `tabs`: Query and switch directly to matching open tabs when using `@` / `@tabs` search.
- `bookmarks`: Read bookmarks for `@` / `@bm` quick-jump filtering.
- `https://api.unsplash.com/*`: Fetch random landscape wallpapers only when an Unsplash Access Key is configured in Settings.
- `https://gemini.google.com/*`: Runs [geminiContent.js](src/geminiContent.js) only on Gemini pages to pass prompts launched via `!gem`.

## Project Structure

```text
northstar/
├── manifest.json            # Chrome Extension Manifest V3 definition
├── newtab.html              # New tab markup & dialogs
├── styles/main.css          # Theme variables, glass UI, typography, layout
├── src/
│   ├── app.js               # Main UI state, clock, focus, search, drawer, Zen mode
│   ├── bangs.js             # Built-in & custom search bang parser
│   ├── geminiContent.js     # Scoped content script for !gem prompt submission
│   ├── quotes.js            # Quote bank & deterministic/random selection
│   ├── storage.js           # chrome.storage.local wrapper & JSON backup helpers
│   ├── tabBookmarkSearch.js # @ tab & bookmark search and ranking
│   ├── taskEngine.js        # Task sorting, carryover, and daily recurring rollover
│   ├── timer.js             # Pomodoro timer state controller
│   └── wallpapers.js        # Unsplash client, download ping, and mode fallbacks
├── tests/                   # Node built-in test runner unit tests
├── fonts/                   # Self-hosted Playfair Display & Inter woff2 files
├── icons/                   # Polaris compass icons (16, 32, 48, 128, SVG)
├── wallpapers/              # Bundled fallback scenic wallpapers
├── docs/preview.png         # Dashboard screenshot
└── .github/workflows/ci.yml # CI workflow for syntax & unit test checks
```

## Development & Testing

Requires Node.js 20+ (no external npm dependencies needed):

```bash
npm run check
npm test
```

## Contributing

Contributions are welcome! See [CONTRIBUTING.md](CONTRIBUTING.md) for local testing instructions.

## License

Released under the [MIT License](LICENSE).
