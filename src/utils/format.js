/**
 * Formatting, decimal-safe math, and local-calendar date utilities.
 *
 * All period boundaries use local midnight half-open ranges `[start, end)`
 * so boundary timestamps are never double-counted.
 */

import { LOCALE_CONFIG } from '../config/theme.js';

/** Milliseconds between Unix epoch (1970-01-01) and Apple Cocoa epoch (2001-01-01). */
export const APPLE_EPOCH = 978307200000;

/** Convert a decimal currency amount into integer minor units (paise/cents). */
export const cents = value => Math.round((Number(value) || 0) * 100);

/** Format a number as localized currency (e.g. `₹1,250.5`). */
export function money(value, { signed = false, maximumFractionDigits = LOCALE_CONFIG.maxFractionDigits } = {}) {
  const num = Number(value) || 0;
  const formatted = `${LOCALE_CONFIG.currencySymbol}${Math.abs(num).toLocaleString(LOCALE_CONFIG.locale, {
    maximumFractionDigits,
  })}`;
  if (signed) return num < 0 ? `−${formatted}` : num > 0 ? `+${formatted}` : formatted;
  return num < 0 ? `−${formatted}` : formatted;
}

/** Compact currency formatting for dense chart axis scales (e.g. `₹12.5k`, `₹1.2L`). */
export function compactMoney(value) {
  const abs = Math.abs(Number(value) || 0);
  const sign = Number(value) < 0 ? '−' : '';
  if (abs >= 10000000) return `${sign}${LOCALE_CONFIG.currencySymbol}${(abs / 10000000).toFixed(abs % 10000000 ? 1 : 0)}Cr`;
  if (abs >= 100000) return `${sign}${LOCALE_CONFIG.currencySymbol}${(abs / 100000).toFixed(abs % 100000 ? 1 : 0)}L`;
  if (abs >= 1000) return `${sign}${LOCALE_CONFIG.currencySymbol}${(abs / 1000).toFixed(abs >= 10000 ? 0 : 1)}k`;
  return `${sign}${LOCALE_CONFIG.currencySymbol}${Math.round(abs)}`;
}

/** Format a numeric percentage cleanly with optional sign. */
export function pct(value, { signed = false, digits = 0 } = {}) {
  const num = Number(value) || 0;
  const text = `${Math.abs(num).toFixed(digits)}%`;
  if (signed) return num > 0 ? `+${text}` : num < 0 ? `−${text}` : text;
  return num < 0 ? `−${text}` : text;
}

/** Generate a stable UUID for transactions, bills, and custom categories. */
export const uid = () =>
  globalThis.crypto?.randomUUID?.() || `ws-${Date.now()}-${Math.random().toString(36).slice(2)}`;

/** Deep-clone plain JSON-serializable objects safely. */
export const clone = value => JSON.parse(JSON.stringify(value));

/** Format a date as local `YYYY-MM-DD`. */
export function localDate(value) {
  const d = new Date(value);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Format a timestamp using the configured locale. */
export const fmtDate = (ms, options = { month: 'short', day: 'numeric' }) =>
  new Intl.DateTimeFormat(LOCALE_CONFIG.locale, options).format(new Date(ms));

/** Convert a JS Date or timestamp into Apple Cocoa reference seconds. */
export const dateToApple = value => (new Date(value).getTime() - APPLE_EPOCH) / 1000;

/** Decode an Apple-epoch second value or ISO string into both JS Date and Apple seconds. */
export function decodeDate(value) {
  const normalized =
    typeof value === 'string' && value.trim() && !Number.isNaN(Number(value))
      ? Number(value)
      : value;
  const date =
    typeof normalized === 'number'
      ? new Date(normalized * 1000 + APPLE_EPOCH)
      : new Date(normalized);
  return {
    date,
    appleSeconds: typeof normalized === 'number' ? normalized : dateToApple(date),
  };
}

/** Truncate a date to local midnight `00:00:00.000`. */
export const startDay = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());

/** Add calendar days in local time without DST drift. */
export const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

/** Whole-day calendar difference `b - a` using UTC midnights to ignore DST transitions. */
export const dayDiff = (a, b) =>
  Math.round(
    (Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) -
      Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) /
      86400000
  );

/** Check whether a transaction falls inside the half-open interval `[a, b)`. */
export const inRange = (tx, a, b) => tx.dateMs >= a.getTime() && tx.dateMs < b.getTime();
