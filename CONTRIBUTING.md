# Contributing to Northstar

Thanks for considering a contribution to Northstar.

## Local Setup

1. Clone the repository:

   ```bash
   git clone https://github.com/sumitraj-saroj/northstar.git
   cd northstar
   ```

2. Run the unit test suite (requires Node.js 20+):

   ```bash
   npm test
   ```

3. Load the extension in Chrome or Firefox:
   - **Chrome / Chromium:** Open `chrome://extensions`, enable **Developer mode**, click **Load unpacked**, and select the cloned `northstar` directory.
   - **Firefox:** Open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on...**, and select `manifest.json`.
   - Open a new tab (`Ctrl+T` / `Cmd+T`) to test live changes, and reload the extension after editing `manifest.json` or `src/geminiContent.js`.

## Guidelines

- Keep external network dependencies zero at runtime (except opt-in Unsplash wallpapers when a user supplies their own key).
- Verify both Light and Dark themes (`prefers-color-scheme`).
- Add or update unit tests in `tests/` for pure logic changes (`taskEngine`, `bangs`, `tabBookmarkSearch`, `quotes`, `wallpapers`).
- Run `npm test` and syntax checks (`node --check src/app.js src/geminiContent.js`) before opening a pull request.
