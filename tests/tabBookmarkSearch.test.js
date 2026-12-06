import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseAtSearchQuery,
  flattenBookmarkTree,
  filterTabsAndBookmarks,
} from '../src/tabBookmarkSearch.js';

test('parseAtSearchQuery parses @, @tabs, and @bm filters', () => {
  assert.equal(parseAtSearchQuery('hello'), null);
  assert.deepEqual(parseAtSearchQuery('@'), { mode: 'all', query: '' });
  assert.deepEqual(parseAtSearchQuery('@git'), { mode: 'all', query: 'git' });
  assert.deepEqual(parseAtSearchQuery('@tabs docs'), { mode: 'tabs', query: 'docs' });
  assert.deepEqual(parseAtSearchQuery('@bm design'), { mode: 'bookmarks', query: 'design' });
});

test('flattenBookmarkTree collects HTTP/HTTPS bookmark leaves recursively', () => {
  const tree = [
    {
      id: '0',
      children: [
        {
          id: '1',
          title: 'Bookmarks Bar',
          children: [
            { id: '10', title: 'GitHub', url: 'https://github.com' },
            { id: '11', title: 'Local JS', url: 'javascript:void(0)' },
          ],
        },
      ],
    },
  ];
  const flat = flattenBookmarkTree(tree);
  assert.equal(flat.length, 1);
  assert.equal(flat[0].title, 'GitHub');
});

test('filterTabsAndBookmarks ranks matches, filters newtab, and respects @tabs / @bm modes', () => {
  const tabs = [
    { id: 1, windowId: 10, title: 'New Tab - Northstar', url: 'chrome://newtab/' },
    { id: 11, windowId: 10, title: 'Firefox Home', url: 'about:newtab' },
    {
      id: 12,
      windowId: 10,
      title: 'Northstar',
      url: 'moz-extension://1234-5678/newtab.html',
    },
    { id: 2, windowId: 10, title: 'GitHub Issues', url: 'https://github.com/issues' },
    { id: 3, windowId: 11, title: 'YouTube Music', url: 'https://music.youtube.com' },
  ];
  const bookmarks = [
    { id: 'b1', title: 'GitHub Trending', url: 'https://github.com/trending' },
    { id: 'b2', title: 'Linear Workspace', url: 'https://linear.app' },
  ];

  const allGit = filterTabsAndBookmarks({ rawInput: '@git', tabs, bookmarks });
  assert.deepEqual(
    allGit.map((r) => `${r.kind}:${r.title}`),
    ['tab:GitHub Issues', 'bookmark:GitHub Trending']
  );

  const tabsOnly = filterTabsAndBookmarks({ rawInput: '@tabs ', tabs, bookmarks });
  assert.deepEqual(
    tabsOnly.map((r) => r.title),
    ['GitHub Issues', 'YouTube Music']
  );

  const bmOnly = filterTabsAndBookmarks({ rawInput: '@bm linear', tabs, bookmarks });
  assert.deepEqual(
    bmOnly.map((r) => `${r.kind}:${r.title}`),
    ['bookmark:Linear Workspace']
  );
});
