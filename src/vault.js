/**
 * Vault domain layer and iOS-compatible JSON backup contract.
 *
 * Preserves full round-trip compatibility with `well_spent_vault.json`:
 * - Apple Cocoa epoch timestamps (seconds since 2001-01-01T00:00:00Z)
 * - Stable transaction & bill IDs and optional `sourceIdentifier`
 * - Built-in category string IDs and custom category object definitions
 * - Unknown fields preserved on import/export for future-proofing
 */

import { BUILT_IN_CATEGORIES } from './config/theme.js';
import {
  APPLE_EPOCH,
  addDays,
  cents,
  clone,
  dateToApple,
  dayDiff,
  decodeDate,
  fmtDate,
  inRange,
  localDate,
  money,
  startDay,
  uid,
} from './utils/format.js';

export {
  APPLE_EPOCH,
  addDays,
  cents,
  clone,
  dateToApple,
  dayDiff,
  decodeDate,
  fmtDate,
  inRange,
  localDate,
  money,
  startDay,
  uid,
};

export const BUILT_INS = BUILT_IN_CATEGORIES;

/** Default empty vault compatible with the iOS JSON backup schema. */
export const defaults = () => ({
  expenses: [],
  monthlyBudget: 50000,
  cycleStartDay: 1,
  customCategories: [],
  summaryEnabled: false,
  summaryPeriod: 'daily',
  recurringBills: [],
  appThemeMode: 'dark',
  biometricsEnabled: false,
  hapticsEnabled: true,
  soundsEnabled: true,
});

/** Extract the normalized category ID from a transaction record. */
export const categoryId = item =>
  item?.categoryId ||
  (typeof item?.category === 'string' ? item.category : item?.category?.id) ||
  'other';

/** Extract the normalized category ID from a recurring bill record. */
export const billCategoryId = item =>
  typeof item?.category === 'string' ? item.category : item?.category?.id || 'utilities';

/** Return built-in categories merged with user-defined custom categories. */
export function categories(vault) {
  const custom = (vault?.customCategories || []).map(c => ({
    id: c.id,
    name: c.displayName || c.name || c.id,
    icon: c.icon || (/^[-\w.]+$/.test(c.sfSymbol || '') ? 'spark' : c.sfSymbol) || 'spark',
    color: c.colorHex || c.color || '#2b7fff',
    isCustom: true,
  }));
  return [...BUILT_IN_CATEGORIES, ...custom];
}

/** Look up category display metadata by ID, preserving unknown/archived IDs. */
export const category = (vault, id) =>
  categories(vault).find(c => c.id === id) || {
    id,
    name: id,
    icon: 'wallet',
    color: '#7b879e',
    isArchived: true,
  };

/** Serialize a category reference back to the iOS-compatible string or object shape. */
export function vaultCategory(vault, id, existing) {
  const custom = (vault?.customCategories || []).find(item => item.id === id);
  if (custom) {
    return {
      ...(existing && typeof existing === 'object' ? existing : {}),
      id: custom.id,
      displayName: custom.displayName || custom.name || custom.id,
      sfSymbol: custom.sfSymbol || custom.icon || '✦',
      colorHex: custom.colorHex || custom.color || '#2b7fff',
      isCustom: true,
    };
  }
  return existing && typeof existing === 'object' && existing.id === id
    ? existing
    : id || existing || 'other';
}

/** Hydrate raw vault expenses with millisecond timestamps and normalized category IDs. */
export const transactions = vault =>
  (vault?.expenses || []).map(tx => ({
    ...tx,
    dateMs: typeof tx.date === 'number' ? tx.date * 1000 + APPLE_EPOCH : new Date(tx.date).getTime(),
    categoryId: categoryId(tx),
  }));

/** Sum expense amounts strictly in integer minor units to prevent float drift. */
export const outflow = items =>
  items
    .filter(tx => tx.isExpense === true)
    .reduce((sum, tx) => sum + cents(tx.amount), 0) / 100;

/** Sum income/refund amounts strictly in integer minor units. */
export const inflow = items =>
  items
    .filter(tx => tx.isExpense === false)
    .reduce((sum, tx) => sum + cents(tx.amount), 0) / 100;

/**
 * Compute the active billing cycle interval `[start, end)` containing `now`.
 * Cycle start day is clamped to `1..28` so it exists in every calendar month.
 */
export function cycle(vault, now = new Date()) {
  const day = Math.min(28, Math.max(1, Number(vault?.cycleStartDay) || 1));
  let year = now.getFullYear();
  let month = now.getMonth();
  if (now.getDate() < day) {
    month -= 1;
    if (month < 0) {
      month = 11;
      year -= 1;
    }
  }
  return {
    start: new Date(year, month, day),
    end: new Date(year, month + 1, day),
  };
}

/** Resolve a named period horizon (`Today`, `Week`, `Month`, `Quarter`, `Year`, `Custom`) to `[start, end)`. */
export function periodRange(vault, period, start = '', end = '', now = new Date()) {
  const today = startDay(now);
  if (period === 'Today') return [today, addDays(today, 1)];
  if (period === 'Week') {
    const monday = addDays(today, -((today.getDay() + 6) % 7));
    return [monday, addDays(monday, 7)];
  }
  if (period === 'Month') {
    const active = cycle(vault, now);
    return [active.start, active.end];
  }
  if (period === 'Quarter') {
    const qStart = Math.floor(now.getMonth() / 3) * 3;
    return [new Date(now.getFullYear(), qStart, 1), new Date(now.getFullYear(), qStart + 3, 1)];
  }
  if (period === 'Year') {
    return [new Date(now.getFullYear(), 0, 1), new Date(now.getFullYear() + 1, 0, 1)];
  }
  if (period === 'Custom') {
    const a = start ? new Date(`${start}T00:00:00`) : today;
    const b = end ? addDays(new Date(`${end}T00:00:00`), 1) : addDays(today, 1);
    return [a, b <= a ? addDays(a, 1) : b];
  }
  return [today, addDays(today, 1)];
}

/** Compute the immediately preceding comparable interval `[prevStart, prevEnd)`. */
export function previousRange(period, a, b) {
  if (period === 'Today') return [addDays(a, -1), a];
  if (period === 'Week') return [addDays(a, -7), a];
  if (period === 'Month') return [new Date(a.getFullYear(), a.getMonth() - 1, a.getDate()), a];
  if (period === 'Quarter') return [new Date(a.getFullYear(), a.getMonth() - 3, 1), a];
  if (period === 'Year') return [new Date(a.getFullYear() - 1, 0, 1), a];
  return [addDays(a, -dayDiff(a, b)), a];
}

/** Group transactions into chart buckets across the chosen horizon. */
export function chartBuckets(period, a, b, items) {
  const ranges = [];
  if (period === 'Today') {
    for (let hour = 0; hour < 24; hour += 3) {
      ranges.push([
        new Date(a.getFullYear(), a.getMonth(), a.getDate(), hour),
        new Date(a.getFullYear(), a.getMonth(), a.getDate(), hour + 3),
      ]);
    }
  } else if (period === 'Quarter' || period === 'Year') {
    for (let d = new Date(a); d < b; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) {
      ranges.push([new Date(d), new Date(d.getFullYear(), d.getMonth() + 1, 1)]);
    }
  } else {
    const step = period === 'Custom' ? Math.max(1, Math.ceil(dayDiff(a, b) / 31)) : 1;
    for (let d = new Date(a); d < b; d = addDays(d, step)) {
      ranges.push([new Date(d), addDays(d, step)]);
    }
  }
  return ranges.map(([start, end]) => {
    const clippedEnd = end > b ? b : end;
    const bucketItems = items.filter(tx => inRange(tx, start, clippedEnd));
    return {
      a: start,
      b: clippedEnd,
      items: bucketItems,
      amount: outflow(bucketItems),
      income: inflow(bucketItems),
    };
  });
}

/** Compute the next calendar due date for a recurring bill, clamping to month-end. */
export function dueDate(bill, now = new Date()) {
  const year = now.getFullYear();
  let month = now.getMonth();
  const dueDay = Math.max(1, Math.min(31, Number(bill?.dueDay) || 1));
  let due = new Date(year, month, Math.min(dueDay, new Date(year, month + 1, 0).getDate()));
  if (startDay(due) < startDay(now)) {
    month += 1;
    due = new Date(year, month, Math.min(dueDay, new Date(year, month + 1, 0).getDate()));
  }
  return due;
}

/** Validate an imported JSON vault snapshot completely before replacing local data. */
export function validateVault(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('The file must contain a JSON object.');
  }
  const knownKeys = [
    'expenses',
    'monthlyBudget',
    'cycleStartDay',
    'customCategories',
    'summaryEnabled',
    'summaryPeriod',
    'recurringBills',
    'appThemeMode',
    'biometricsEnabled',
    'hapticsEnabled',
    'soundsEnabled',
  ];
  if (!knownKeys.some(key => Object.hasOwn(data, key))) {
    throw new Error('This file does not look like a Well Spent backup.');
  }
  for (const key of ['expenses', 'recurringBills', 'customCategories']) {
    if (data[key] !== undefined && !Array.isArray(data[key])) {
      throw new Error(`${key} must be a list.`);
    }
  }

  const next = { ...defaults(), ...data };

  next.customCategories = (data.customCategories || []).map((c, index) => {
    if (!c || typeof c !== 'object' || Array.isArray(c) || typeof c.id !== 'string' || !c.id.trim()) {
      throw new Error(`Custom category ${index + 1} is missing its ID.`);
    }
    if (c.displayName !== undefined && typeof c.displayName !== 'string') {
      throw new Error(`Custom category ${index + 1} has an invalid name.`);
    }
    return c;
  });

  next.expenses = (data.expenses || []).map((tx, index) => {
    if (!tx || typeof tx !== 'object' || Array.isArray(tx)) {
      throw new Error(`Transaction ${index + 1} is not an object.`);
    }
    if (typeof tx.id !== 'string' || !tx.id.trim()) {
      throw new Error(`Transaction ${index + 1} has no ID.`);
    }
    if (typeof tx.title !== 'string' || !tx.title.trim()) {
      throw new Error(`Transaction “${tx.id}” has no title.`);
    }
    const amount = Number(tx.amount);
    const decoded = decodeDate(tx.date);
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new Error(`Transaction “${tx.title}” has an invalid amount.`);
    }
    if (!Number.isFinite(decoded.date.getTime())) {
      throw new Error(`Transaction “${tx.title}” has an unreadable date.`);
    }
    if (tx.isExpense !== undefined && typeof tx.isExpense !== 'boolean') {
      throw new Error(`Transaction “${tx.title}” has an invalid direction.`);
    }
    if (
      tx.category !== undefined &&
      typeof tx.category !== 'string' &&
      (!tx.category || typeof tx.category !== 'object' || Array.isArray(tx.category) || typeof tx.category.id !== 'string')
    ) {
      throw new Error(`Transaction “${tx.title}” has an invalid category.`);
    }
    if (tx.notes !== undefined && typeof tx.notes !== 'string') {
      throw new Error(`Transaction “${tx.title}” has invalid notes.`);
    }
    if (tx.tags !== undefined && (!Array.isArray(tx.tags) || tx.tags.some(tag => typeof tag !== 'string'))) {
      throw new Error(`Transaction “${tx.title}” has invalid tags.`);
    }
    return {
      ...tx,
      amount,
      date: decoded.appleSeconds,
      isExpense: tx.isExpense !== false,
      notes: tx.notes ?? '',
      tags: tx.tags ?? [],
    };
  });

  next.recurringBills = (data.recurringBills || []).map((bill, index) => {
    if (
      !bill ||
      typeof bill !== 'object' ||
      Array.isArray(bill) ||
      typeof bill.id !== 'string' ||
      !bill.id.trim() ||
      typeof bill.title !== 'string' ||
      !bill.title.trim()
    ) {
      throw new Error(`Bill ${index + 1} is missing its ID or title.`);
    }
    const amount = Number(bill.amount);
    const dueDay = Number(bill.dueDay);
    if (!Number.isFinite(amount) || amount <= 0 || !Number.isInteger(dueDay) || dueDay < 1 || dueDay > 31) {
      throw new Error(`Bill “${bill.title}” has invalid amount or due day.`);
    }
    return { ...bill, amount, dueDay, isPaid: bill.isPaid === true };
  });

  next.monthlyBudget = Number(next.monthlyBudget);
  next.cycleStartDay = Number(next.cycleStartDay);
  if (!Number.isFinite(next.monthlyBudget) || next.monthlyBudget < 0) {
    throw new Error('Budget must be zero or positive.');
  }
  if (!Number.isInteger(next.cycleStartDay) || next.cycleStartDay < 1 || next.cycleStartDay > 28) {
    throw new Error('Cycle start day must be 1–28.');
  }
  if (!['system', 'light', 'dark'].includes(next.appThemeMode) || !['daily', 'monthly'].includes(next.summaryPeriod)) {
    throw new Error('Invalid preference in backup.');
  }
  for (const key of ['summaryEnabled', 'biometricsEnabled', 'hapticsEnabled', 'soundsEnabled']) {
    if (typeof next[key] !== 'boolean') {
      throw new Error(`${key} must be true or false.`);
    }
  }
  return next;
}

/** Serialize the current vault into pretty-printed iOS-compatible JSON. */
export function exportData(vault) {
  const out = {
    ...vault,
    expenses: transactions(vault).map(tx => {
      const { dateMs, categoryId: _cid, originalAppleDate, _categoryChanged, _dateChanged, ...rest } = tx;
      return {
        ...rest,
        date: tx.date,
        category: vaultCategory(vault, categoryId(tx), tx.category),
      };
    }),
    recurringBills: (vault.recurringBills || []).map(bill => ({
      ...bill,
      category: vaultCategory(vault, billCategoryId(bill), bill.category),
    })),
  };
  delete out.summaryTime;
  delete out.summaryDay;
  delete out.pendingCaptures;
  return JSON.stringify(out, null, 2);
}

/** Validate and normalize transaction form data, preventing duplicate `sourceIdentifier` records. */
export function prepareTransaction(vault, form, item = null) {
  const title = String(form.get('title') || '').trim();
  const amount = cents(form.get('amount')) / 100;
  const dateText = String(form.get('date') || '');
  const date = new Date(`${dateText}T12:00:00`);
  const cat = String(form.get('category') || '');

  if (!title || !Number.isFinite(amount) || amount <= 0 || !Number.isFinite(date.getTime()) || localDate(date) !== dateText) {
    throw new Error('Enter a title, valid amount, and date.');
  }
  if (!categories(vault).some(c => c.id === cat) && cat !== categoryId(item || {})) {
    throw new Error('Choose a valid category.');
  }

  const source = String(form.get('sourceIdentifier') || item?.sourceIdentifier || '').trim();
  const duplicate = source && transactions(vault).find(tx => tx.id !== item?.id && tx.sourceIdentifier === source);
  if (duplicate) return { duplicate };

  const candidate = {
    ...(item || {}),
    id: item?.id || uid(),
    title,
    amount,
    category: vaultCategory(vault, cat, item?.category),
    date: item && localDate(item.dateMs) === dateText ? item.date : dateToApple(date),
    isExpense: form.get('direction') !== 'income',
    notes: String(form.get('notes') || '').trim(),
    tags: String(form.get('tags') || '')
      .split(',')
      .map(tag => tag.trim())
      .filter(Boolean),
  };

  for (const key of ['dateMs', 'categoryId', 'originalAppleDate', '_categoryChanged', '_dateChanged']) {
    delete candidate[key];
  }
  if (source) candidate.sourceIdentifier = source;

  return { candidate };
}
