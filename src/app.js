import {
  toDateKey,
  getGreeting,
  createTask,
  getTasksForDate,
  getCarryoverTasks,
  carryOverTasksToToday,
  rolloverRecurringTasks,
  toggleTaskRecurring,
  toggleTaskStar,
  clearCompletedTasks,
  resolveSearchDestination,
} from './taskEngine.js';
import {
  getAllQuotes,
  selectQuote,
  createCustomQuote,
} from './quotes.js';
import {
  BUILTIN_WALLPAPERS,
  getFallbackWallpaperForMode,
  getCollectionIdForMode,
  shouldFetchUnsplashForMode,
  fetchUnsplashWallpaper,
  trackUnsplashDownload,
  resolveWallpaperForMode,
  preloadImageUrl,
  compressImageFile,
} from './wallpapers.js';
import { FocusTimer } from './timer.js';
import {
  loadState,
  saveState,
  serializeBackup,
  parseBackup,
} from './storage.js';
import {
  getAllBangs,
  matchBangPrefix,
  parseBangSubmission,
  filterBangSuggestions,
  buildBangDestination,
  createCustomBang,
} from './bangs.js';
import {
  parseAtSearchQuery,
  filterTabsAndBookmarks,
  loadTabsAndBookmarks,
} from './tabBookmarkSearch.js';

const colorSchemeQuery = globalThis.matchMedia?.('(prefers-color-scheme: dark)');

let state = null;
let todayKey = toDateKey();
let activeTheme = colorSchemeQuery?.matches ? 'dark' : 'light';
let currentQuote = null;
let editingTaskId = null;
let focusTimer = null;
let drawerOpen = false;
let zenMode = false;
let lastSlashShortcutAt = 0;
let activeLayer = 'a';
let currentRenderedWallpaperUrl = '';
let wallpaperRequestToken = 0;
let activeBang = null;
let bangPopoverOpen = false;
let searchPopoverKind = null;
let bangSuggestions = [];
let atSuggestions = [];
let atCache = null;
let atSearchToken = 0;
let highlightedBangIndex = 0;

// Apply initial theme attribute immediately to avoid flash
document.documentElement.dataset.theme = activeTheme;

const el = {
  wallpaperLayerA: document.getElementById('wallpaper-layer-a'),
  wallpaperLayerB: document.getElementById('wallpaper-layer-b'),
  liveClock: document.getElementById('live-clock'),
  liveAmpm: document.getElementById('live-ampm'),
  liveDate: document.getElementById('live-date'),
  greetingText: document.getElementById('greeting-text'),

  mainFocusForm: document.getElementById('main-focus-form'),
  mainFocusCheckLabel: document.getElementById('main-focus-check-label'),
  mainFocusDone: document.getElementById('main-focus-done'),
  mainFocusInput: document.getElementById('main-focus-input'),
  clearMainFocus: document.getElementById('clear-main-focus'),

  searchForm: document.getElementById('search-form'),
  searchInput: document.getElementById('search-input'),
  bangMenuBtn: document.getElementById('bang-menu-btn'),
  activeBangChip: document.getElementById('active-bang-chip'),
  activeBangName: document.getElementById('active-bang-name'),
  clearBangBtn: document.getElementById('clear-bang-btn'),
  searchHint: document.getElementById('search-hint'),
  bangPopover: document.getElementById('bang-popover'),

  photoCredit: document.getElementById('photo-credit'),
  creditAuthorLink: document.getElementById('credit-author-link'),
  creditUnsplashLink: document.getElementById('credit-unsplash-link'),

  tasksToggleBtn: document.getElementById('tasks-toggle-btn'),
  tasksTriggerCount: document.getElementById('tasks-trigger-count'),
  tasksDrawer: document.getElementById('tasks-drawer'),
  tasksCloseBtn: document.getElementById('tasks-close-btn'),
  clearDoneBtn: document.getElementById('clear-done-btn'),
  carryoverBanner: document.getElementById('carryover-banner'),
  carryoverText: document.getElementById('carryover-text'),
  carryoverBtn: document.getElementById('carryover-btn'),
  addTaskForm: document.getElementById('add-task-form'),
  taskTitleInput: document.getElementById('task-title-input'),
  taskList: document.getElementById('task-list'),
  taskEmptyState: document.getElementById('task-empty-state'),

  quoteText: document.getElementById('quote-text'),
  quoteAuthor: document.getElementById('quote-author'),
  quotePinBtn: document.getElementById('quote-pin-btn'),
  quoteNextBtn: document.getElementById('quote-next-btn'),

  linksWidgetWrap: document.getElementById('links-widget-wrap'),
  toggleLinksPopover: document.getElementById('toggle-links-popover'),
  linksPopover: document.getElementById('links-popover'),
  launchpadGrid: document.getElementById('launchpad-grid'),
  addLinkBtn: document.getElementById('add-link-btn'),

  timerWidgetWrap: document.getElementById('timer-widget-wrap'),
  toggleTimerPopover: document.getElementById('toggle-timer-popover'),
  timerPopover: document.getElementById('timer-popover'),
  miniTimerChip: document.getElementById('mini-timer-chip'),
  focusSessionsBadge: document.getElementById('focus-sessions-badge'),
  modeFocusBtn: document.getElementById('mode-focus-btn'),
  modeBreakBtn: document.getElementById('mode-break-btn'),
  timerDisplay: document.getElementById('timer-display'),
  timerStateLabel: document.getElementById('timer-state-label'),
  timerToggleBtn: document.getElementById('timer-toggle-btn'),
  timerResetBtn: document.getElementById('timer-reset-btn'),

  zenToggleBtn: document.getElementById('zen-toggle-btn'),
  zenExitBtn: document.getElementById('zen-exit-btn'),
  openQuotesBtn: document.getElementById('open-quotes-btn'),
  openSettingsBtn: document.getElementById('open-settings-btn'),

  settingsModal: document.getElementById('settings-modal'),
  settingUserName: document.getElementById('setting-user-name'),
  setting24h: document.getElementById('setting-24h'),
  settingShowLinks: document.getElementById('setting-show-links'),
  settingShowTimer: document.getElementById('setting-show-timer'),
  timerDurationFields: document.getElementById('timer-duration-fields'),
  settingUnsplashKey: document.getElementById('setting-unsplash-key'),
  settingLightCollection: document.getElementById('setting-light-collection'),
  settingDarkCollection: document.getElementById('setting-dark-collection'),
  refreshWallpaperBtn: document.getElementById('refresh-wallpaper-btn'),
  clearCustomWallpaperBtn: document.getElementById('clear-custom-wallpaper-btn'),
  wallpaperStatus: document.getElementById('wallpaper-status'),
  fallbackSwatchesLabel: document.getElementById('fallback-swatches-label'),
  wallpaperSwatches: document.getElementById('wallpaper-swatches'),
  settingWallpaperFile: document.getElementById('setting-wallpaper-file'),
  settingWallpaperUrl: document.getElementById('setting-wallpaper-url'),
  applyWallpaperUrlBtn: document.getElementById('apply-wallpaper-url-btn'),
  settingDimRange: document.getElementById('setting-dim-range'),
  dimValueOut: document.getElementById('dim-value-out'),
  settingBlurRange: document.getElementById('setting-blur-range'),
  blurValueOut: document.getElementById('blur-value-out'),
  settingFocusMins: document.getElementById('setting-focus-mins'),
  settingBreakMins: document.getElementById('setting-break-mins'),
  bangsSettingsList: document.getElementById('bangs-settings-list'),
  addBangForm: document.getElementById('add-bang-form'),
  newBangPrefix: document.getElementById('new-bang-prefix'),
  newBangName: document.getElementById('new-bang-name'),
  newBangUrl: document.getElementById('new-bang-url'),
  bangStatus: document.getElementById('bang-status'),
  exportBackupBtn: document.getElementById('export-backup-btn'),
  importBackupFile: document.getElementById('import-backup-file'),
  backupStatus: document.getElementById('backup-status'),

  quotesModal: document.getElementById('quotes-modal'),
  settingQuoteMode: document.getElementById('setting-quote-mode'),
  addQuoteForm: document.getElementById('add-quote-form'),
  newQuoteText: document.getElementById('new-quote-text'),
  newQuoteAuthor: document.getElementById('new-quote-author'),
  quotesManagerList: document.getElementById('quotes-manager-list'),

  linkModal: document.getElementById('link-modal'),
  linkModalTitle: document.getElementById('link-modal-title'),
  linkForm: document.getElementById('link-form'),
  linkEditId: document.getElementById('link-edit-id'),
  linkLabelInput: document.getElementById('link-label-input'),
  linkUrlInput: document.getElementById('link-url-input'),
  deleteLinkBtn: document.getElementById('delete-link-btn'),
};

async function persist() {
  await saveState(state);
}

/* -------------------- Drawer State -------------------- */

function setDrawerOpen(nextOpen, focusInput = false) {
  drawerOpen = Boolean(nextOpen);
  el.tasksDrawer.classList.toggle('is-open', drawerOpen);
  el.tasksDrawer.setAttribute('aria-hidden', String(!drawerOpen));
  el.tasksToggleBtn.setAttribute('aria-expanded', String(drawerOpen));
  el.tasksToggleBtn.classList.toggle('is-hidden-behind', drawerOpen);
  if (drawerOpen && focusInput) {
    setTimeout(() => el.taskTitleInput.focus(), 60);
  }
}

/* -------------------- Clock & Greeting -------------------- */

function updateClockAndGreeting() {
  const now = new Date();
  const currentDayKey = toDateKey(now);
  if (currentDayKey !== todayKey) {
    todayKey = currentDayKey;
    const rolled = rolloverRecurringTasks(state.tasks, todayKey);
    if (rolled.changed) {
      state.tasks = rolled.tasks;
      persist().catch(() => {});
    }
    renderTasks();
    renderMainFocus();
    renderSessionsBadge();
    applyWallpaperAndEnsureDaily();
  }

  const use24h = Boolean(state.settings.use24Hour);
  const hours = now.getHours();
  const mins = String(now.getMinutes()).padStart(2, '0');

  if (use24h) {
    el.liveClock.textContent = `${String(hours).padStart(2, '0')}:${mins}`;
    el.liveAmpm.hidden = true;
  } else {
    const h12 = hours % 12 === 0 ? 12 : hours % 12;
    el.liveClock.textContent = `${h12}:${mins}`;
    el.liveAmpm.textContent = hours >= 12 ? 'PM' : 'AM';
    el.liveAmpm.hidden = false;
  }

  el.liveDate.textContent = now.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });
  el.greetingText.textContent = getGreeting(hours, state.settings.userName);
}

/* -------------------- Dual-Layer Wallpaper Crossfade & Unsplash -------------------- */

function formatCssUrl(uri) {
  return `url("${String(uri).replace(/["\\]/g, '\\$&')}")`;
}

function applyVisualTokens() {
  const { backdropDim, glassBlur } = state.settings;
  document.documentElement.style.setProperty('--scrim-opacity', (backdropDim / 100).toFixed(2));
  document.documentElement.style.setProperty('--glass-blur', `${glassBlur}px`);
}

function renderPhotoCredit(attribution) {
  if (!attribution || !attribution.photographerName) {
    el.photoCredit.hidden = true;
    return;
  }
  el.creditAuthorLink.textContent = attribution.photographerName;
  el.creditAuthorLink.href = attribution.photographerUrl;
  el.creditUnsplashLink.href = attribution.unsplashUrl;
  el.photoCredit.hidden = false;
}

async function crossfadeToWallpaper(url, attribution = null) {
  if (!url) return;

  if (!currentRenderedWallpaperUrl) {
    el.wallpaperLayerA.style.backgroundImage = formatCssUrl(url);
    el.wallpaperLayerA.classList.add('is-active');
    el.wallpaperLayerB.classList.remove('is-active');
    activeLayer = 'a';
    currentRenderedWallpaperUrl = url;
    renderPhotoCredit(attribution);
    return;
  }

  if (url === currentRenderedWallpaperUrl) {
    renderPhotoCredit(attribution);
    return;
  }

  await preloadImageUrl(url);
  const nextLayer = activeLayer === 'a' ? el.wallpaperLayerB : el.wallpaperLayerA;
  const prevLayer = activeLayer === 'a' ? el.wallpaperLayerA : el.wallpaperLayerB;

  nextLayer.style.backgroundImage = formatCssUrl(url);
  nextLayer.classList.add('is-active');
  prevLayer.classList.remove('is-active');
  activeLayer = activeLayer === 'a' ? 'b' : 'a';
  currentRenderedWallpaperUrl = url;
  renderPhotoCredit(attribution);
}

async function applyWallpaperAndEnsureDaily({ forceRefresh = false } = {}) {
  applyVisualTokens();
  const modeAtStart = activeTheme;
  const token = ++wallpaperRequestToken;

  const resolved = resolveWallpaperForMode(
    state.settings,
    state.wallpaperCacheByMode,
    modeAtStart
  );

  try {
    await crossfadeToWallpaper(resolved.url, resolved.attribution);
  } catch {
    const fallback = getFallbackWallpaperForMode(modeAtStart, state.settings);
    await crossfadeToWallpaper(fallback.uri, null).catch(() => {});
  }

  const hasCustom = Boolean(state.settings.customWallpaperDataUrl || state.settings.customWallpaperUrl);
  const accessKey = String(state.settings.unsplashAccessKey || '').trim();

  if (forceRefresh && !accessKey) {
    el.wallpaperStatus.textContent = 'Add an Unsplash Access Key above to fetch online photos.';
    return;
  }

  if (hasCustom) {
    if (forceRefresh) {
      el.wallpaperStatus.textContent = 'Clear custom image or click Use fallback theme to use Unsplash.';
    }
    return;
  }

  const shouldFetch =
    forceRefresh ||
    shouldFetchUnsplashForMode({
      settings: state.settings,
      cacheByMode: state.wallpaperCacheByMode,
      mode: modeAtStart,
      todayKey,
    });

  if (!shouldFetch) return;

  if (forceRefresh) {
    el.refreshWallpaperBtn.disabled = true;
    el.wallpaperStatus.textContent = `Refreshing ${modeAtStart} wallpaper...`;
  }

  try {
    const collectionId = getCollectionIdForMode(state.settings, modeAtStart);
    const freshEntry = await fetchUnsplashWallpaper({
      accessKey,
      collectionId,
      dateKey: todayKey,
    });

    await preloadImageUrl(freshEntry.url);

    // Save cache for the fetched mode even if OS theme changed mid-flight
    state.wallpaperCacheByMode[modeAtStart] = {
      ...freshEntry,
      downloadTracked: true,
    };
    await persist();

    // Call download_location once when a new wallpaper is set
    trackUnsplashDownload({
      downloadLocation: freshEntry.downloadLocation,
      accessKey,
    });

    if (token === wallpaperRequestToken && activeTheme === modeAtStart) {
      await crossfadeToWallpaper(freshEntry.url, {
        photographerName: freshEntry.photographerName,
        photographerUrl: freshEntry.photographerUrl,
        unsplashUrl: freshEntry.unsplashUrl,
      });
    }

    if (forceRefresh) {
      el.wallpaperStatus.textContent = `Updated ${modeAtStart} wallpaper.`;
    }
  } catch (err) {
    const fallback = getFallbackWallpaperForMode(modeAtStart, state.settings);
    if (token === wallpaperRequestToken && activeTheme === modeAtStart) {
      await crossfadeToWallpaper(fallback.uri, null).catch(() => {});
    }
    if (forceRefresh) {
      el.wallpaperStatus.textContent = `${err.message || 'Could not reach Unsplash.'} Using local fallback.`;
    }
  } finally {
    if (forceRefresh) {
      el.refreshWallpaperBtn.disabled = false;
    }
  }
}

/* -------------------- Main Focus -------------------- */

function getFocusEntry(dateKey) {
  const raw = state.focusByDate[dateKey];
  if (!raw) return { text: '', done: false };
  if (typeof raw === 'string') return { text: raw, done: false };
  return { text: String(raw.text || ''), done: Boolean(raw.done) };
}

let focusMeasureCanvas = null;

function syncMainFocusInputWidth() {
  if (!el.mainFocusForm.classList.contains('is-set')) {
    el.mainFocusInput.style.width = '';
    return;
  }
  if (globalThis.CSS?.supports?.('field-sizing', 'content')) {
    el.mainFocusInput.style.width = '';
    return;
  }

  const text = el.mainFocusInput.value || '';
  if (!text) {
    el.mainFocusInput.style.width = '';
    return;
  }

  if (!focusMeasureCanvas) {
    focusMeasureCanvas = document.createElement('canvas');
  }
  const ctx = focusMeasureCanvas.getContext('2d');
  if (!ctx) return;

  const computed = getComputedStyle(el.mainFocusInput);
  ctx.font =
    computed.font ||
    `${computed.fontStyle} ${computed.fontWeight} ${computed.fontSize} ${computed.fontFamily}`;

  const measured = Math.ceil(ctx.measureText(text).width) + 12;
  const maxWidth = Math.min(480, Math.round(window.innerWidth * 0.76));
  const clamped = Math.max(120, Math.min(measured, maxWidth));
  el.mainFocusInput.style.width = `${clamped}px`;
}

async function ensureHostOriginPermission(originPattern) {
  if (typeof chrome === 'undefined' || !chrome.permissions?.contains) return true;
  try {
    const has = await chrome.permissions.contains({ origins: [originPattern] });
    if (has) return true;
    return await chrome.permissions.request({ origins: [originPattern] });
  } catch {
    return true;
  }
}

function renderMainFocus() {
  const entry = getFocusEntry(todayKey);
  const hasText = Boolean(entry.text);
  el.mainFocusInput.value = entry.text;
  el.mainFocusDone.checked = entry.done;
  el.mainFocusForm.classList.toggle('is-set', hasText);
  el.mainFocusInput.classList.toggle('completed', entry.done && hasText);
  el.mainFocusCheckLabel.hidden = !hasText;
  el.clearMainFocus.hidden = !hasText;
  syncMainFocusInputWidth();
}

/* -------------------- Tasks Drawer -------------------- */

function renderTasks() {
  const todayTasks = getTasksForDate(state.tasks, todayKey, 'all');
  const pendingCount = todayTasks.filter((t) => !t.done).length;
  const doneCount = todayTasks.length - pendingCount;

  el.tasksTriggerCount.textContent = String(pendingCount);
  el.clearDoneBtn.hidden = doneCount === 0;

  const carryover = getCarryoverTasks(state.tasks, todayKey);
  if (carryover.length > 0) {
    el.carryoverBanner.hidden = false;
    el.carryoverText.textContent =
      carryover.length === 1
        ? '1 task left from earlier'
        : `${carryover.length} tasks left from earlier`;
  } else {
    el.carryoverBanner.hidden = true;
  }

  el.taskList.replaceChildren();
  el.taskEmptyState.hidden = todayTasks.length > 0;

  for (const task of todayTasks) {
    const li = document.createElement('li');
    li.className = `task-item${task.done ? ' is-done' : ''}`;
    li.dataset.taskId = task.id;

    const checkLabel = document.createElement('label');
    checkLabel.className = 'round-check-wrap';
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = task.done;
    cb.dataset.action = 'toggle-task';
    const customBox = document.createElement('span');
    customBox.className = 'round-check';
    checkLabel.append(cb, customBox);

    li.appendChild(checkLabel);

    if (editingTaskId === task.id) {
      const editInput = document.createElement('input');
      editInput.type = 'text';
      editInput.className = 'task-inline-edit';
      editInput.value = task.title;
      editInput.maxLength = 140;
      editInput.dataset.action = 'inline-edit';
      li.appendChild(editInput);
      queueMicrotask(() => editInput.focus());
    } else {
      const titleSpan = document.createElement('span');
      titleSpan.className = 'task-title';
      titleSpan.textContent = task.title;
      titleSpan.title = 'Double-click to edit';
      titleSpan.dataset.action = 'start-edit';
      li.appendChild(titleSpan);
    }

    const controls = document.createElement('div');
    controls.className = 'task-item-controls';

    const dailyBtn = document.createElement('button');
    dailyBtn.type = 'button';
    const isRecurring = Boolean(task.recurring);
    dailyBtn.className = `task-daily-btn${isRecurring ? ' is-recurring' : ''}`;
    dailyBtn.textContent = 'Daily';
    dailyBtn.title = isRecurring
      ? 'Daily routine active (resets each morning)'
      : 'Repeat this task every morning';
    dailyBtn.setAttribute('aria-pressed', String(isRecurring));
    dailyBtn.setAttribute('aria-label', dailyBtn.title);
    dailyBtn.dataset.action = 'toggle-recurring';

    const priorityBtn = document.createElement('button');
    priorityBtn.type = 'button';
    const isPriority = task.priority === 'high';
    priorityBtn.className = `priority-dot-btn${isPriority ? ' is-priority' : ''}`;
    priorityBtn.title = isPriority ? 'Clear priority' : 'Mark priority';
    priorityBtn.setAttribute('aria-label', priorityBtn.title);
    priorityBtn.dataset.action = 'star-task';
    const dot = document.createElement('span');
    dot.className = 'priority-dot';
    priorityBtn.appendChild(dot);

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'task-delete-btn';
    delBtn.title = 'Delete task';
    delBtn.setAttribute('aria-label', 'Delete task');
    delBtn.textContent = '×';
    delBtn.dataset.action = 'delete-task';

    controls.append(dailyBtn, priorityBtn, delBtn);
    li.appendChild(controls);
    el.taskList.appendChild(li);
  }
}

/* -------------------- Optional Corner Tools -------------------- */

function renderOptionalCornerTools() {
  el.linksWidgetWrap.hidden = !state.settings.showLinksWidget;
  el.timerWidgetWrap.hidden = !state.settings.showTimerWidget;
  if (!state.settings.showLinksWidget) el.linksPopover.hidden = true;
  if (!state.settings.showTimerWidget) el.timerPopover.hidden = true;
}

function pickAvatarHue(label) {
  let hash = 0;
  for (let i = 0; i < label.length; i += 1) {
    hash = (hash * 31 + label.charCodeAt(i)) % 360;
  }
  return `hsl(${hash}, 38%, 34%)`;
}

function normalizeUrl(rawUrl) {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function renderLaunchpad() {
  el.launchpadGrid.replaceChildren();
  for (const link of state.quickLinks) {
    const wrap = document.createElement('div');
    wrap.className = 'launch-tile-wrap';

    const tile = document.createElement('a');
    tile.className = 'launch-tile';
    tile.href = link.url;
    tile.rel = 'noopener noreferrer';

    const avatar = document.createElement('div');
    avatar.className = 'launch-avatar';
    avatar.style.backgroundColor = pickAvatarHue(link.label);
    avatar.textContent = (link.label || '?').slice(0, 1).toUpperCase();

    try {
      const host = new URL(link.url).hostname;
      if (host && navigator.onLine) {
        const fav = document.createElement('img');
        fav.alt = '';
        fav.src = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=64`;
        fav.addEventListener('error', () => fav.remove());
        avatar.appendChild(fav);
      }
    } catch {
      // Keep monogram fallback
    }

    const label = document.createElement('span');
    label.className = 'launch-label';
    label.textContent = link.label;

    tile.append(avatar, label);

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'launch-edit-btn';
    editBtn.title = `Edit ${link.label}`;
    editBtn.setAttribute('aria-label', `Edit ${link.label}`);
    editBtn.textContent = 'Edit';
    editBtn.dataset.editLinkId = link.id;

    wrap.append(tile, editBtn);
    el.launchpadGrid.appendChild(wrap);
  }
}

/* -------------------- Quotes -------------------- */

function renderQuote(excludeId = null) {
  currentQuote = selectQuote({
    customQuotes: state.customQuotes,
    pinnedQuoteId: state.settings.pinnedQuoteId,
    mode: state.settings.quoteMode,
    dateKey: todayKey,
    excludeId,
  });

  el.quoteText.textContent = `“${currentQuote.text}”`;
  el.quoteAuthor.textContent = currentQuote.author;
  const isPinned = state.settings.pinnedQuoteId === currentQuote.id;
  el.quotePinBtn.classList.toggle('active', isPinned);
  el.quotePinBtn.textContent = isPinned ? 'Pinned' : 'Pin';
}

function renderQuotesManager() {
  el.settingQuoteMode.value = state.settings.quoteMode;
  el.quotesManagerList.replaceChildren();
  const all = getAllQuotes(state.customQuotes);

  for (const q of all) {
    const li = document.createElement('li');
    li.className = 'quote-manager-item';

    const copy = document.createElement('div');
    copy.className = 'quote-manager-copy';
    const quoteLine = document.createElement('span');
    quoteLine.textContent = q.text;
    const authorLine = document.createElement('small');
    authorLine.textContent = q.builtin ? q.author : `${q.author}, Custom`;
    copy.append(quoteLine, authorLine);

    const btns = document.createElement('div');
    btns.className = 'quote-manager-btns';

    const isPinned = state.settings.pinnedQuoteId === q.id;
    const pinBtn = document.createElement('button');
    pinBtn.type = 'button';
    pinBtn.className = `btn-secondary${isPinned ? ' active' : ''}`;
    pinBtn.textContent = isPinned ? 'Pinned' : 'Pin';
    pinBtn.dataset.quoteAction = 'pin';
    pinBtn.dataset.quoteId = q.id;
    btns.appendChild(pinBtn);

    if (!q.builtin) {
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn-secondary';
      delBtn.textContent = 'Delete';
      delBtn.dataset.quoteAction = 'delete';
      delBtn.dataset.quoteId = q.id;
      btns.appendChild(delBtn);
    }

    li.append(copy, btns);
    el.quotesManagerList.appendChild(li);
  }
}

/* -------------------- Focus Timer -------------------- */

function renderTimerSnapshot(snap) {
  el.timerDisplay.textContent = snap.formatted;
  el.miniTimerChip.textContent = snap.formatted;
  el.timerToggleBtn.textContent = snap.running ? 'Pause' : 'Start';
  el.timerStateLabel.textContent = snap.running
    ? snap.mode === 'focus'
      ? 'Focusing'
      : 'Break'
    : snap.remainingSeconds < snap.totalSeconds
      ? 'Paused'
      : 'Ready';

  el.modeFocusBtn.classList.toggle('active', snap.mode === 'focus');
  el.modeBreakBtn.classList.toggle('active', snap.mode === 'break');
}

function renderSessionsBadge() {
  const count = state.focusSessionsByDate[todayKey] || 0;
  el.focusSessionsBadge.textContent = `${count} today`;
}

/* -------------------- Settings Modal -------------------- */

function renderSettingsModal() {
  el.settingUserName.value = state.settings.userName || '';
  el.setting24h.checked = Boolean(state.settings.use24Hour);
  el.settingShowLinks.checked = Boolean(state.settings.showLinksWidget);
  el.settingShowTimer.checked = Boolean(state.settings.showTimerWidget);
  el.timerDurationFields.hidden = !state.settings.showTimerWidget;

  el.settingUnsplashKey.value = state.settings.unsplashAccessKey || '';
  el.settingLightCollection.value = state.settings.unsplashLightCollectionId || '';
  el.settingDarkCollection.value = state.settings.unsplashDarkCollectionId || '';
  el.settingWallpaperUrl.value = state.settings.customWallpaperUrl || '';
  el.settingDimRange.value = String(state.settings.backdropDim);
  el.dimValueOut.textContent = `${state.settings.backdropDim}%`;
  el.settingBlurRange.value = String(state.settings.glassBlur);
  el.blurValueOut.textContent = `${state.settings.glassBlur}px`;
  el.settingFocusMins.value = String(state.settings.focusMinutes);
  el.settingBreakMins.value = String(state.settings.breakMinutes);
  el.backupStatus.textContent = '';
  el.bangStatus.textContent = '';
  renderBangsSettings();

  el.fallbackSwatchesLabel.textContent = `Local fallback for ${activeTheme} mode`;

  const currentFallback = getFallbackWallpaperForMode(activeTheme, state.settings).id;
  const usingCustom = Boolean(state.settings.customWallpaperDataUrl || state.settings.customWallpaperUrl);
  el.wallpaperSwatches.replaceChildren();
  for (const wp of BUILTIN_WALLPAPERS) {
    const item = document.createElement('button');
    item.type = 'button';
    item.className = `swatch-item${!usingCustom && currentFallback === wp.id ? ' active' : ''}`;
    item.dataset.wallpaperId = wp.id;

    const thumb = document.createElement('span');
    thumb.className = 'swatch-thumb';
    thumb.style.backgroundColor = wp.preview;
    thumb.style.backgroundImage = formatCssUrl(wp.uri);

    const caption = document.createElement('span');
    caption.className = 'swatch-caption';
    caption.textContent = wp.name;

    item.append(thumb, caption);
    el.wallpaperSwatches.appendChild(item);
  }
}

function setZenMode(enabled) {
  zenMode = Boolean(enabled);
  if (zenMode) {
    if (drawerOpen) setDrawerOpen(false);
    closeBangPopover();
    el.linksPopover.hidden = true;
    el.timerPopover.hidden = true;
  }
  document.body.classList.toggle('is-zen', zenMode);
  if (el.zenExitBtn) el.zenExitBtn.hidden = !zenMode;
  el.zenToggleBtn?.setAttribute('aria-pressed', String(zenMode));
}

function closeBangPopover() {
  bangPopoverOpen = false;
  searchPopoverKind = null;
  bangSuggestions = [];
  atSuggestions = [];
  atCache = null;
  atSearchToken += 1;
  highlightedBangIndex = 0;
  el.bangPopover.classList.remove('is-list');
  el.bangPopover.hidden = true;
  el.bangMenuBtn.setAttribute('aria-expanded', 'false');
}

function renderBangPopover(items) {
  searchPopoverKind = 'bang';
  atSuggestions = [];
  bangSuggestions = items;
  if (!items.length) {
    closeBangPopover();
    return;
  }

  if (highlightedBangIndex >= items.length) highlightedBangIndex = 0;
  el.bangPopover.classList.remove('is-list');
  el.bangPopover.replaceChildren();

  items.forEach((bang, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.role = 'option';
    btn.className = `bang-option${idx === highlightedBangIndex ? ' is-highlighted' : ''}`;
    btn.setAttribute('aria-selected', String(idx === highlightedBangIndex));
    btn.dataset.bangPrefix = bang.prefix;

    const left = document.createElement('span');
    left.className = 'bang-option-left';

    const tag = document.createElement('span');
    tag.className = 'bang-prefix-tag';
    tag.textContent = `!${bang.prefix}`;

    const name = document.createElement('span');
    name.className = 'bang-option-name';
    name.textContent = bang.name;

    left.append(tag, name);

    const hint = document.createElement('span');
    hint.className = 'bang-option-hint';
    hint.textContent = idx === highlightedBangIndex ? 'Tab' : 'Space';

    btn.append(left, hint);
    el.bangPopover.appendChild(btn);
  });

  bangPopoverOpen = true;
  el.bangPopover.hidden = false;
  el.bangMenuBtn.setAttribute('aria-expanded', 'true');
}

function renderAtPopover(items, parsed) {
  searchPopoverKind = 'at';
  bangSuggestions = [];
  atSuggestions = items;
  el.bangPopover.classList.add('is-list');
  el.bangPopover.replaceChildren();

  if (!items.length) {
    const empty = document.createElement('div');
    empty.className = 'bang-option-hint';
    empty.style.padding = '10px 12px';
    empty.textContent =
      parsed?.mode === 'tabs'
        ? 'No matching open tabs'
        : parsed?.mode === 'bookmarks'
          ? 'No matching bookmarks'
          : 'No matching tabs or bookmarks';
    el.bangPopover.appendChild(empty);
    bangPopoverOpen = true;
    el.bangPopover.hidden = false;
    el.bangMenuBtn.setAttribute('aria-expanded', 'true');
    return;
  }

  if (highlightedBangIndex >= items.length) highlightedBangIndex = 0;

  items.forEach((item, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.role = 'option';
    btn.className = `bang-option${idx === highlightedBangIndex ? ' is-highlighted' : ''}`;
    btn.setAttribute('aria-selected', String(idx === highlightedBangIndex));
    btn.dataset.atIndex = String(idx);

    const left = document.createElement('span');
    left.className = 'bang-option-left';

    const tag = document.createElement('span');
    tag.className = `bang-prefix-tag${item.kind === 'bookmark' ? ' is-muted' : ''}`;
    tag.textContent = item.kind === 'tab' ? 'Tab' : 'Bookmark';

    const name = document.createElement('span');
    name.className = 'bang-option-name';
    name.textContent = item.title;

    left.append(tag, name);

    const host = document.createElement('span');
    host.className = 'bang-option-hint';
    host.textContent = item.host;

    btn.append(left, host);
    el.bangPopover.appendChild(btn);
  });

  bangPopoverOpen = true;
  el.bangPopover.hidden = false;
  el.bangMenuBtn.setAttribute('aria-expanded', 'true');
}

async function openAtSearchItem(item) {
  if (!item) return;
  closeBangPopover();
  el.searchInput.value = '';
  if (item.kind === 'tab' && typeof chrome !== 'undefined' && chrome.tabs?.update) {
    try {
      if (item.windowId != null && chrome.windows?.update) {
        await chrome.windows.update(item.windowId, { focused: true });
      }
      await chrome.tabs.update(item.id, { active: true });
      return;
    } catch {
      // Tab may have closed; fall through to URL navigation
    }
  }
  if (item.url) {
    window.location.assign(item.url);
  }
}

function setActiveBang(bang, nextQuery = null) {
  activeBang = bang;
  if (bang) {
    el.activeBangName.textContent = bang.name;
    el.activeBangChip.hidden = false;
    el.searchInput.placeholder = `Ask or search ${bang.name}...`;
    el.searchHint.textContent = 'Backspace to clear';
    el.searchHint.classList.add('keep-visible');
  } else {
    el.activeBangChip.hidden = true;
    el.activeBangName.textContent = '';
    el.searchInput.placeholder = 'Search, ! for AI, @ for tabs';
    el.searchHint.textContent = 'Press / to search';
    el.searchHint.classList.remove('keep-visible');
  }

  if (nextQuery !== null) {
    el.searchInput.value = nextQuery;
  }
  closeBangPopover();
}

function renderBangsSettings() {
  el.bangsSettingsList.replaceChildren();
  const all = getAllBangs(state.customBangs);
  for (const bang of all) {
    const li = document.createElement('li');
    li.className = 'bang-settings-row';

    const meta = document.createElement('span');
    meta.className = 'bang-settings-meta';

    const tag = document.createElement('span');
    tag.className = 'bang-prefix-tag';
    tag.textContent = `!${bang.prefix}`;

    const name = document.createElement('span');
    name.textContent = bang.name;

    meta.append(tag, name);
    li.appendChild(meta);

    if (bang.builtin) {
      const badge = document.createElement('span');
      badge.className = 'muted-meta';
      badge.textContent = 'Built-in';
      li.appendChild(badge);
    } else {
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn-secondary';
      delBtn.textContent = 'Remove';
      delBtn.dataset.removeBangId = bang.id;
      li.appendChild(delBtn);
    }
    el.bangsSettingsList.appendChild(li);
  }
}

/* -------------------- Event Wiring -------------------- */

function bindEvents() {
  // Live prefers-color-scheme listener (no reload)
  colorSchemeQuery?.addEventListener('change', (e) => {
    activeTheme = e.matches ? 'dark' : 'light';
    document.documentElement.dataset.theme = activeTheme;
    applyWallpaperAndEnsureDaily();
    if (el.settingsModal.open) {
      renderSettingsModal();
    }
  });

  // Search bar & Bangs
  el.zenToggleBtn?.addEventListener('click', () => {
    setZenMode(!zenMode);
  });

  el.zenExitBtn?.addEventListener('click', () => {
    setZenMode(false);
  });

  el.bangMenuBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (bangPopoverOpen && searchPopoverKind === 'bang') {
      closeBangPopover();
    } else {
      highlightedBangIndex = 0;
      renderBangPopover(getAllBangs(state.customBangs));
      el.searchInput.focus();
    }
  });

  el.clearBangBtn.addEventListener('click', () => {
    setActiveBang(null);
    el.searchInput.focus();
  });

  el.bangPopover.addEventListener('click', (e) => {
    const atOption = e.target.closest('[data-at-index]');
    if (atOption) {
      const idx = Number(atOption.dataset.atIndex);
      const picked = atSuggestions[idx];
      if (picked) openAtSearchItem(picked);
      return;
    }

    const option = e.target.closest('[data-bang-prefix]');
    if (!option) return;
    const prefix = option.dataset.bangPrefix;
    const picked = getAllBangs(state.customBangs).find((b) => b.prefix === prefix);
    if (!picked) return;
    setActiveBang(picked, '');
    el.searchInput.focus();
  });

  el.searchInput.addEventListener('input', async () => {
    if (
      lastSlashShortcutAt &&
      performance.now() - lastSlashShortcutAt < 120 &&
      el.searchInput.value.startsWith('/')
    ) {
      el.searchInput.value = el.searchInput.value.slice(1);
      lastSlashShortcutAt = 0;
    }

    if (activeBang) return;

    const raw = el.searchInput.value;
    const atParsed = parseAtSearchQuery(raw);
    if (atParsed) {
      const token = (atSearchToken += 1);
      if (!atCache) {
        atCache = await loadTabsAndBookmarks(state.quickLinks);
      }
      if (token !== atSearchToken || activeBang) return;
      const latestParsed = parseAtSearchQuery(el.searchInput.value);
      if (!latestParsed) return;

      const results = filterTabsAndBookmarks({
        rawInput: el.searchInput.value,
        tabs: atCache.tabs,
        bookmarks: atCache.bookmarks,
        limit: 8,
      });
      highlightedBangIndex = 0;
      renderAtPopover(results, latestParsed);
      return;
    }

    const allBangs = getAllBangs(state.customBangs);
    const locked = matchBangPrefix(raw, allBangs);
    if (locked) {
      setActiveBang(locked.bang, locked.remainingQuery);
      return;
    }

    const suggestions = filterBangSuggestions(raw, allBangs);
    if (suggestions.length > 0) {
      highlightedBangIndex = 0;
      renderBangPopover(suggestions);
    } else {
      closeBangPopover();
    }
  });

  el.searchInput.addEventListener('keydown', (e) => {
    if (
      e.key === 'Backspace' &&
      activeBang &&
      el.searchInput.selectionStart === 0 &&
      el.searchInput.selectionEnd === 0
    ) {
      e.preventDefault();
      setActiveBang(null);
      return;
    }

    if (e.key === 'Escape' && bangPopoverOpen) {
      e.preventDefault();
      e.stopPropagation();
      closeBangPopover();
      return;
    }

    const activeList = searchPopoverKind === 'at' ? atSuggestions : bangSuggestions;
    if (!bangPopoverOpen || !activeList.length) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      highlightedBangIndex = (highlightedBangIndex + 1) % activeList.length;
      if (searchPopoverKind === 'at') {
        renderAtPopover(atSuggestions, parseAtSearchQuery(el.searchInput.value));
      } else {
        renderBangPopover(bangSuggestions);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      highlightedBangIndex = (highlightedBangIndex - 1 + activeList.length) % activeList.length;
      if (searchPopoverKind === 'at') {
        renderAtPopover(atSuggestions, parseAtSearchQuery(el.searchInput.value));
      } else {
        renderBangPopover(bangSuggestions);
      }
    } else if (e.key === 'Tab' && searchPopoverKind === 'bang') {
      e.preventDefault();
      const chosen = bangSuggestions[highlightedBangIndex];
      if (chosen) setActiveBang(chosen, '');
    }
  });

  el.searchForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!activeBang) {
      const atParsed = parseAtSearchQuery(el.searchInput.value);
      if (atParsed) {
        if (!atCache) {
          atCache = await loadTabsAndBookmarks(state.quickLinks);
        }
        const matches = atSuggestions.length
          ? atSuggestions
          : filterTabsAndBookmarks({
              rawInput: el.searchInput.value,
              tabs: atCache.tabs,
              bookmarks: atCache.bookmarks,
              limit: 8,
            });
        const chosen = matches[highlightedBangIndex] || matches[0];
        if (chosen) {
          await openAtSearchItem(chosen);
        } else {
          renderAtPopover([], atParsed);
        }
        return;
      }
    }

    const allBangs = getAllBangs(state.customBangs);
    let dest = '';

    if (activeBang) {
      dest = buildBangDestination({ bang: activeBang, query: el.searchInput.value });
    } else {
      const parsed = parseBangSubmission(el.searchInput.value, allBangs);
      if (parsed) {
        dest = buildBangDestination(parsed);
      } else {
        dest = resolveSearchDestination(el.searchInput.value);
      }
    }

    if (!dest) return;
    window.location.assign(dest);
  });

  // Main Focus
  const saveMainFocus = async () => {
    const text = el.mainFocusInput.value.trim();
    const done = el.mainFocusDone.checked;
    if (!text) {
      delete state.focusByDate[todayKey];
    } else {
      state.focusByDate[todayKey] = { text, done };
    }
    renderMainFocus();
    await persist();
  };

  el.mainFocusForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    await saveMainFocus();
    el.mainFocusInput.blur();
  });

  el.mainFocusInput.addEventListener('input', () => {
    if (el.mainFocusForm.classList.contains('is-set')) {
      syncMainFocusInputWidth();
    }
  });
  el.mainFocusInput.addEventListener('change', saveMainFocus);
  window.addEventListener('resize', syncMainFocusInputWidth);
  el.mainFocusDone.addEventListener('change', saveMainFocus);
  el.clearMainFocus.addEventListener('click', async () => {
    delete state.focusByDate[todayKey];
    renderMainFocus();
    await persist();
  });

  // Slide-out Tasks Drawer controls
  el.tasksToggleBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    setDrawerOpen(!drawerOpen, !drawerOpen);
  });

  el.tasksCloseBtn.addEventListener('click', () => {
    setDrawerOpen(false);
  });

  document.addEventListener('click', (e) => {
    const path = e.composedPath();
    if (
      drawerOpen &&
      !path.includes(el.tasksDrawer) &&
      !path.includes(el.tasksToggleBtn)
    ) {
      setDrawerOpen(false);
    }
    if (!path.includes(el.linksWidgetWrap) && !path.includes(el.linkModal)) {
      el.linksPopover.hidden = true;
    }
    if (!path.includes(el.timerWidgetWrap)) el.timerPopover.hidden = true;
    if (bangPopoverOpen && !path.includes(el.searchForm) && !path.includes(el.bangPopover)) {
      closeBangPopover();
    }
  });

  // Tasks CRUD inside Drawer
  el.carryoverBtn.addEventListener('click', async () => {
    state.tasks = carryOverTasksToToday(state.tasks, todayKey);
    await persist();
    renderTasks();
  });

  el.clearDoneBtn.addEventListener('click', async () => {
    state.tasks = clearCompletedTasks(state.tasks, todayKey);
    await persist();
    renderTasks();
  });

  el.addTaskForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const title = el.taskTitleInput.value.trim();
    if (!title) return;

    state.tasks.push(createTask({ title, date: todayKey }));
    el.taskTitleInput.value = '';
    await persist();
    renderTasks();
  });

  el.taskList.addEventListener('click', async (e) => {
    const actionTarget = e.target.closest('[data-action]');
    const li = e.target.closest('.task-item');
    if (!actionTarget || !li) return;
    const taskId = li.dataset.taskId;
    const action = actionTarget.dataset.action;

    if (action === 'toggle-task') {
      state.tasks = state.tasks.map((t) => (t.id === taskId ? { ...t, done: !t.done } : t));
      await persist();
      renderTasks();
    } else if (action === 'toggle-recurring') {
      state.tasks = toggleTaskRecurring(state.tasks, taskId);
      await persist();
      renderTasks();
    } else if (action === 'star-task') {
      state.tasks = toggleTaskStar(state.tasks, taskId);
      await persist();
      renderTasks();
    } else if (action === 'delete-task') {
      state.tasks = state.tasks.filter((t) => t.id !== taskId);
      await persist();
      renderTasks();
    }
  });

  el.taskList.addEventListener('dblclick', (e) => {
    const titleEl = e.target.closest('[data-action="start-edit"]');
    const li = e.target.closest('.task-item');
    if (!titleEl || !li) return;
    editingTaskId = li.dataset.taskId;
    renderTasks();
  });

  const commitInlineEdit = async (input) => {
    const li = input.closest('.task-item');
    if (!li) return;
    const taskId = li.dataset.taskId;
    if (editingTaskId !== taskId) return;
    const clean = input.value.trim();
    editingTaskId = null;
    if (clean) {
      state.tasks = state.tasks.map((t) => (t.id === taskId ? { ...t, title: clean } : t));
      await persist();
    }
    renderTasks();
  };

  el.taskList.addEventListener('keydown', (e) => {
    if (e.target.dataset.action !== 'inline-edit') return;
    if (e.key === 'Enter') {
      e.preventDefault();
      commitInlineEdit(e.target);
    } else if (e.key === 'Escape') {
      e.stopPropagation();
      editingTaskId = null;
      renderTasks();
    }
  });

  el.taskList.addEventListener('focusout', (e) => {
    if (e.target.dataset.action === 'inline-edit') {
      commitInlineEdit(e.target);
    }
  });

  // Optional Corner Popovers
  el.toggleLinksPopover.addEventListener('click', () => {
    el.timerPopover.hidden = true;
    el.linksPopover.hidden = !el.linksPopover.hidden;
  });

  el.toggleTimerPopover.addEventListener('click', () => {
    el.linksPopover.hidden = true;
    el.timerPopover.hidden = !el.timerPopover.hidden;
  });

  el.launchpadGrid.addEventListener('click', (e) => {
    const editBtn = e.target.closest('[data-edit-link-id]');
    if (!editBtn) return;
    e.preventDefault();
    e.stopPropagation();
    const link = state.quickLinks.find((l) => l.id === editBtn.dataset.editLinkId);
    if (!link) return;
    el.linkModalTitle.textContent = 'Edit Quick Link';
    el.linkEditId.value = link.id;
    el.linkLabelInput.value = link.label;
    el.linkUrlInput.value = link.url;
    el.deleteLinkBtn.hidden = false;
    el.linkModal.showModal();
  });

  el.addLinkBtn.addEventListener('click', () => {
    el.linkModalTitle.textContent = 'Add Quick Link';
    el.linkEditId.value = '';
    el.linkLabelInput.value = '';
    el.linkUrlInput.value = '';
    el.deleteLinkBtn.hidden = true;
    el.linkModal.showModal();
  });

  el.linkForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const label = el.linkLabelInput.value.trim();
    const url = normalizeUrl(el.linkUrlInput.value);
    if (!label || !url) return;

    const editId = el.linkEditId.value;
    if (editId) {
      state.quickLinks = state.quickLinks.map((l) => (l.id === editId ? { ...l, label, url } : l));
    } else {
      state.quickLinks.push({
        id: `link_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        label,
        url,
      });
    }
    await persist();
    renderLaunchpad();
    el.linkModal.close();
  });

  el.deleteLinkBtn.addEventListener('click', async () => {
    const editId = el.linkEditId.value;
    if (!editId) return;
    state.quickLinks = state.quickLinks.filter((l) => l.id !== editId);
    await persist();
    renderLaunchpad();
    el.linkModal.close();
  });

  el.modeFocusBtn.addEventListener('click', () => focusTimer.setMode('focus'));
  el.modeBreakBtn.addEventListener('click', () => focusTimer.setMode('break'));
  el.timerToggleBtn.addEventListener('click', () => focusTimer.toggle());
  el.timerResetBtn.addEventListener('click', () => focusTimer.reset());

  // Quotes
  el.quoteNextBtn.addEventListener('click', async () => {
    if (state.settings.pinnedQuoteId) {
      state.settings.pinnedQuoteId = null;
      await persist();
    }
    renderQuote(currentQuote?.id);
  });

  el.quotePinBtn.addEventListener('click', async () => {
    if (!currentQuote) return;
    state.settings.pinnedQuoteId =
      state.settings.pinnedQuoteId === currentQuote.id ? null : currentQuote.id;
    await persist();
    renderQuote();
  });

  el.openQuotesBtn.addEventListener('click', () => {
    renderQuotesManager();
    el.quotesModal.showModal();
  });

  el.settingQuoteMode.addEventListener('change', async () => {
    state.settings.quoteMode = el.settingQuoteMode.value;
    await persist();
    renderQuote();
  });

  el.addQuoteForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = el.newQuoteText.value.trim();
    if (!text) return;
    const author = el.newQuoteAuthor.value.trim();
    const added = createCustomQuote(text, author);
    state.customQuotes.unshift(added);
    el.newQuoteText.value = '';
    el.newQuoteAuthor.value = '';
    await persist();
    renderQuotesManager();
  });

  el.quotesManagerList.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-quote-action]');
    if (!btn) return;
    const { quoteAction, quoteId } = btn.dataset;
    if (quoteAction === 'pin') {
      state.settings.pinnedQuoteId =
        state.settings.pinnedQuoteId === quoteId ? null : quoteId;
    } else if (quoteAction === 'delete') {
      state.customQuotes = state.customQuotes.filter((q) => q.id !== quoteId);
      if (state.settings.pinnedQuoteId === quoteId) {
        state.settings.pinnedQuoteId = null;
      }
    }
    await persist();
    renderQuotesManager();
    renderQuote();
  });

  // Settings Modal
  el.openSettingsBtn.addEventListener('click', () => {
    el.wallpaperStatus.textContent = '';
    renderSettingsModal();
    el.settingsModal.showModal();
  });

  el.settingUserName.addEventListener('input', async () => {
    state.settings.userName = el.settingUserName.value;
    updateClockAndGreeting();
    await persist();
  });

  el.setting24h.addEventListener('change', async () => {
    state.settings.use24Hour = el.setting24h.checked;
    updateClockAndGreeting();
    await persist();
  });

  el.settingShowLinks.addEventListener('change', async () => {
    state.settings.showLinksWidget = el.settingShowLinks.checked;
    renderOptionalCornerTools();
    await persist();
  });

  el.settingShowTimer.addEventListener('change', async () => {
    state.settings.showTimerWidget = el.settingShowTimer.checked;
    el.timerDurationFields.hidden = !state.settings.showTimerWidget;
    renderOptionalCornerTools();
    await persist();
  });

  // Unsplash Settings
  el.settingUnsplashKey.addEventListener('change', async () => {
    state.settings.unsplashAccessKey = el.settingUnsplashKey.value.trim();
    await persist();
    if (state.settings.unsplashAccessKey) {
      const granted = await ensureHostOriginPermission('https://api.unsplash.com/*');
      if (!granted) {
        el.wallpaperStatus.textContent =
          'Allow access to api.unsplash.com in extension permissions to fetch Unsplash wallpapers.';
        return;
      }
    }
    applyWallpaperAndEnsureDaily();
  });

  el.settingLightCollection.addEventListener('change', async () => {
    state.settings.unsplashLightCollectionId = el.settingLightCollection.value.trim();
    await persist();
    if (activeTheme === 'light' && state.settings.unsplashAccessKey) {
      applyWallpaperAndEnsureDaily();
    }
  });

  el.settingDarkCollection.addEventListener('change', async () => {
    state.settings.unsplashDarkCollectionId = el.settingDarkCollection.value.trim();
    await persist();
    if (activeTheme === 'dark' && state.settings.unsplashAccessKey) {
      applyWallpaperAndEnsureDaily();
    }
  });

  el.refreshWallpaperBtn.addEventListener('click', async () => {
    state.settings.unsplashAccessKey = el.settingUnsplashKey.value.trim();
    state.settings.unsplashLightCollectionId = el.settingLightCollection.value.trim();
    state.settings.unsplashDarkCollectionId = el.settingDarkCollection.value.trim();
    state.settings.customWallpaperDataUrl = '';
    state.settings.customWallpaperUrl = '';
    await persist();
    if (state.settings.unsplashAccessKey) {
      const granted = await ensureHostOriginPermission('https://api.unsplash.com/*');
      if (!granted) {
        el.wallpaperStatus.textContent =
          'Allow access to api.unsplash.com in extension permissions to fetch Unsplash wallpapers.';
        return;
      }
    }
    await applyWallpaperAndEnsureDaily({ forceRefresh: true });
    renderSettingsModal();
  });

  el.wallpaperSwatches.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-wallpaper-id]');
    if (!btn) return;
    if (activeTheme === 'light') {
      state.settings.lightFallbackWallpaperId = btn.dataset.wallpaperId;
    } else {
      state.settings.darkFallbackWallpaperId = btn.dataset.wallpaperId;
    }
    state.settings.customWallpaperDataUrl = '';
    state.settings.customWallpaperUrl = '';
    await persist();
    renderSettingsModal();
    if (!state.settings.unsplashAccessKey) {
      await crossfadeToWallpaper(
        getFallbackWallpaperForMode(activeTheme, state.settings).uri,
        null
      );
      el.wallpaperStatus.textContent = `Fallback for ${activeTheme} mode updated.`;
    } else {
      el.wallpaperStatus.textContent = `Offline fallback for ${activeTheme} mode updated.`;
    }
  });

  el.settingWallpaperFile.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFile(file);
      state.settings.customWallpaperDataUrl = dataUrl;
      state.settings.customWallpaperUrl = '';
      await persist();
      await applyWallpaperAndEnsureDaily();
      el.wallpaperStatus.textContent = 'Custom wallpaper applied.';
    } catch (err) {
      el.wallpaperStatus.textContent = err.message;
    }
    e.target.value = '';
  });

  el.settingWallpaperUrl.addEventListener('input', () => {
    el.settingWallpaperUrl.setCustomValidity('');
  });

  el.applyWallpaperUrlBtn.addEventListener('click', () => {
    const raw = el.settingWallpaperUrl.value.trim();
    if (!raw) {
      const msg = 'Enter an image URL first.';
      el.wallpaperStatus.textContent = msg;
      el.settingWallpaperUrl.setCustomValidity(msg);
      el.settingWallpaperUrl.reportValidity();
      return;
    }

    const hasScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(raw);
    if (hasScheme && !/^https?:\/\//i.test(raw)) {
      const msg = 'Only http or https image URLs are supported.';
      el.wallpaperStatus.textContent = msg;
      el.settingWallpaperUrl.setCustomValidity(msg);
      el.settingWallpaperUrl.reportValidity();
      return;
    }

    const normalized = normalizeUrl(raw);
    try {
      const parsed = new URL(normalized);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        const msg = 'Only http or https image URLs are supported.';
        el.wallpaperStatus.textContent = msg;
        el.settingWallpaperUrl.setCustomValidity(msg);
        el.settingWallpaperUrl.reportValidity();
        return;
      }
    } catch {
      const msg = 'Enter a valid image URL.';
      el.wallpaperStatus.textContent = msg;
      el.settingWallpaperUrl.setCustomValidity(msg);
      el.settingWallpaperUrl.reportValidity();
      return;
    }

    el.settingWallpaperUrl.setCustomValidity('');
    el.wallpaperStatus.textContent = 'Checking image URL...';
    preloadImageUrl(normalized)
      .then(async () => {
        state.settings.customWallpaperUrl = normalized;
        state.settings.customWallpaperDataUrl = '';
        await persist();
        await applyWallpaperAndEnsureDaily();
        renderSettingsModal();
        el.wallpaperStatus.textContent = 'Custom wallpaper URL applied.';
      })
      .catch(() => {
        const msg = 'Could not load image from that URL.';
        el.wallpaperStatus.textContent = msg;
        el.settingWallpaperUrl.setCustomValidity(msg);
        el.settingWallpaperUrl.reportValidity();
      });
  });

  el.clearCustomWallpaperBtn.addEventListener('click', async () => {
    state.settings.customWallpaperDataUrl = '';
    state.settings.customWallpaperUrl = '';
    state.wallpaperCacheByMode[activeTheme] = null;
    await persist();
    await crossfadeToWallpaper(
      getFallbackWallpaperForMode(activeTheme, state.settings).uri,
      null
    );
    renderSettingsModal();
    el.wallpaperStatus.textContent = `Switched to ${activeTheme} fallback wallpaper.`;
  });

  el.settingDimRange.addEventListener('input', async () => {
    state.settings.backdropDim = Number(el.settingDimRange.value);
    el.dimValueOut.textContent = `${state.settings.backdropDim}%`;
    applyVisualTokens();
    await persist();
  });

  el.settingBlurRange.addEventListener('input', async () => {
    state.settings.glassBlur = Number(el.settingBlurRange.value);
    el.blurValueOut.textContent = `${state.settings.glassBlur}px`;
    applyVisualTokens();
    await persist();
  });

  const updateTimerDurations = async () => {
    state.settings.focusMinutes = Math.max(1, Math.min(180, Number(el.settingFocusMins.value) || 25));
    state.settings.breakMinutes = Math.max(1, Math.min(60, Number(el.settingBreakMins.value) || 5));
    focusTimer.setDurations(state.settings.focusMinutes, state.settings.breakMinutes);
    await persist();
  };

  el.settingFocusMins.addEventListener('change', updateTimerDurations);
  el.settingBreakMins.addEventListener('change', updateTimerDurations);

  // Custom Search Bangs in Settings
  el.addBangForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const created = createCustomBang(
        {
          prefix: el.newBangPrefix.value,
          name: el.newBangName.value,
          urlTemplate: el.newBangUrl.value,
        },
        getAllBangs(state.customBangs)
      );
      state.customBangs.push(created);
      el.newBangPrefix.value = '';
      el.newBangName.value = '';
      el.newBangUrl.value = '';
      await persist();
      renderBangsSettings();
      el.bangStatus.textContent = `Added !${created.prefix} for ${created.name}.`;
    } catch (err) {
      el.bangStatus.textContent = err.message;
    }
  });

  el.bangsSettingsList.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-remove-bang-id]');
    if (!btn) return;
    const id = btn.dataset.removeBangId;
    if (activeBang?.id === id) setActiveBang(null);
    state.customBangs = state.customBangs.filter((b) => b.id !== id);
    await persist();
    renderBangsSettings();
    el.bangStatus.textContent = 'Custom bang removed.';
  });

  el.exportBackupBtn.addEventListener('click', () => {
    const json = serializeBackup(state);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `northstar-backup-${todayKey}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    el.backupStatus.textContent = 'Backup downloaded.';
  });

  el.importBackupFile.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      state = parseBackup(text);
      await persist();
      renderAll();
      renderSettingsModal();
      el.backupStatus.textContent = 'Backup restored.';
    } catch (err) {
      el.backupStatus.textContent = err.message || 'Could not import backup.';
    }
    e.target.value = '';
  });

  for (const closeBtn of document.querySelectorAll('.close-modal-btn')) {
    closeBtn.addEventListener('click', () => {
      const dialog = document.getElementById(closeBtn.dataset.close);
      dialog?.close();
    });
  }

  for (const dialog of [el.settingsModal, el.quotesModal, el.linkModal]) {
    dialog.addEventListener('click', (e) => {
      if (e.target === dialog) dialog.close();
    });
  }

  // Global keyboard shortcuts: '/' for search, 'n' for tasks drawer, 'z' for zen, 'Esc' closes
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && bangPopoverOpen) {
      closeBangPopover();
      return;
    }
    if (e.key === 'Escape' && drawerOpen) {
      setDrawerOpen(false);
      el.tasksToggleBtn.focus();
      return;
    }
    if (e.key === 'Escape' && zenMode) {
      e.preventDefault();
      setZenMode(false);
      return;
    }

    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (el.settingsModal.open || el.quotesModal.open || el.linkModal.open) return;

    if (e.key === '/') {
      e.preventDefault();
      if (zenMode) setZenMode(false);
      lastSlashShortcutAt = performance.now();
      el.searchInput.focus({ preventScroll: true });
    } else if (e.key.toLowerCase() === 'n') {
      e.preventDefault();
      if (zenMode) setZenMode(false);
      setDrawerOpen(true, true);
    } else if (e.key.toLowerCase() === 'z') {
      e.preventDefault();
      setZenMode(!zenMode);
    }
  });
}

function renderAll() {
  applyWallpaperAndEnsureDaily();
  updateClockAndGreeting();
  renderMainFocus();
  renderTasks();
  renderOptionalCornerTools();
  renderLaunchpad();
  renderQuote();
  renderSessionsBadge();
}

async function init() {
  state = await loadState();
  const rolled = rolloverRecurringTasks(state.tasks, todayKey);
  if (rolled.changed) {
    state.tasks = rolled.tasks;
    await persist();
  }

  focusTimer = new FocusTimer({
    focusMinutes: state.settings.focusMinutes,
    breakMinutes: state.settings.breakMinutes,
    onTick: renderTimerSnapshot,
    onComplete: async (finishedMode) => {
      if (finishedMode === 'focus') {
        state.focusSessionsByDate[todayKey] = (state.focusSessionsByDate[todayKey] || 0) + 1;
        await persist();
        renderSessionsBadge();
      }
    },
  });

  renderAll();
  renderTimerSnapshot(focusTimer.getSnapshot());
  bindEvents();
  document.fonts?.ready?.then(() => syncMainFocusInputWidth()).catch(() => {});

  setInterval(updateClockAndGreeting, 15000);
}

init();
