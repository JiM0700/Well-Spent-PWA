/**
 * Primary analytical screens:
 * - Overview: forward-looking financial cockpit (Safe Daily Runway, Burn Rate Pace,
 *   Savings Rate / Budget Retention, Fixed Bills Load, Fair Elapsed Delta).
 * - Insights: deep non-redundant diagnostics (Median vs Mean Skew, Top Category
 *   Concentration, Weekend Intensity, Largest Outlier, Category Movers, Streaks).
 */

import React, { useEffect, useState } from 'react';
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
} from './analytics.js';
import { pct } from './utils/format.js';
import {
  addDays,
  chartBuckets,
  dayDiff,
  dueDate,
  fmtDate,
  inRange,
  localDate,
  money,
  periodRange,
  previousRange,
} from './vault.js';
import {
  ActivityChart,
  BudgetPaceChart,
  BudgetRing,
  CashFlowChart,
  CategoryChart,
  WeekdayChart,
} from './Charts.jsx';
import Icon from './Icons.jsx';
import { AeroProgress, KpiCard, Segmented } from './UI.jsx';

export const Stat = KpiCard;

function PanelHead({ eyebrow, title, children }) {
  return (
    <div className="panel-head">
      <div>
        {eyebrow && <span className="card-eyebrow">{eyebrow}</span>}
        <h2>{title}</h2>
      </div>
      {children}
    </div>
  );
}

/** Overview Control Cockpit */
export function Overview({
  vault,
  all,
  horizon,
  Heading,
  TransactionList,
  SpendingChart,
  upcoming,
  onAdd,
  onSearch,
  onEdit,
  onDelete,
  onBills,
  onTrends,
  onBudget,
}) {
  const [categoryFilter, setCategoryFilter] = useState('all');

  const range = periodRange(vault, horizon);
  const prevRange = previousRange(horizon, ...range);
  const items = all.filter(t => inRange(t, ...range));

  const stats = summarize(items, ...range);
  const comp = comparePeriods(all, range[0], range[1], prevRange[0], prevRange[1]);
  const budget = budgetStats(vault, all);
  const totals = categoryTotals(vault, items);
  const buckets = chartBuckets(horizon, ...range, items);
  const activity = (categoryFilter === 'all' ? all : items.filter(t => t.categoryId === categoryFilter)).slice(0, 6);

  const dueLabel = bill => {
    const days = dayDiff(new Date(), dueDate(bill));
    return days <= 0 ? 'Due today' : days === 1 ? 'Tomorrow' : `In ${days}d`;
  };

  const paceBadge = !vault.monthlyBudget
    ? { label: 'Open limit', tone: 'accent' }
    : budget.paceIndex > 1.1
      ? { label: `${budget.paceIndex.toFixed(2)}× fast`, tone: 'coral' }
      : budget.paceIndex >= 0.9
        ? { label: `${budget.paceIndex.toFixed(2)}× on pace`, tone: 'amber' }
        : { label: `${budget.paceIndex.toFixed(2)}× under`, tone: 'mint' };

  const budgetBarColor =
    budget.used > 1 ? 'var(--coral)' : budget.used >= 0.8 ? 'var(--amber)' : 'var(--mint)';

  const runwayDisplay = !vault.monthlyBudget
    ? money(stats.dailyAverage)
    : money(budget.safeDailyBudget);

  const runwayNote = !vault.monthlyBudget
    ? 'Avg daily spend (no limit set)'
    : `Today left: ${money(budget.todayRemaining)}`;

  const savingsDisplay =
    stats.savingsRate !== null
      ? pct(stats.savingsRate)
      : vault.monthlyBudget > 0
        ? pct(Math.max(0, 100 - budget.used * 100))
        : '—';

  const savingsNote =
    stats.savingsRate !== null
      ? `Net ${money(stats.net, { signed: true })} this period`
      : vault.monthlyBudget > 0
        ? 'Cycle budget retained'
        : 'Log income for savings rate';

  const fixedDisplay =
    vault.monthlyBudget > 0 ? pct(budget.billsShare) : money(budget.billsTotal);

  const fixedNote =
    budget.billsUnpaid > 0
      ? `${money(budget.billsUnpaid)} unpaid · ${money(budget.freeBudget)} free`
      : `${(vault.recurringBills || []).length} ${(vault.recurringBills || []).length === 1 ? 'bill' : 'bills'} · ${money(budget.billsTotal)}/mo`;

  const runwayDaysText = !vault.monthlyBudget
    ? 'Unlimited'
    : budget.runwayDays === null
      ? `${budget.remainingDays}d left`
      : budget.runwayDays >= budget.remainingDays
        ? 'Lasts cycle'
        : `${Math.floor(budget.runwayDays)}d at burn`;

  return (
    <>
      <Heading
        kicker="Overview · Control Cockpit"
        title="Your money, at a glance."
        description="Forward-looking pacing, safe daily runway, and real-time cash commitments."
      >
        <button type="button" className="button secondary" onClick={onSearch}>
          <Icon name="activity" size={16} />
          Ledger
        </button>
        <button type="button" className="button" onClick={onAdd}>
          <Icon name="plus" size={17} />
          Add transaction
        </button>
      </Heading>

      {!all.length && (
        <div className="welcome-strip">
          <span className="kpi-icon">
            <Icon name="spark" size={18} />
          </span>
          <div>
            <strong>Ready for takeoff</strong>
            <span>Log your first expense or income to activate live pacing and runway telemetry.</span>
          </div>
          <button type="button" className="text-button" onClick={onAdd}>
            Add entry <Icon name="arrow" size={15} />
          </button>
        </div>
      )}

      {/* Primary Hero Row */}
      <div className="hero-grid">
        <section className="panel hero-panel">
          <div className="hero-top">
            <div>
              <span className="card-eyebrow">Total spent · {horizon}</span>
              <strong className="hero-amount">{money(stats.spent)}</strong>
              <div className="delta-row">
                <span className={`pill-badge ${comp.delta > 0 ? 'coral' : comp.delta < 0 ? 'mint' : ''}`}>
                  {comp.delta !== 0 && <Icon name={comp.delta > 0 ? 'up' : 'down'} size={12} />}
                  {comp.deltaPct !== null ? pct(Math.abs(comp.deltaPct)) : money(Math.abs(comp.delta))}
                  {' '}
                  {comp.delta === 0 ? 'flat' : comp.delta > 0 ? 'higher' : 'lower'}
                </span>
                <span className="muted">
                  vs first {comp.comparableDays}d of prior period ({money(comp.previousSpent)})
                </span>
              </div>
            </div>
            <span className="pill-badge">
              <Icon name="calendar" size={13} />
              {fmtDate(range[0])}
              {horizon !== 'Today' ? ` – ${fmtDate(addDays(range[1], -1))}` : ''}
            </span>
          </div>

          <SpendingChart buckets={buckets} selectionIndex={null} onSelect={idx => onTrends(horizon, idx)} />

          <div className="hero-footer">
            <span>{stats.expenseCount} expense {stats.expenseCount === 1 ? 'entry' : 'entries'} · Income {money(stats.income)}</span>
            <button type="button" className="text-button" onClick={() => onTrends(horizon, null)}>
              Open diagnostics <Icon name="arrow" size={14} />
            </button>
          </div>
        </section>

        <section className="panel budget-card">
          <PanelHead eyebrow="Cycle envelope" title="Monthly budget">
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span className={`pill-badge ${paceBadge.tone}`}>{paceBadge.label}</span>
              <button type="button" className="subtle-icon" onClick={onBudget} aria-label="Edit budget">
                <Icon name="edit" size={15} />
              </button>
            </div>
          </PanelHead>

          <div className="budget-body">
            <BudgetRing used={budget.used} budget={vault.monthlyBudget} />
            <div>
              <span className="card-eyebrow">
                {!vault.monthlyBudget ? 'Spent this cycle' : budget.remaining < 0 ? 'Over budget' : 'Remaining'}
              </span>
              <strong className={`budget-remaining ${vault.monthlyBudget > 0 && budget.remaining < 0 ? 'negative' : ''}`}>
                {money(vault.monthlyBudget ? Math.abs(budget.remaining) : budget.spent)}
              </strong>
              <span className="muted">
                {vault.monthlyBudget ? `of ${money(vault.monthlyBudget)} limit` : 'Set a limit in Settings'}
              </span>
            </div>
          </div>

          {vault.monthlyBudget > 0 && (
            <div style={{ marginBottom: 14 }}>
              <AeroProgress
                value={budget.spent}
                max={vault.monthlyBudget}
                color={budgetBarColor}
                label="Monthly budget usage"
              />
            </div>
          )}

          <div className="budget-kv-list">
            <div className="budget-kv">
              <span>Forecast cycle-end</span>
              <strong>{budget.forecast === null ? '—' : money(budget.forecast)}</strong>
            </div>
            <div className="budget-kv">
              <span>Budget runway</span>
              <strong>{runwayDaysText}</strong>
            </div>
            <div className="budget-kv">
              <span>Cycle window</span>
              <strong>{fmtDate(budget.start)} – {fmtDate(addDays(budget.end, -1))}</strong>
            </div>
          </div>
        </section>
      </div>

      {/* High-Signal Non-Redundant Cockpit KPIs */}
      <div className="kpi-grid">
        <KpiCard label="Safe daily runway" value={runwayDisplay} note={runwayNote} icon="clock" tone="accent" />
        <KpiCard
          label="Burn pace index"
          value={vault.monthlyBudget > 0 ? `${budget.paceIndex.toFixed(2)}×` : '—'}
          note={vault.monthlyBudget > 0 ? `Expected ${money(budget.expectedToDate)} to date` : 'Set budget to track pace'}
          icon="gauge"
          tone={budget.paceIndex > 1.1 ? 'coral' : budget.paceIndex >= 0.9 ? 'amber' : 'mint'}
        />
        <KpiCard
          label={stats.savingsRate !== null ? 'Savings rate' : 'Budget retained'}
          value={savingsDisplay}
          note={savingsNote}
          icon="percent"
          tone="mint"
        />
        <KpiCard
          label="Fixed bills load"
          value={fixedDisplay}
          note={fixedNote}
          icon="layers"
          tone="iris"
        />
      </div>

      {/* Detail Split: Recent Ledger + Category Mix */}
      <div className="two-col-grid">
        <section className="panel">
          <PanelHead eyebrow="Ledger feed" title={categoryFilter === 'all' ? 'Recent activity' : 'Filtered category'}>
            <button
              type="button"
              className="text-button"
              onClick={categoryFilter === 'all' ? onSearch : () => setCategoryFilter('all')}
            >
              {categoryFilter === 'all' ? 'View all' : 'Clear filter'}
              <Icon name="arrow" size={14} />
            </button>
          </PanelHead>
          <TransactionList
            vault={vault}
            items={activity}
            onEdit={onEdit}
            onDelete={onDelete}
            empty="Add a transaction to populate your feed."
          />
        </section>

        <div style={{ display: 'grid', gap: 16, alignContent: 'start' }}>
          <section className="panel">
            <PanelHead eyebrow="Where money flows" title="Spending mix">
              <span className="pill-badge">{horizon}</span>
            </PanelHead>
            <CategoryChart totals={totals} total={stats.spent} selected={categoryFilter} onSelect={setCategoryFilter} />
          </section>

          <section className="panel">
            <PanelHead eyebrow="Due within 7 days" title="Upcoming bills">
              <button type="button" className="text-button" onClick={onBills}>
                All bills <Icon name="arrow" size={14} />
              </button>
            </PanelHead>
            {upcoming.length ? (
              upcoming.slice(0, 3).map(bill => (
                <button type="button" className="upcoming-row" key={bill.id} onClick={onBills}>
                  <span className="bill-date">
                    <small>{fmtDate(dueDate(bill), { month: 'short' })}</small>
                    <strong>{fmtDate(dueDate(bill), { day: 'numeric' })}</strong>
                  </span>
                  <span className="upcoming-info">
                    <strong>{bill.title}</strong>
                    <small>
                      {fmtDate(dueDate(bill), { weekday: 'short' })}
                      <span className="pill-badge amber" style={{ padding: '1px 7px', fontSize: 10 }}>
                        {dueLabel(bill)}
                      </span>
                    </small>
                  </span>
                  <strong>{money(bill.amount)}</strong>
                  <Icon name="chevron" size={15} />
                </button>
              ))
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '8px 0' }}>
                <span className="kpi-icon" style={{ '--tone-soft': 'var(--mint-soft)', '--tone-color': 'var(--mint)' }}>
                  <Icon name="check" size={17} />
                </span>
                <div>
                  <strong style={{ fontSize: 13 }}>All clear ahead</strong>
                  <div className="muted">No unpaid bills due in the next 7 days.</div>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </>
  );
}

/** Deep Diagnostic Insights View (Zero Redundancy with Overview KPIs) */
export function Insights({
  vault,
  all,
  period,
  setPeriod,
  start,
  setStart,
  end,
  setEnd,
  trendCat,
  setTrendCat,
  chartIndex,
  setChartIndex,
  Heading,
  TransactionList,
  SpendingChart,
  onEdit,
  onDelete,
}) {
  const [ledgerLimit, setLedgerLimit] = useState(8);
  useEffect(() => setLedgerLimit(8), [period, start, end, trendCat, chartIndex]);

  const range = periodRange(vault, period, start, end);
  const prevRange = previousRange(period, ...range);
  const items = all.filter(t => inRange(t, ...range));
  const prevItems = all.filter(t => inRange(t, ...prevRange));

  const stats = summarize(items, ...range);
  const totals = categoryTotals(vault, items);
  const deltas = categoryDeltas(vault, items, prevItems);
  const conc = concentrationStats(totals, stats.spent);
  const weekdays = weekdayTotals(items, ...range);
  const split = weekendSplit(weekdays);
  const calendar = activityDays(all);
  const streaks = noSpendStreaks(calendar);
  const buckets = chartBuckets(period, ...range, items);
  const bucket = chartIndex === null ? null : buckets[chartIndex];
  const ledger = (bucket ? bucket.items : items).filter(t => trendCat === 'all' || t.categoryId === trendCat);
  const budget = budgetStats(vault, all);

  const choosePeriod = next => {
    setPeriod(next);
    setChartIndex(null);
    setTrendCat('all');
    if (next === 'Custom' && !start) {
      setStart(localDate(addDays(new Date(), -29)));
      setEnd(localDate(new Date()));
    }
  };

  return (
    <>
      <Heading
        kicker="Insights · Diagnostic Lab"
        title="Patterns behind the spending."
        description="Skew, concentration, weekend intensity, streaks, and category shifts."
      />

      <div className="insights-toolbar">
        <Segmented
          label="Insights period"
          options={['Today', 'Week', 'Month', 'Quarter', 'Year', 'Custom']}
          value={period}
          onChange={choosePeriod}
        />
        <span className="pill-badge">
          {fmtDate(range[0], { month: 'short', day: 'numeric', year: 'numeric' })} –{' '}
          {fmtDate(addDays(range[1], -1), { month: 'short', day: 'numeric', year: 'numeric' })}
        </span>
      </div>

      {period === 'Custom' && (
        <div className="range-row">
          <label>
            From
            <input
              className="input"
              aria-label="Start date"
              type="date"
              max={end || undefined}
              value={start}
              onChange={e => {
                setStart(e.target.value);
                setChartIndex(null);
              }}
            />
          </label>
          <label>
            To
            <input
              className="input"
              aria-label="End date"
              type="date"
              min={start}
              value={end}
              onChange={e => {
                setEnd(e.target.value);
                setChartIndex(null);
              }}
            />
          </label>
        </div>
      )}

      {/* Diagnostic KPIs (distinct from Overview!) */}
      <div className="kpi-grid">
        <KpiCard
          label="Median purchase"
          value={money(stats.median)}
          note={`Mean ${money(stats.average)} · ${stats.skewRatio > 1.45 ? 'spike-driven' : 'balanced'}`}
          icon="gauge"
          tone="sky"
        />
        <KpiCard
          label="Top category share"
          value={pct(conc.topShare)}
          note={`${conc.topName} · Top 3: ${pct(conc.top3Share)}`}
          icon="layers"
          tone="iris"
        />
        <KpiCard
          label="Weekend intensity"
          value={split.multiplier > 0 ? `${split.multiplier.toFixed(1)}×` : '—'}
          note={`Wknd ${money(split.weekendAvg)} vs Wkdy ${money(split.weekdayAvg)}`}
          icon="flame"
          tone={split.multiplier > 1.4 ? 'amber' : 'mint'}
        />
        <KpiCard
          label="Largest outlier"
          value={money(stats.largest)}
          note={stats.spent > 0 ? `${pct(stats.largestShare)} of period spend` : 'No expenses recorded'}
          icon="up"
          tone="coral"
        />
      </div>

      {/* Primary Charts */}
      <div className="two-col-grid">
        <section className="panel">
          <PanelHead eyebrow="Trajectory" title="Spending over time">
            {bucket && (
              <button type="button" className="text-button" onClick={() => setChartIndex(null)}>
                Clear point
              </button>
            )}
          </PanelHead>
          <SpendingChart buckets={buckets} selectionIndex={chartIndex} onSelect={setChartIndex} />
        </section>

        <section className="panel">
          <PanelHead eyebrow="Composition" title="Category breakdown" />
          <CategoryChart totals={totals} total={stats.spent} selected={trendCat} onSelect={setTrendCat} />
        </section>
      </div>

      {/* Cash flow & Weekday rhythm */}
      <div className="equal-grid">
        <section className="panel">
          <PanelHead eyebrow="Inflow vs outflow" title="Cash flow" />
          <CashFlowChart buckets={buckets} />
        </section>

        <section className="panel">
          <PanelHead eyebrow="Weekly rhythm" title="Spending by weekday" />
          <WeekdayChart days={weekdays} split={split} />
        </section>
      </div>

      {/* Budget pace & 12-week Heatmap */}
      <div className="equal-grid">
        <section className="panel">
          <PanelHead eyebrow="Active cycle" title="Budget pace curve" />
          <BudgetPaceChart budget={budget} />
          <div className="forecast-strip">
            <span>
              Projected cycle-end
              <strong>{budget.forecast === null ? '—' : money(budget.forecast)}</strong>
            </span>
            {budget.projectedDelta !== null && (
              <span className={`pill-badge ${budget.projectedDelta > 0 ? 'coral' : 'mint'}`}>
                {budget.projectedDelta > 0 ? 'Over by ' : 'Under by '}
                {money(Math.abs(budget.projectedDelta))}
              </span>
            )}
          </div>
        </section>

        <section className="panel">
          <PanelHead eyebrow="Habit heatmap" title="12-week consistency" />
          <ActivityChart days={calendar} streaks={streaks} />
        </section>
      </div>

      {/* Category Movers */}
      {deltas.length > 0 && (
        <section className="panel" style={{ marginTop: 16 }}>
          <PanelHead eyebrow="Period shift" title="Biggest category movers" />
          <div>
            {deltas.slice(0, 5).map(row => (
              <div className="delta-row-item" key={row.id}>
                <span className="cat-icon" style={{ '--cat-color': row.color, width: 32, height: 32, borderRadius: 10 }}>
                  <Icon name={row.delta > 0 ? 'up' : 'down'} size={15} />
                </span>
                <div className="delta-info">
                  <strong>{row.name}</strong>
                  <small>
                    Current {money(row.current)} · Prior {money(row.previous)}
                  </small>
                </div>
                <div className={`delta-amount ${row.delta > 0 ? 'negative' : 'positive'}`}>
                  {money(row.delta, { signed: true })}
                  {row.deltaPct !== null && (
                    <div className="muted">{pct(row.deltaPct, { signed: true })}</div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Drill-down Ledger */}
      <section className="panel" style={{ marginTop: 16 }}>
        <PanelHead eyebrow="Drill-down" title="Filtered ledger">
          {(bucket || trendCat !== 'all') && (
            <button
              type="button"
              className="text-button"
              onClick={() => {
                setChartIndex(null);
                setTrendCat('all');
              }}
            >
              Clear filters
            </button>
          )}
        </PanelHead>
        <div className="summary-strip">
          <span>
            Entries<strong>{ledger.length}</strong>
          </span>
          <span>
            Out<strong>{money(summarize(ledger, ...range).spent)}</strong>
          </span>
          <span>
            In<strong className="positive">{money(summarize(ledger, ...range).income)}</strong>
          </span>
        </div>
        <TransactionList
          vault={vault}
          items={ledger.slice(0, ledgerLimit)}
          onEdit={onEdit}
          onDelete={onDelete}
          empty="No transactions match this selection."
        />
        {ledger.length > ledgerLimit && (
          <div className="load-more">
            <span>
              Showing {ledgerLimit} of {ledger.length}
            </span>
            <button type="button" className="button secondary small" onClick={() => setLedgerLimit(n => n + 20)}>
              Show more
            </button>
          </div>
        )}
      </section>
    </>
  );
}
