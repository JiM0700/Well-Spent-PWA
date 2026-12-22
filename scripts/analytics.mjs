import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  activityDays,
  budgetStats,
  categoryDeltas,
  categoryTotals,
  comparePeriods,
  concentrationStats,
  noSpendStreaks,
  summarize,
  weekdayTotals,
  weekendSplit,
} from '../src/analytics.js';
import { dateToApple, defaults, transactions } from '../src/vault.js';

const expense = (id, amount, day, extra = {}) => ({
  id,
  title: id,
  amount,
  date: dateToApple(new Date(2026, 9, day, 12)),
  category: 'food',
  isExpense: true,
  ...extra,
});
const start = new Date(2026, 9, 1);
const end = new Date(2026, 10, 1);
const now = new Date(2026, 9, 20, 15);

test('metrics separate income and expenses and compute median skew and savings rate', () => {
  const items = transactions({
    ...defaults(),
    expenses: [
      expense('a', 100.1, 1),
      expense('b', 200.2, 1),
      expense('c', 900, 2),
      expense('income', 2000, 3, { isExpense: false }),
    ],
  });
  const stats = summarize(items, start, end, now);
  assert.equal(stats.spent, 1200.3);
  assert.equal(stats.income, 2000);
  assert.equal(stats.net, 799.7);
  assert.equal(stats.noSpendDays, 18);
  assert.equal(stats.elapsedDays, 20);
  assert.equal(stats.expenseCount, 3);
  assert.equal(stats.median, 200.2);
  assert.equal(stats.largest, 900);
  assert.ok(stats.skewRatio > 1.9);
  assert.ok(Math.abs(stats.savingsRate - 39.985) < 0.01);
});

test('budget stats calculate safe daily runway, pace index, forecast, and fixed bills load', () => {
  const vault = {
    ...defaults(),
    monthlyBudget: 1000,
    cycleStartDay: 15,
    recurringBills: [
      { id: 'b1', title: 'Internet', amount: 400, dueDay: 22, isPaid: false },
    ],
    expenses: [
      expense('a', 100, 15),
      expense('b', 200, 20),
      expense('future', 900, 25),
      expense('income', 500, 16, { isExpense: false }),
    ],
  };
  const before = structuredClone(vault);
  const budget = budgetStats(vault, transactions(vault), now);
  assert.equal(budget.spent, 1200);
  assert.equal(budget.remaining, -200);
  assert.equal(budget.elapsed, 6);
  assert.equal(budget.days, 31);
  assert.equal(budget.forecast, 1550);
  assert.equal(budget.allowance, 0);
  assert.equal(budget.billsTotal, 400);
  assert.equal(budget.billsUnpaid, 400);
  assert.equal(budget.billsShare, 40);
  assert.ok(budget.safeDailyBudget > 0);
  assert.ok(budget.paceIndex > 1);
  assert.equal(budget.pace[5].actual, 300);
  assert.equal(budget.pace[6].actual, null);
  assert.deepEqual(vault, before);
  assert.equal(budgetStats(defaults(), [], now).forecast, null);
  assert.equal(budgetStats({ ...defaults(), monthlyBudget: 0 }, [], now).used, 0);
});

test('category analytics retain unknown/custom categories and compute deltas and concentration', () => {
  const vault = {
    ...defaults(),
    customCategories: [{ id: 'custom', displayName: 'Pets', colorHex: '#123456' }],
    expenses: [
      expense('a', 200, 1, { category: 'archived' }),
      expense('b', 100, 1, { category: 'custom' }),
      expense('c', 50, 2, { isExpense: false }),
    ],
  };
  const tx = transactions(vault);
  const totals = categoryTotals(vault, tx);
  assert.equal(totals.length, 2);
  assert.equal(totals[0].id, 'archived');
  assert.equal(totals[0].amount, 200);
  assert.equal(totals[1].name, 'Pets');
  assert.equal(totals[1].color, '#123456');

  const conc = concentrationStats(totals, 300);
  assert.equal(conc.topName, 'archived');
  assert.ok(Math.abs(conc.topShare - 66.666) < 0.05);
  assert.equal(conc.top3Share, 100);

  const deltas = categoryDeltas(vault, tx, []);
  assert.equal(deltas[0].id, 'archived');
  assert.equal(deltas[0].delta, 200);
});

test('comparePeriods uses like-for-like elapsed days for ongoing periods', () => {
  const items = transactions({
    ...defaults(),
    expenses: [
      { id: 'prev-early', title: 'Early', amount: 300, date: dateToApple(new Date(2026, 8, 5, 12)), category: 'food', isExpense: true },
      { id: 'prev-late', title: 'Late', amount: 900, date: dateToApple(new Date(2026, 8, 28, 12)), category: 'food', isExpense: true },
      { id: 'curr', title: 'Curr', amount: 450, date: dateToApple(new Date(2026, 9, 10, 12)), category: 'food', isExpense: true },
    ],
  });
  const comp = comparePeriods(items, new Date(2026, 9, 1), new Date(2026, 10, 1), new Date(2026, 8, 1), new Date(2026, 9, 1), now);
  assert.equal(comp.currentSpent, 450);
  assert.equal(comp.previousSpent, 300);
  assert.equal(comp.delta, 150);
  assert.equal(comp.deltaPct, 50);
  assert.equal(comp.comparableDays, 20);
});

test('weekday averages, weekend split, calendars, and no-spend streaks are accurate', () => {
  const items = transactions({ ...defaults(), expenses: [expense('a', 60, 5), expense('we', 120, 10)] });
  const days = weekdayTotals(items, new Date(2026, 9, 5), new Date(2026, 9, 19), now);
  assert.equal(days[0].label, 'Mon');
  assert.equal(days[0].count, 2);
  assert.equal(days[0].amount, 30);

  const split = weekendSplit(days);
  assert.equal(split.weekdayAvg, 6);
  assert.equal(split.weekendAvg, 30);
  assert.equal(split.multiplier, 5);

  const activity = activityDays(items, now);
  assert.equal(activity.length, 84);
  assert.equal(activity.at(-1).date.getDate(), 20);
  assert.equal(activity.reduce((s, d) => s + d.amount, 0), 180);

  const streaks = noSpendStreaks(activity);
  assert.equal(streaks.current, 10);
  assert.equal(streaks.peak.amount, 120);
  assert.ok(streaks.best >= 10);
});
