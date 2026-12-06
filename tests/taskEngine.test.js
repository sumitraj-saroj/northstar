import test from 'node:test';
import assert from 'node:assert/strict';
import {
  toDateKey,
  parseDateKey,
  formatSelectedDateLabel,
  getGreeting,
  createTask,
  getTasksForDate,
  getCarryoverTasks,
  carryOverTasksToToday,
  moveTaskToNextDay,
  buildMonthGrid,
  formatTaskTime,
  toggleTaskStar,
  clearCompletedTasks,
  resolveSearchDestination,
  rolloverRecurringTasks,
  toggleTaskRecurring,
} from '../src/taskEngine.js';

test('toDateKey and parseDateKey round-trip local calendar dates accurately', () => {
  const d = new Date(2026, 11, 6, 23, 50); // Dec 6, 2026 late night
  const key = toDateKey(d);
  assert.equal(key, '2026-12-06');
  const parsed = parseDateKey(key);
  assert.equal(parsed.getFullYear(), 2026);
  assert.equal(parsed.getMonth(), 11);
  assert.equal(parsed.getDate(), 6);
});

test('formatSelectedDateLabel distinguishes Today, Tomorrow, Yesterday, and other dates', () => {
  assert.match(formatSelectedDateLabel('2026-12-06', '2026-12-06'), /^Today · /);
  assert.match(formatSelectedDateLabel('2026-12-07', '2026-12-06'), /^Tomorrow · /);
  assert.match(formatSelectedDateLabel('2026-12-05', '2026-12-06'), /^Yesterday · /);
  assert.doesNotMatch(formatSelectedDateLabel('2026-12-10', '2026-12-06'), /^(Today|Tomorrow|Yesterday)/);
});

test('getGreeting returns time-aware morning, afternoon, and evening greeting with user name', () => {
  assert.equal(getGreeting(8, 'Sumit'), 'Good morning, Sumit');
  assert.equal(getGreeting(14, 'Sumit'), 'Good afternoon, Sumit');
  assert.equal(getGreeting(19, 'Sumit'), 'Good evening, Sumit');
  assert.equal(getGreeting(1, 'Sumit'), 'Good evening, Sumit');
  assert.equal(getGreeting(19, ''), 'Good evening');
});

test('resolveSearchDestination detects URLs vs search queries', () => {
  assert.equal(resolveSearchDestination('https://example.com/a'), 'https://example.com/a');
  assert.equal(resolveSearchDestination('localhost:3000'), 'http://localhost:3000');
  assert.equal(resolveSearchDestination('github.com/trending'), 'https://github.com/trending');
  assert.equal(
    resolveSearchDestination('northstar extension'),
    'https://www.google.com/search?q=northstar%20extension'
  );
  assert.equal(resolveSearchDestination('   '), '');
});

test('getTasksForDate sorts incomplete tasks first, then time, then priority, and applies filters', () => {
  const tasks = [
    createTask({ id: '1', title: 'Done morning', date: '2026-12-06', time: '08:00', done: true, createdAt: 1 }),
    createTask({ id: '2', title: 'Low untimed', date: '2026-12-06', priority: 'low', category: 'Personal', createdAt: 2 }),
    createTask({ id: '3', title: 'High untimed', date: '2026-12-06', priority: 'high', category: 'Work', createdAt: 3 }),
    createTask({ id: '4', title: 'Standup', date: '2026-12-06', time: '10:00', category: 'Work', createdAt: 4 }),
    createTask({ id: '5', title: 'Other day', date: '2026-12-07', category: 'Work', createdAt: 5 }),
  ];

  const all = getTasksForDate(tasks, '2026-12-06', 'all');
  assert.deepEqual(all.map((t) => t.id), ['4', '3', '2', '1']);

  const pending = getTasksForDate(tasks, '2026-12-06', 'pending');
  assert.deepEqual(pending.map((t) => t.id), ['4', '3', '2']);

  const personal = getTasksForDate(tasks, '2026-12-06', 'Personal');
  assert.deepEqual(personal.map((t) => t.id), ['2']);
});

test('carryover detects and moves only incomplete past tasks to today', () => {
  const tasks = [
    createTask({ id: 'past_open', title: 'Overdue report', date: '2026-12-04', done: false }),
    createTask({ id: 'past_done', title: 'Finished yesterday', date: '2026-12-05', done: true }),
    createTask({ id: 'today_open', title: 'Today task', date: '2026-12-06', done: false }),
  ];

  const carryover = getCarryoverTasks(tasks, '2026-12-06');
  assert.deepEqual(carryover.map((t) => t.id), ['past_open']);

  const updated = carryOverTasksToToday(tasks, '2026-12-06');
  assert.equal(updated.find((t) => t.id === 'past_open').date, '2026-12-06');
  assert.equal(updated.find((t) => t.id === 'past_done').date, '2026-12-05');
});

test('moveTaskToNextDay advances a task date by one day', () => {
  const tasks = [createTask({ id: 't1', title: 'Defer me', date: '2026-12-31' })];
  const moved = moveTaskToNextDay(tasks, 't1');
  assert.equal(moved[0].date, '2027-01-01');
});

test('buildMonthGrid computes December 2026 grid with task counts', () => {
  const tasks = [
    createTask({ id: 'a', title: 'A', date: '2026-12-06', done: false }),
    createTask({ id: 'b', title: 'B', date: '2026-12-06', done: true }),
  ];
  const grid = buildMonthGrid(2026, 11, tasks, '2026-12-06');
  assert.equal(grid.length, 35);
  const dec6 = grid.find((c) => c.dateKey === '2026-12-06');
  assert.ok(dec6);
  assert.equal(dec6.isToday, true);
  assert.equal(dec6.inCurrentMonth, true);
  assert.equal(dec6.pendingCount, 1);
  assert.equal(dec6.doneCount, 1);
});

test('formatTaskTime converts 24h strings cleanly', () => {
  assert.equal(formatTaskTime('09:30', false), '9:30 AM');
  assert.equal(formatTaskTime('00:15', false), '12:15 AM');
  assert.equal(formatTaskTime('14:05', false), '2:05 PM');
  assert.equal(formatTaskTime('14:05', true), '14:05');
});

test('toggleTaskStar flips between high and normal priority and clearCompletedTasks removes done items', () => {
  const tasks = [
    createTask({ id: 'a', title: 'One', date: '2026-12-06', priority: 'normal', done: false }),
    createTask({ id: 'b', title: 'Two', date: '2026-12-06', priority: 'high', done: true }),
  ];
  const starred = toggleTaskStar(tasks, 'a');
  assert.equal(starred.find((t) => t.id === 'a').priority, 'high');
  const cleared = clearCompletedTasks(starred, '2026-12-06');
  assert.deepEqual(cleared.map((t) => t.id), ['a']);
});

test('recurring daily tasks auto-reset unchecked on a new day and stay out of carryover', () => {
  const tasks = [
    createTask({
      id: 'rec_done',
      title: 'Inbox zero',
      date: '2026-12-06',
      done: true,
      recurring: true,
    }),
    createTask({
      id: 'oneoff_open',
      title: 'Send tax form',
      date: '2026-12-06',
      done: false,
      recurring: false,
    }),
  ];

  // Recurring task is excluded from carryover prompt
  const carryover = getCarryoverTasks(tasks, '2026-12-07');
  assert.deepEqual(carryover.map((t) => t.id), ['oneoff_open']);

  // Rollover moves recurring task to today unchecked
  const rolled = rolloverRecurringTasks(tasks, '2026-12-07');
  assert.equal(rolled.changed, true);
  const resetTask = rolled.tasks.find((t) => t.id === 'rec_done');
  assert.equal(resetTask.date, '2026-12-07');
  assert.equal(resetTask.done, false);

  // Same-day rollover is a no-op
  const secondPass = rolloverRecurringTasks(rolled.tasks, '2026-12-07');
  assert.equal(secondPass.changed, false);

  // Toggling recurring flips boolean cleanly
  const toggled = toggleTaskRecurring(rolled.tasks, 'oneoff_open');
  assert.equal(toggled.find((t) => t.id === 'oneoff_open').recurring, true);
});
