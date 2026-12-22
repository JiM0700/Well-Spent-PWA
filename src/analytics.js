/**
 * Upgraded personal finance analytics engine.
 *
 * All totals use integer minor-unit (`cents`) math to avoid float drift.
 * Focuses on high-signal, non-redundant metrics:
 * - Safe Daily Runway & Today's Remaining Allowance
 * - Like-for-like Elapsed Period Comparison (avoids comparing 22 days vs 31 days)
 * - Burn Rate / Pace Index & Days of Budget Left at current velocity
 * - Savings Rate (income-based) / Budget Retention %
 * - Fixed Bills Commitment Load (% of monthly budget already committed)
 * - Median vs Mean Purchase Skew (outlier detection)
 * - Top Category Concentration & Period-over-Period Category Deltas
 * - Weekend vs Weekday Intensity Multiplier
 * - Current & Best No-Spend Streaks
 */

import { CHART_COLORS as THEME_CHART_COLORS } from './config/theme.js';
import {
  addDays,
  categories,
  category,
  categoryId,
  cents,
  cycle,
  dayDiff,
  inRange,
  inflow,
  localDate,
  outflow,
  startDay,
} from './vault.js';

export const CHART_COLORS = THEME_CHART_COLORS;

/** Compute the statistical median of a numeric array (0 when empty). */
function median(values) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * Summarize transactions inside `[start, end)`.
 * Returns core cash-flow totals plus median/mean skew, outlier share, and no-spend count.
 */
export function summarize(items, start, end, now = new Date()) {
  const expenses = items.filter(t => t.isExpense === true);
  const spent = outflow(items);
  const income = inflow(items);
  const elapsedEnd = new Date(
    Math.max(start.getTime(), Math.min(end.getTime(), addDays(startDay(now), 1).getTime()))
  );
  const elapsedDays = Math.max(0, dayDiff(start, elapsedEnd));
  const elapsedExpenses = expenses.filter(t => inRange(t, start, elapsedEnd));
  const activeDays = new Set(elapsedExpenses.map(t => localDate(t.dateMs)));
  const recorded = outflow(elapsedExpenses);
  const amounts = expenses.map(t => Number(t.amount));
  const largest = amounts.length ? Math.max(...amounts) : 0;
  const average = expenses.length ? spent / expenses.length : 0;
  const medianExpense = median(amounts);
  const savingsRate = income > 0 ? ((income - spent) / income) * 100 : null;
  const noSpendDays = Math.max(0, elapsedDays - activeDays.size);
  const noSpendRate = elapsedDays > 0 ? (noSpendDays / elapsedDays) * 100 : 0;

  return {
    spent,
    income,
    net: income - spent,
    count: items.length,
    expenseCount: expenses.length,
    average,
    median: medianExpense,
    skewRatio: medianExpense > 0 ? average / medianExpense : 1,
    dailyAverage: elapsedDays ? recorded / elapsedDays : 0,
    largest,
    largestShare: spent > 0 ? (largest / spent) * 100 : 0,
    noSpendDays,
    noSpendRate,
    elapsedDays,
    savingsRate,
  };
}

/**
 * Fair like-for-like comparison against the previous period.
 * When comparing an active in-progress period, compares the same elapsed day count
 * rather than unfairly pitting a partial month against a full previous month.
 */
export function comparePeriods(allItems, currentStart, currentEnd, prevStart, prevEnd, now = new Date()) {
  const todayEnd = addDays(startDay(now), 1);
  const isOngoing = currentStart < todayEnd && currentEnd > todayEnd;
  const elapsedMs = isOngoing
    ? Math.max(86400000, Math.min(todayEnd.getTime(), currentEnd.getTime()) - currentStart.getTime())
    : currentEnd.getTime() - currentStart.getTime();

  const currentItems = allItems.filter(t => inRange(t, currentStart, currentEnd));
  const currentElapsed = isOngoing
    ? currentItems.filter(t => t.dateMs < Math.min(todayEnd.getTime(), currentEnd.getTime()))
    : currentItems;

  const comparablePrevEnd = new Date(Math.min(prevEnd.getTime(), prevStart.getTime() + elapsedMs));
  const prevItems = allItems.filter(t => inRange(t, prevStart, comparablePrevEnd));

  const currentSpent = outflow(currentElapsed);
  const previousSpent = outflow(prevItems);
  const delta = currentSpent - previousSpent;
  const deltaPct = previousSpent > 0 ? (delta / previousSpent) * 100 : null;

  return {
    currentSpent,
    previousSpent,
    delta,
    deltaPct,
    isOngoing,
    comparableDays: Math.max(1, dayDiff(prevStart, comparablePrevEnd)),
  };
}

/** Category totals sorted descending by spend, preserving custom/archived categories. */
export function categoryTotals(vault, items) {
  const totals = new Map();
  for (const t of items) {
    if (t.isExpense === true) {
      const id = categoryId(t);
      totals.set(id, (totals.get(id) || 0) + cents(t.amount));
    }
  }
  const known = categories(vault);
  return [...totals]
    .map(([id, amount]) => {
      const found = known.findIndex(c => c.id === id);
      const index = found < 0 ? [...id].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) : found;
      const info = category(vault, id);
      const custom = (vault.customCategories || []).some(c => c.id === id);
      return {
        ...info,
        amount: amount / 100,
        color: custom && /^#[0-9a-f]{6}$/i.test(info.color) ? info.color : CHART_COLORS[index % CHART_COLORS.length],
      };
    })
    .sort((a, b) => b.amount - a.amount);
}

/** Compute period-over-period category spending shifts to highlight biggest movers. */
export function categoryDeltas(vault, currentItems, previousItems) {
  const currMap = new Map(categoryTotals(vault, currentItems).map(c => [c.id, c]));
  const prevMap = new Map(categoryTotals(vault, previousItems).map(c => [c.id, c]));
  const ids = new Set([...currMap.keys(), ...prevMap.keys()]);

  return [...ids]
    .map(id => {
      const curr = currMap.get(id)?.amount || 0;
      const prev = prevMap.get(id)?.amount || 0;
      const info = currMap.get(id) || prevMap.get(id);
      const delta = curr - prev;
      return {
        id,
        name: info.name,
        color: info.color,
        current: curr,
        previous: prev,
        delta,
        deltaPct: prev > 0 ? (delta / prev) * 100 : null,
      };
    })
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
}

/**
 * Full cycle budget diagnostics including Safe Daily Runway, Today's Leftover,
 * Burn Rate (pace index), Projected Cycle-End Spend, Fixed Bills Load, and Runway Days.
 */
export function budgetStats(vault, items, now = new Date()) {
  const { start, end } = cycle(vault, now);
  const today = startDay(now);
  const elapsedEnd = addDays(today, 1);
  const days = dayDiff(start, end);
  const elapsed = Math.max(1, Math.min(days, dayDiff(start, elapsedEnd)));
  const remainingDays = Math.max(1, dayDiff(today, end));
  const budgetAmount = Number(vault.monthlyBudget) || 0;

  const cycleItems = items.filter(t => inRange(t, start, end));
  const spent = outflow(cycleItems);
  const recorded = outflow(cycleItems.filter(t => t.dateMs < elapsedEnd.getTime()));
  const todaySpent = outflow(cycleItems.filter(t => inRange(t, today, elapsedEnd)));
  const remaining = budgetAmount - spent;

  const hasExpenses = cycleItems.some(t => t.isExpense === true && t.dateMs < elapsedEnd.getTime());
  const dailyAverage = recorded / elapsed;
  const forecast = hasExpenses ? dailyAverage * days : null;

  // Safe daily runway follows the spec: remaining budget before today spread over remaining days (incl. today).
  const safeDailyBudget = Math.max(0, budgetAmount - (recorded - todaySpent)) / remainingDays;
  const todayRemaining = Math.max(0, safeDailyBudget - todaySpent);
  const allowance = Math.max(0, remaining) / remainingDays;

  // Pace index: 1.0 = spending exactly on schedule, > 1.0 = burning faster than planned.
  const expectedToDate = budgetAmount > 0 ? (budgetAmount * elapsed) / days : 0;
  const paceIndex = expectedToDate > 0 ? recorded / expectedToDate : 0;

  // How many days the remaining budget will last at current burn rate.
  const runwayDays = dailyAverage > 0 ? Math.max(0, remaining) / dailyAverage : null;

  // Fixed monthly bills committed against the budget.
  const bills = vault.recurringBills || [];
  const billsTotal = bills.reduce((s, b) => s + cents(b.amount), 0) / 100;
  const billsUnpaid = bills.filter(b => !b.isPaid).reduce((s, b) => s + cents(b.amount), 0) / 100;
  const billsShare = budgetAmount > 0 ? (billsTotal / budgetAmount) * 100 : 0;
  const freeBudget = Math.max(0, remaining - billsUnpaid);

  return {
    start,
    end,
    days,
    elapsed,
    spent,
    recorded,
    todaySpent,
    remaining,
    remainingDays,
    allowance,
    safeDailyBudget,
    todayRemaining,
    dailyAverage,
    forecast,
    projectedDelta: forecast !== null && budgetAmount > 0 ? forecast - budgetAmount : null,
    expectedToDate,
    paceIndex,
    runwayDays,
    used: budgetAmount > 0 ? spent / budgetAmount : 0,
    billsTotal,
    billsUnpaid,
    billsShare,
    freeBudget,
    pace: Array.from({ length: days }, (_, i) => {
      const date = addDays(start, i);
      const next = addDays(date, 1);
      return {
        date,
        actual: date <= today ? outflow(cycleItems.filter(t => t.dateMs < next.getTime())) : null,
        target: (budgetAmount * (i + 1)) / days,
      };
    }),
  };
}

/** Average daily spending split across Mon–Sun up to today. */
export function weekdayTotals(items, start, end, now = new Date()) {
  const counts = Array(7).fill(0);
  const totals = Array(7).fill(0);
  const cap = new Date(Math.min(end.getTime(), addDays(startDay(now), 1).getTime()));
  for (let d = new Date(start); d < cap; d = addDays(d, 1)) {
    counts[(d.getDay() + 6) % 7] += 1;
  }
  for (const t of items) {
    if (t.isExpense === true && inRange(t, start, cap)) {
      totals[(new Date(t.dateMs).getDay() + 6) % 7] += cents(t.amount);
    }
  }
  return ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((label, i) => ({
    label,
    total: totals[i] / 100,
    amount: counts[i] ? totals[i] / 100 / counts[i] : 0,
    count: counts[i],
  }));
}

/** Compare weekend (Sat–Sun) vs weekday (Mon–Fri) average daily spending. */
export function weekendSplit(weekdays) {
  const weekdayList = weekdays.slice(0, 5);
  const weekendList = weekdays.slice(5, 7);
  const wdDays = weekdayList.reduce((s, d) => s + d.count, 0);
  const weDays = weekendList.reduce((s, d) => s + d.count, 0);
  const wdTotal = weekdayList.reduce((s, d) => s + cents(d.total), 0) / 100;
  const weTotal = weekendList.reduce((s, d) => s + cents(d.total), 0) / 100;
  const weekdayAvg = wdDays ? wdTotal / wdDays : 0;
  const weekendAvg = weDays ? weTotal / weDays : 0;
  const multiplier = weekdayAvg > 0 ? weekendAvg / weekdayAvg : 0;
  return { weekdayAvg, weekendAvg, multiplier };
}

/** 12-week daily spending series ending today. */
export function activityDays(items, now = new Date()) {
  const end = addDays(startDay(now), 1);
  const start = addDays(end, -84);
  const totals = new Map();
  for (const t of items) {
    if (t.isExpense === true && inRange(t, start, end)) {
      const key = localDate(t.dateMs);
      totals.set(key, (totals.get(key) || 0) + cents(t.amount));
    }
  }
  return Array.from({ length: 84 }, (_, i) => {
    const date = addDays(start, i);
    return { date, amount: (totals.get(localDate(date)) || 0) / 100 };
  });
}

/** Compute current and best consecutive no-spend streaks from an `activityDays` array. */
export function noSpendStreaks(days) {
  let best = 0;
  let running = 0;
  let peak = { date: null, amount: 0 };

  for (const d of days) {
    if (d.amount === 0) {
      running += 1;
      if (running > best) best = running;
    } else {
      running = 0;
      if (d.amount > peak.amount) peak = d;
    }
  }

  let current = 0;
  for (let i = days.length - 1; i >= 0; i -= 1) {
    if (days[i].amount === 0) current += 1;
    else break;
  }

  return { current, best, peak };
}

/** Calculate spending concentration from sorted category totals (top 1 and top 3 shares). */
export function concentrationStats(totals, totalSpent) {
  if (!totals.length || totalSpent <= 0) {
    return { topName: '—', topShare: 0, topColor: CHART_COLORS[0], top3Share: 0 };
  }
  const top = totals[0];
  const top3Sum = totals.slice(0, 3).reduce((s, c) => s + cents(c.amount), 0) / 100;
  return {
    topName: top.name,
    topShare: (top.amount / totalSpent) * 100,
    topColor: top.color,
    top3Share: (top3Sum / totalSpent) * 100,
  };
}
