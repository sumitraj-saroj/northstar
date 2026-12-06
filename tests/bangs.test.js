import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_BANGS,
  getAllBangs,
  matchBangPrefix,
  parseBangSubmission,
  filterBangSuggestions,
  buildBangDestination,
  createCustomBang,
} from '../src/bangs.js';

test('matchBangPrefix recognizes primary prefixes and aliases with trailing space', () => {
  assert.equal(matchBangPrefix('!gem', DEFAULT_BANGS), null);

  const gem = matchBangPrefix('!gem summarize this', DEFAULT_BANGS);
  assert.equal(gem.bang.name, 'Gemini');
  assert.equal(gem.remainingQuery, 'summarize this');

  const gptAlias = matchBangPrefix('!chatgpt ', DEFAULT_BANGS);
  assert.equal(gptAlias.bang.name, 'ChatGPT');
  assert.equal(gptAlias.remainingQuery, '');

  const cl = matchBangPrefix('!CL write tests', DEFAULT_BANGS);
  assert.equal(cl.bang.name, 'Claude');
  assert.equal(cl.remainingQuery, 'write tests');
});

test('parseBangSubmission handles bare bangs and full queries', () => {
  const bare = parseBangSubmission('!gem', DEFAULT_BANGS);
  assert.equal(bare.bang.name, 'Gemini');
  assert.equal(bare.query, '');

  const full = parseBangSubmission('!gpt explain closures', DEFAULT_BANGS);
  assert.equal(full.bang.name, 'ChatGPT');
  assert.equal(full.query, 'explain closures');

  assert.equal(parseBangSubmission('!unknown hello', DEFAULT_BANGS), null);
});

test('filterBangSuggestions filters by prefix, alias, or name', () => {
  const all = filterBangSuggestions('!', DEFAULT_BANGS);
  assert.equal(all.length, DEFAULT_BANGS.length);

  const gMatches = filterBangSuggestions('!g', DEFAULT_BANGS);
  assert.deepEqual(
    gMatches.map((b) => b.prefix),
    ['gem', 'gpt', 'g', 'gh']
  );

  const claudeMatches = filterBangSuggestions('!cl', DEFAULT_BANGS);
  assert.deepEqual(
    claudeMatches.map((b) => b.prefix),
    ['cl']
  );

  assert.deepEqual(filterBangSuggestions('normal query', DEFAULT_BANGS), []);
});

test('buildBangDestination encodes queries for Gemini, ChatGPT, Claude, and handles empty query', () => {
  const gem = DEFAULT_BANGS.find((b) => b.prefix === 'gem');
  const gpt = DEFAULT_BANGS.find((b) => b.prefix === 'gpt');
  const cl = DEFAULT_BANGS.find((b) => b.prefix === 'cl');

  assert.equal(
    buildBangDestination({ bang: gem, query: 'hello world?' }),
    'https://gemini.google.com/app#northstar_prompt=hello%20world%3F'
  );
  assert.equal(buildBangDestination({ bang: gem, query: '' }), 'https://gemini.google.com/app');

  assert.equal(
    buildBangDestination({ bang: gpt, query: 'react hooks' }),
    'https://chatgpt.com/?q=react%20hooks'
  );
  assert.equal(
    buildBangDestination({ bang: cl, query: 'refactor code' }),
    'https://claude.ai/new?q=refactor%20code'
  );
});

test('createCustomBang validates prefix collisions, scheme, and %s placeholder', () => {
  assert.throws(
    () =>
      createCustomBang(
        { prefix: '!gem', name: 'Dup', urlTemplate: 'https://example.com/?q=%s' },
        DEFAULT_BANGS
      ),
    /already in use/
  );
  assert.throws(
    () =>
      createCustomBang(
        { prefix: 'rd', name: 'Reddit', urlTemplate: 'https://reddit.com/search' },
        DEFAULT_BANGS
      ),
    /must include %s/
  );

  const created = createCustomBang(
    { prefix: '!rd', name: 'Reddit', urlTemplate: 'https://www.reddit.com/search/?q=%s' },
    DEFAULT_BANGS
  );
  assert.equal(created.prefix, 'rd');
  assert.equal(getAllBangs([created]).length, DEFAULT_BANGS.length + 1);
  assert.equal(
    buildBangDestination({ bang: created, query: 'typescript' }),
    'https://www.reddit.com/search/?q=typescript'
  );
});
