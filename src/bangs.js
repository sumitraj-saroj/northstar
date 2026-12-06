/**
 * Search Bangs engine for Northstar.
 * Pure, DOM-free helpers for matching !prefix bangs, filtering hints,
 * building destination URLs, and validating custom user bangs.
 */

export const DEFAULT_BANGS = [
  {
    id: 'builtin_gem',
    prefix: 'gem',
    aliases: ['gemini'],
    name: 'Gemini',
    urlTemplate: 'https://gemini.google.com/app#northstar_prompt=%s',
    rootUrl: 'https://gemini.google.com/app',
    builtin: true,
  },
  {
    id: 'builtin_gpt',
    prefix: 'gpt',
    aliases: ['chatgpt'],
    name: 'ChatGPT',
    urlTemplate: 'https://chatgpt.com/?q=%s',
    rootUrl: 'https://chatgpt.com/',
    builtin: true,
  },
  {
    id: 'builtin_cl',
    prefix: 'cl',
    aliases: ['claude'],
    name: 'Claude',
    urlTemplate: 'https://claude.ai/new?q=%s',
    rootUrl: 'https://claude.ai/new',
    builtin: true,
  },
  {
    id: 'builtin_p',
    prefix: 'p',
    aliases: ['perplexity', 'px'],
    name: 'Perplexity',
    urlTemplate: 'https://www.perplexity.ai/search?q=%s',
    rootUrl: 'https://www.perplexity.ai/',
    builtin: true,
  },
  {
    id: 'builtin_g',
    prefix: 'g',
    aliases: ['google'],
    name: 'Google',
    urlTemplate: 'https://www.google.com/search?q=%s',
    rootUrl: 'https://www.google.com/',
    builtin: true,
  },
  {
    id: 'builtin_yt',
    prefix: 'yt',
    aliases: ['youtube'],
    name: 'YouTube',
    urlTemplate: 'https://www.youtube.com/results?search_query=%s',
    rootUrl: 'https://www.youtube.com/',
    builtin: true,
  },
  {
    id: 'builtin_gh',
    prefix: 'gh',
    aliases: ['github'],
    name: 'GitHub',
    urlTemplate: 'https://github.com/search?q=%s',
    rootUrl: 'https://github.com/',
    builtin: true,
  },
];

export function getAllBangs(customBangs = []) {
  return [...DEFAULT_BANGS, ...(Array.isArray(customBangs) ? customBangs : [])];
}

export function normalizeBangPrefix(rawPrefix) {
  return String(rawPrefix || '')
    .trim()
    .replace(/^!+/, '')
    .toLowerCase();
}

export function findBangByToken(token, bangs = DEFAULT_BANGS) {
  const clean = normalizeBangPrefix(token);
  if (!clean) return null;
  return (
    bangs.find(
      (b) => b.prefix === clean || (Array.isArray(b.aliases) && b.aliases.includes(clean))
    ) || null
  );
}

/**
 * Match a leading `!prefix ` (prefix followed by whitespace) for live chip locking.
 */
export function matchBangPrefix(rawInput, bangs = DEFAULT_BANGS) {
  const text = String(rawInput || '');
  const match = text.match(/^!([a-z0-9_-]+)\s+([\s\S]*)$/i);
  if (!match) return null;
  const bang = findBangByToken(match[1], bangs);
  if (!bang) return null;
  return {
    bang,
    remainingQuery: match[2],
  };
}

/**
 * Parse a submitted string that may start with `!prefix query` even without prior chip locking.
 */
export function parseBangSubmission(rawInput, bangs = DEFAULT_BANGS) {
  const trimmed = String(rawInput || '').trim();
  const match = trimmed.match(/^!([a-z0-9_-]+)(?:\s+([\s\S]*))?$/i);
  if (!match) return null;
  const bang = findBangByToken(match[1], bangs);
  if (!bang) return null;
  return {
    bang,
    query: (match[2] || '').trim(),
  };
}

/**
 * Filter bangs when typing `!` or `!partial` inside the search bar.
 */
export function filterBangSuggestions(rawInput, bangs = DEFAULT_BANGS) {
  const text = String(rawInput || '').trimStart();
  if (!text.startsWith('!')) return [];
  const token = text.slice(1).toLowerCase();
  if (/\s/.test(token)) return [];
  if (!token) return bangs;

  return bangs.filter((b) => {
    if (b.prefix.startsWith(token)) return true;
    if (b.name.toLowerCase().startsWith(token)) return true;
    return Array.isArray(b.aliases) && b.aliases.some((a) => a.startsWith(token));
  });
}

/**
 * Build final navigation URL for a bang + query.
 * If query is empty, returns the engine's rootUrl cleanly.
 */
export function buildBangDestination({ bang, query = '' }) {
  const cleanQuery = String(query || '').trim();
  if (!cleanQuery) {
    if (bang.rootUrl) return bang.rootUrl;
    try {
      return new URL(bang.urlTemplate.replace('%s', '')).origin;
    } catch {
      return bang.urlTemplate.replace('%s', '');
    }
  }
  return bang.urlTemplate.replace('%s', encodeURIComponent(cleanQuery));
}

export function createCustomBang({ prefix, name, urlTemplate }, existingBangs = DEFAULT_BANGS) {
  const cleanPrefix = normalizeBangPrefix(prefix);
  if (!/^[a-z0-9_-]{1,16}$/.test(cleanPrefix)) {
    throw new Error('Prefix must be 1 to 16 letters, numbers, - or _.');
  }
  if (findBangByToken(cleanPrefix, existingBangs)) {
    throw new Error(`Shortcut !${cleanPrefix} is already in use.`);
  }

  const cleanName = String(name || '').trim();
  if (!cleanName) {
    throw new Error('Site name is required.');
  }

  const cleanTemplate = String(urlTemplate || '').trim();
  let parsed;
  try {
    parsed = new URL(cleanTemplate);
  } catch {
    throw new Error('Enter a valid URL starting with https:// or http://.');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('URL must start with https:// or http://.');
  }
  if (!cleanTemplate.includes('%s')) {
    throw new Error('URL template must include %s where your search text goes.');
  }

  return {
    id: `custom_bang_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    prefix: cleanPrefix,
    aliases: [],
    name: cleanName,
    urlTemplate: cleanTemplate,
    rootUrl: parsed.origin,
    builtin: false,
  };
}
