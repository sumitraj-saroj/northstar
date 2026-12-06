/**
 * Built-in curated quotes and custom quote management for Northstar.
 */

export const DEFAULT_QUOTES = [
  {
    id: 'builtin_1',
    text: 'Discipline is choosing between what you want now and what you want most.',
    author: 'Abraham Lincoln',
    builtin: true,
  },
  {
    id: 'builtin_2',
    text: 'Amateurs sit and wait for inspiration, the rest of us just get up and go to work.',
    author: 'Stephen King',
    builtin: true,
  },
  {
    id: 'builtin_3',
    text: 'Focus is a matter of deciding what things you are not going to do.',
    author: 'John Carmack',
    builtin: true,
  },
  {
    id: 'builtin_4',
    text: 'Small daily improvements over time lead to stunning results.',
    author: 'Robin Sharma',
    builtin: true,
  },
  {
    id: 'builtin_5',
    text: 'You do not rise to the level of your goals. You fall to the level of your systems.',
    author: 'James Clear',
    builtin: true,
  },
  {
    id: 'builtin_6',
    text: 'Start where you are. Use what you have. Do what you can.',
    author: 'Arthur Ashe',
    builtin: true,
  },
  {
    id: 'builtin_7',
    text: 'The secret of getting ahead is getting started.',
    author: 'Mark Twain',
    builtin: true,
  },
  {
    id: 'builtin_8',
    text: 'Action cures fear. Indecision feeds it.',
    author: 'David J. Schwartz',
    builtin: true,
  },
  {
    id: 'builtin_9',
    text: 'Do the hard jobs first. The easy jobs will take care of themselves.',
    author: 'Dale Carnegie',
    builtin: true,
  },
  {
    id: 'builtin_10',
    text: 'Done is better than perfect, and consistency beats intensity.',
    author: 'Personal Reminder',
    builtin: true,
  },
  {
    id: 'builtin_11',
    text: 'Protect your deep work hours like your future depends on them.',
    author: 'Cal Newport',
    builtin: true,
  },
  {
    id: 'builtin_12',
    text: 'One focused hour today is worth four distracted hours tomorrow.',
    author: 'Northstar Principle',
    builtin: true,
  },
];

export function getAllQuotes(customQuotes = []) {
  return [...customQuotes, ...DEFAULT_QUOTES];
}

/**
 * Deterministic daily hash index based on YYYY-MM-DD.
 */
export function getDailyQuoteIndex(dateKey, totalCount) {
  if (!totalCount) return 0;
  let hash = 0;
  for (let i = 0; i < dateKey.length; i += 1) {
    hash = (hash * 31 + dateKey.charCodeAt(i)) >>> 0;
  }
  return hash % totalCount;
}

/**
 * Select the quote to display based on pinnedQuoteId, mode ('per-tab' | 'daily'), and dateKey.
 */
export function selectQuote({
  customQuotes = [],
  pinnedQuoteId = null,
  mode = 'per-tab',
  dateKey = '2026-01-01',
  randomFn = Math.random,
  excludeId = null,
}) {
  const pool = getAllQuotes(customQuotes);
  if (pinnedQuoteId) {
    const pinned = pool.find((q) => q.id === pinnedQuoteId);
    if (pinned) return pinned;
  }

  if (mode === 'daily') {
    const idx = getDailyQuoteIndex(dateKey, pool.length);
    return pool[idx];
  }

  const candidates = excludeId && pool.length > 1 ? pool.filter((q) => q.id !== excludeId) : pool;
  const idx = Math.floor(randomFn() * candidates.length);
  return candidates[idx] || pool[0];
}

export function createCustomQuote(text, author = 'Me') {
  const cleanText = String(text || '').trim();
  if (!cleanText) {
    throw new Error('Quote text cannot be empty');
  }
  const cleanAuthor = String(author || '').trim() || 'Me';
  return {
    id: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    text: cleanText,
    author: cleanAuthor,
    builtin: false,
  };
}
