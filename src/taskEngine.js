/**
 * Pure date, calendar, and task domain logic for Northstar.
 * Zero DOM or Chrome API dependencies so it can be unit tested directly in Node.
 */

export const PRIORITIES = {
  high: { label: 'High', weight: 0 },
  normal: { label: 'Normal', weight: 1 },
  low: { label: 'Low', weight: 2 },
};

export const CATEGORIES = ['Work', 'Personal'];

/**
 * Format a Date instance into local YYYY-MM-DD without UTC timezone drift.
 */
export function toDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Parse a YYYY-MM-DD key into a local Date at midnight.
 */
export function parseDateKey(dateKey) {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/**
 * Return human-friendly header label for a dateKey compared against todayKey.
 */
export function formatSelectedDateLabel(dateKey, todayKey = toDateKey()) {
  const date = parseDateKey(dateKey);
  const formatted = date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });

  if (dateKey === todayKey) return `Today · ${formatted}`;

  const today = parseDateKey(todayKey);
  const diffDays = Math.round((date - today) / 86400000);
  if (diffDays === 1) return `Tomorrow · ${formatted}`;
  if (diffDays === -1) return `Yesterday · ${formatted}`;
  return formatted;
}

/**
 * Return time-of-day greeting for the dashboard header (morning / afternoon / evening).
 */
export function getGreeting(hour = new Date().getHours(), name = 'Sumit') {
  const trimmedName = (name || '').trim();
  const suffix = trimmedName ? `, ${trimmedName}` : '';
  if (hour >= 5 && hour < 12) return `Good morning${suffix}`;
  if (hour >= 12 && hour < 17) return `Good afternoon${suffix}`;
  return `Good evening${suffix}`;
}

/**
 * Resolve a search bar submission into either a direct URL or a Google search URL.
 */
export function resolveSearchDestination(rawQuery) {
  const query = String(rawQuery || '').trim();
  if (!query) return '';
  if (/^https?:\/\//i.test(query)) return query;
  if (/^localhost(:\d+)?(\/.*)?$/i.test(query)) return `http://${query}`;
  if (/^[^\s]+\.[a-z]{2,}(\/.*)?$/i.test(query)) return `https://${query}`;
  return `https://www.google.com/search?q=${encodeURIComponent(query)}`;
}

/**
 * Create a normalized task object.
 */
export function createTask({
  id,
  title,
  date,
  time = '',
  priority = 'normal',
  category = 'Work',
  done = false,
  recurring = false,
  createdAt = Date.now(),
}) {
  const cleanTitle = String(title || '').trim();
  if (!cleanTitle) {
    throw new Error('Task title cannot be empty');
  }

  return {
    id: id || `task_${createdAt}_${Math.random().toString(36).slice(2, 7)}`,
    title: cleanTitle,
    date: date || toDateKey(),
    time: /^\d{2}:\d{2}$/.test(time) ? time : '',
    priority: PRIORITIES[priority] ? priority : 'normal',
    category: CATEGORIES.includes(category) ? category : 'Work',
    done: Boolean(done),
    recurring: Boolean(recurring),
    createdAt,
  };
}

/**
 * Sort tasks: incomplete first, timed tasks chronologically, then by priority, then newest.
 */
export function sortTasks(tasks) {
  return [...tasks].sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1;

    if (a.time && b.time && a.time !== b.time) {
      return a.time.localeCompare(b.time);
    }
    if (Boolean(a.time) !== Boolean(b.time)) {
      return a.time ? -1 : 1;
    }

    const pa = PRIORITIES[a.priority]?.weight ?? 1;
    const pb = PRIORITIES[b.priority]?.weight ?? 1;
    if (pa !== pb) return pa - pb;

    return a.createdAt - b.createdAt;
  });
}

/**
 * Filter tasks for a specific date and optional category/status filter.
 */
export function getTasksForDate(tasks, dateKey, filter = 'all') {
  const dayTasks = tasks.filter((t) => t.date === dateKey);
  const filtered = dayTasks.filter((t) => {
    if (filter === 'pending') return !t.done;
    if (filter === 'Work' || filter === 'Personal') return t.category === filter;
    return true;
  });
  return sortTasks(filtered);
}

/**
 * Find incomplete non-recurring tasks from dates strictly before todayKey.
 */
export function getCarryoverTasks(tasks, todayKey = toDateKey()) {
  return tasks.filter((t) => !t.done && !t.recurring && t.date < todayKey);
}

/**
 * Reset recurring daily tasks whose date is strictly before todayKey so they appear unchecked today.
 * Returns { tasks, changed }.
 */
export function rolloverRecurringTasks(tasks, todayKey = toDateKey()) {
  let changed = false;
  const nextTasks = tasks.map((t) => {
    if (t.recurring && t.date < todayKey) {
      changed = true;
      return { ...t, date: todayKey, done: false };
    }
    return t;
  });
  return { tasks: nextTasks, changed };
}

/**
 * Toggle recurring daily flag on a task.
 */
export function toggleTaskRecurring(tasks, taskId) {
  return tasks.map((t) => (t.id === taskId ? { ...t, recurring: !t.recurring } : t));
}

/**
 * Return updated tasks list with all unfinished past tasks moved to todayKey.
 */
export function carryOverTasksToToday(tasks, todayKey = toDateKey()) {
  return tasks.map((t) => (!t.done && t.date < todayKey ? { ...t, date: todayKey } : t));
}

/**
 * Shift a single task to tomorrow relative to its current date (or todayKey).
 */
export function moveTaskToNextDay(tasks, taskId) {
  return tasks.map((t) => {
    if (t.id !== taskId) return t;
    const next = parseDateKey(t.date);
    next.setDate(next.getDate() + 1);
    return { ...t, date: toDateKey(next) };
  });
}

/**
 * Build a 6-row (42-cell) or 5-row month calendar grid starting on Sunday,
 * annotated with pending and completed task counts per day.
 */
export function buildMonthGrid(year, monthIndex, tasks = [], todayKey = toDateKey()) {
  const firstOfMonth = new Date(year, monthIndex, 1);
  const startDayOfWeek = firstOfMonth.getDay();
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();

  const countsByDate = new Map();
  for (const task of tasks) {
    const entry = countsByDate.get(task.date) || { pending: 0, done: 0 };
    if (task.done) entry.done += 1;
    else entry.pending += 1;
    countsByDate.set(task.date, entry);
  }

  const totalCells = Math.ceil((startDayOfWeek + daysInMonth) / 7) * 7;
  const cells = [];

  for (let i = 0; i < totalCells; i += 1) {
    const cellDate = new Date(year, monthIndex, 1 - startDayOfWeek + i);
    const dateKey = toDateKey(cellDate);
    const counts = countsByDate.get(dateKey) || { pending: 0, done: 0 };
    cells.push({
      dateKey,
      dayNumber: cellDate.getDate(),
      inCurrentMonth: cellDate.getMonth() === monthIndex,
      isToday: dateKey === todayKey,
      pendingCount: counts.pending,
      doneCount: counts.done,
    });
  }

  return cells;
}

/**
 * Toggle priority star ('high' <-> 'normal') on a task.
 */
export function toggleTaskStar(tasks, taskId) {
  return tasks.map((t) =>
    t.id === taskId ? { ...t, priority: t.priority === 'high' ? 'normal' : 'high' } : t
  );
}

/**
 * Remove completed tasks for todayKey (or all dates if omitted).
 */
export function clearCompletedTasks(tasks, dateKey = null) {
  return tasks.filter((t) => !(t.done && (!dateKey || t.date === dateKey)));
}

/**
 * Format HH:MM (24h) string for display based on use24Hour preference.
 */
export function formatTaskTime(timeStr, use24Hour = false) {
  if (!timeStr) return '';
  if (use24Hour) return timeStr;
  const [hStr, mStr] = timeStr.split(':');
  const h = Number(hStr);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${mStr} ${suffix}`;
}
