import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_QUOTES,
  getAllQuotes,
  selectQuote,
  createCustomQuote,
} from '../src/quotes.js';
import { serializeBackup, parseBackup } from '../src/storage.js';

test('selectQuote respects pinnedQuoteId above rotation mode', () => {
  const custom = [createCustomQuote('Ship small things daily', 'Sumit')];
  const chosen = selectQuote({
    customQuotes: custom,
    pinnedQuoteId: custom[0].id,
    mode: 'per-tab',
    dateKey: '2026-12-06',
  });
  assert.equal(chosen.id, custom[0].id);
  assert.equal(chosen.text, 'Ship small things daily');
});

test('selectQuote daily mode is deterministic for the same date', () => {
  const a = selectQuote({ mode: 'daily', dateKey: '2026-12-06' });
  const b = selectQuote({ mode: 'daily', dateKey: '2026-12-06' });
  assert.equal(a.id, b.id);
});

test('selectQuote per-tab mode avoids repeating excludeId when multiple quotes exist', () => {
  const firstId = DEFAULT_QUOTES[0].id;
  const next = selectQuote({
    mode: 'per-tab',
    excludeId: firstId,
    randomFn: () => 0,
  });
  assert.notEqual(next.id, firstId);
  assert.equal(getAllQuotes([]).length, DEFAULT_QUOTES.length);
});

test('serializeBackup and parseBackup preserve tasks and settings', () => {
  const sample = {
    settings: { userName: 'Sumit', use24Hour: true },
    tasks: [{ id: 'x', title: 'Test task', date: '2026-12-06', time: '', priority: 'high', category: 'Work', done: false, createdAt: 1 }],
    customQuotes: [{ id: 'c1', text: 'Keep going', author: 'Sumit', builtin: false }],
    quickLinks: [{ id: 'q1', label: 'GitHub', url: 'https://github.com' }],
    focusByDate: { '2026-12-06': 'Finish extension' },
    focusSessionsByDate: { '2026-12-06': 2 },
  };
  const json = serializeBackup(sample);
  const restored = parseBackup(json);
  assert.equal(restored.settings.userName, 'Sumit');
  assert.equal(restored.settings.use24Hour, true);
  assert.equal(restored.tasks.length, 1);
  assert.equal(restored.focusByDate['2026-12-06'], 'Finish extension');
});
