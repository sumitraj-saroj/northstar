/**
 * Open-Tab & Bookmark search helpers for Northstar (`@` search mode).
 */

export function parseAtSearchQuery(rawInput) {
  const text = String(rawInput || '').trimStart();
  if (!text.startsWith('@')) return null;

  const rest = text.slice(1);
  const tabMatch = rest.match(/^(?:tabs|tab|t)(?:\s+([\s\S]*))?$/i);
  if (tabMatch) {
    return { mode: 'tabs', query: (tabMatch[1] || '').trim() };
  }

  const bmMatch = rest.match(/^(?:bookmarks|bookmark|bm|b)(?:\s+([\s\S]*))?$/i);
  if (bmMatch) {
    return { mode: 'bookmarks', query: (bmMatch[1] || '').trim() };
  }

  return { mode: 'all', query: rest.trim() };
}

export function flattenBookmarkTree(nodes, out = []) {
  if (!Array.isArray(nodes)) return out;
  for (const node of nodes) {
    if (node?.url && /^https?:\/\//i.test(node.url)) {
      out.push({
        id: node.id || node.url,
        title: node.title || node.url,
        url: node.url,
      });
    }
    if (Array.isArray(node?.children)) {
      flattenBookmarkTree(node.children, out);
    }
  }
  return out;
}

function extractHost(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

function isExtensionNewTab(url) {
  const lower = String(url || '').toLowerCase();
  return (
    lower.startsWith('chrome://newtab') ||
    lower.startsWith('edge://newtab') ||
    lower.startsWith('about:newtab') ||
    lower.startsWith('about:home') ||
    ((lower.startsWith('chrome-extension://') || lower.startsWith('moz-extension://')) &&
      lower.endsWith('/newtab.html'))
  );
}

function scoreCandidate(item, needle) {
  if (!needle) return item.kind === 'tab' ? 20 : 10;
  const title = item.title.toLowerCase();
  const url = item.url.toLowerCase();
  if (title.startsWith(needle)) return item.kind === 'tab' ? 105 : 100;
  if (title.includes(needle)) return item.kind === 'tab' ? 85 : 80;
  if (url.includes(needle)) return item.kind === 'tab' ? 65 : 60;
  return 0;
}

/**
 * Filter and rank open tabs + bookmarks for `@` search queries.
 */
export function filterTabsAndBookmarks({
  rawInput,
  tabs = [],
  bookmarks = [],
  limit = 8,
}) {
  const parsed = parseAtSearchQuery(rawInput);
  if (!parsed) return [];

  const needle = parsed.query.toLowerCase();
  const candidates = [];

  if (parsed.mode === 'all' || parsed.mode === 'tabs') {
    for (const tab of tabs) {
      if (!tab?.url || isExtensionNewTab(tab.url)) continue;
      candidates.push({
        kind: 'tab',
        id: tab.id,
        windowId: tab.windowId,
        title: tab.title || extractHost(tab.url),
        url: tab.url,
        host: extractHost(tab.url),
      });
    }
  }

  if (parsed.mode === 'all' || parsed.mode === 'bookmarks') {
    for (const bm of bookmarks) {
      if (!bm?.url) continue;
      candidates.push({
        kind: 'bookmark',
        id: bm.id || bm.url,
        windowId: null,
        title: bm.title || extractHost(bm.url),
        url: bm.url,
        host: extractHost(bm.url),
      });
    }
  }

  const ranked = candidates
    .map((item) => ({ item, score: scoreCandidate(item, needle) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score);

  const seenKeys = new Set();
  const results = [];
  for (const { item } of ranked) {
    const dedupeKey = `${item.kind}:${item.url}`;
    if (seenKeys.has(dedupeKey)) continue;
    seenKeys.add(dedupeKey);
    results.push(item);
    if (results.length >= limit) break;
  }
  return results;
}

/**
 * Fetch open tabs and bookmarks from Chrome APIs (with fallback to quickLinks outside Chrome).
 */
export async function loadTabsAndBookmarks(quickLinks = []) {
  let tabs = [];
  let bookmarks = [];

  if (typeof chrome !== 'undefined' && chrome.tabs?.query) {
    try {
      tabs = await chrome.tabs.query({});
    } catch {
      tabs = [];
    }
  }

  if (typeof chrome !== 'undefined' && chrome.bookmarks?.getTree) {
    try {
      const tree = await chrome.bookmarks.getTree();
      bookmarks = flattenBookmarkTree(tree);
    } catch {
      bookmarks = [];
    }
  } else if (Array.isArray(quickLinks)) {
    bookmarks = quickLinks.map((l) => ({
      id: l.id,
      title: l.label,
      url: l.url,
    }));
  }

  return { tabs, bookmarks };
}
