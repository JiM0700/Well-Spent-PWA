import React, { useEffect, useState } from 'react';
import { activityDays, budgetStats, categoryTotals, summarize, weekdayTotals } from './analytics.js';
import { addDays, chartBuckets, dayDiff, fmtDate, inRange, money, periodRange, previousRange, dueDate, localDate } from './vault.js';
import { ActivityChart, BudgetPaceChart, BudgetRing, CashFlowChart, CategoryChart, WeekdayChart } from './Charts.jsx';
import Icon from './Icons.jsx';
import { Segmented } from './UI.jsx';
import { AnimatedNumber, TiltCard } from './FX.jsx';

export function Stat({ label, value, note, icon = 'wallet', tone = '', index = 0 }) {
  return (
    <TiltCard as="div" className={`metric-card ${tone}`} style={{ '--stagger': `${index * 60}ms` }} maxTilt={4}>
      <div className="metric-top">
        <span className="metric-label">{label}</span>
        <span className="metric-icon"><Icon name={icon} size={17} /></span>
      </div>
      <strong className="metric-value" key={String(value)}>{value}</strong>
      <span className="metric-note">{note}</span>
    </TiltCard>
  );
}

function PanelTitle({ eyebrow, title, children }) {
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

function Change({ spent, previous }) {
  const delta = spent - previous;
  return (
    <span className={`change-pill ${delta > 0 ? 'increase' : 'decrease'}`}>
      <Icon name={delta > 0 ? 'up' : 'down'} size={13} />
      {previous > 0 ? `${Math.round((Math.abs(delta) / previous) * 100)}%` : money(Math.abs(delta))}
      <span>{delta === 0 ? 'same as' : delta > 0 ? 'more than' : 'less than'} previous period</span>
    </span>
  );
}

export function Overview({ vault, all, horizon, setHorizon, Heading, TransactionList, SpendingChart, upcoming, onAdd, onSearch, onEdit, onDelete, onBills, onTrends, onBudget, onCapture, onDismiss }) {
  const [categoryFilter, setCategoryFilter] = useState('all');
  const range = periodRange(vault, horizon);
  const items = all.filter(t => inRange(t, ...range));
  const stats = summarize(items, ...range);
  const budget = budgetStats(vault, all);
  const prev = previousRange(horizon, ...range);
  const previous = summarize(all.filter(t => inRange(t, ...prev)), ...prev);
  const totals = categoryTotals(vault, items);
  const buckets = chartBuckets(horizon, ...range, items);
  const activity = (categoryFilter === 'all' ? all : items.filter(t => t.categoryId === categoryFilter)).slice(0, 6);
  const dueBadge = b => {
    const d = dayDiff(new Date(), dueDate(b));
    return d <= 0 ? 'Due today' : d === 1 ? 'Tomorrow' : `In ${d}d`;
  };
  const budgetStatus = !vault.monthlyBudget
    ? { label: 'Open limit', tone: 'neutral' }
    : budget.used > 1
      ? { label: 'Overdrive', tone: 'danger' }
      : budget.used >= 0.8
        ? { label: 'Near limit', tone: 'warn' }
        : { label: 'On track', tone: 'ok' };

  return (
    <>
      <Heading kicker="YOUR PERSONAL FINANCE SPACE" title="Your money, at a glance." description="A clearer picture of today. A little more room for tomorrow.">
        <button className="button secondary" onClick={onSearch}><Icon name="activity" size={17} />Transactions</button>
        <button className="button neon-cta" onClick={onAdd}><Icon name="plus" size={18} />Add transaction</button>
      </Heading>

      {!all.length && (
        <div className="welcome-strip">
          <span className="welcome-icon"><Icon name="spark" /></span>
          <div>
            <strong>Your fresh start looks electric.</strong>
            <span>Add your first transaction to light up your personal spending telemetry.</span>
          </div>
          <button className="text-button" onClick={onAdd}>Let’s begin <Icon name="arrow" size={17} /></button>
        </div>
      )}

      <div className="quick-dock" role="group" aria-label="Quick actions">
        <button className="dock-pill cyan" onClick={onAdd}><Icon name="plus" size={15} /><span>Quick expense</span></button>
        <button className="dock-pill magenta" onClick={onCapture}><Icon name="spark" size={15} /><span>Paste UPI / SMS</span></button>
        <button className="dock-pill violet" onClick={() => onTrends(horizon, null)}><Icon name="trends" size={15} /><span>Deep insights</span></button>
        <button className="dock-pill gold" onClick={onBills}><Icon name="bills" size={15} /><span>{upcoming.length ? `${upcoming.length} bills due` : 'Bills tracker'}</span></button>
      </div>

      <div className="section-toolbar">
        <div><span className="live-dot" />Live pulse</div>
        <Segmented
          label="Overview period"
          options={[{ value: 'Today', label: 'Today' }, { value: 'Week', label: 'This week' }, { value: 'Month', label: 'This month' }]}
          value={horizon}
          onChange={p => { setHorizon(p); setCategoryFilter('all'); }}
        />
      </div>

      <div className="overview-grid">
        <TiltCard className="panel spending-panel prism-border" maxTilt={2.2}>
          <div className="spending-top">
            <div>
              <span className="card-eyebrow">TOTAL SPENT</span>
              <strong className="hero-amount">
                <AnimatedNumber value={stats.spent} format={money} />
              </strong>
              <Change spent={stats.spent} previous={previous.spent} />
            </div>
            <span className="period-badge">
              <Icon name="calendar" size={14} />
              {fmtDate(range[0])}
              {horizon !== 'Today' ? ` – ${fmtDate(addDays(range[1], -1))}` : ''}
            </span>
          </div>
          <SpendingChart buckets={buckets} selectionIndex={null} onSelect={index => onTrends(horizon, index)} />
          <div className="chart-panel-footer">
            <span>Every rupee mapped in real time.</span>
            <button className="text-button" onClick={() => onTrends(horizon, null)}>Explore insights <Icon name="arrow" size={15} /></button>
          </div>
        </TiltCard>

        <TiltCard className="panel budget-card prism-border" maxTilt={2.5}>
          <PanelTitle eyebrow="A PLAN WITH BREATHING ROOM" title="Your monthly budget">
            <div className="budget-head-actions">
              <span className={`status-pill ${budgetStatus.tone}`}>{budgetStatus.label}</span>
              <button className="subtle-icon" onClick={onBudget} aria-label="Edit budget"><Icon name="edit" size={16} /></button>
            </div>
          </PanelTitle>
          <div className="budget-body">
            <BudgetRing used={budget.used} budget={vault.monthlyBudget} spent={budget.spent} />
            <div>
              <span className="metric-label">{!vault.monthlyBudget ? 'SPENT THIS CYCLE' : budget.remaining < 0 ? 'OVER BUDGET' : 'LEFT TO SPEND'}</span>
              <strong className={`budget-remaining ${vault.monthlyBudget > 0 && budget.remaining < 0 ? 'negative' : ''}`}>
                <AnimatedNumber value={vault.monthlyBudget ? Math.abs(budget.remaining) : budget.spent} format={money} />
              </strong>
              <span className="muted">{vault.monthlyBudget ? `of ${money(vault.monthlyBudget)} budget` : 'No monthly limit set'}</span>
            </div>
          </div>
          <div className="budget-divider" />
          <div className="budget-detail"><span>Daily budget remaining</span><strong>{vault.monthlyBudget ? money(budget.allowance) : '—'}</strong></div>
          <div className="budget-detail"><span>Days left in cycle</span><strong>{budget.remainingDays}</strong></div>
          <div className="budget-cycle"><Icon name="calendar" size={14} />{fmtDate(budget.start)} – {fmtDate(addDays(budget.end, -1))}</div>
        </TiltCard>
      </div>

      <div className="stats-row">
        <Stat index={0} label="Daily average" value={<AnimatedNumber value={stats.dailyAverage} format={money} />} note={`Across ${stats.elapsedDays} elapsed ${stats.elapsedDays === 1 ? 'day' : 'days'}`} icon="trends" />
        <Stat index={1} label="Income / refunds" value={<AnimatedNumber value={stats.income} format={money} />} note="Recorded in this period" icon="down" tone="mint-metric" />
        <Stat index={2} label="No-spend days" value={<AnimatedNumber value={stats.noSpendDays} format={v => String(Math.round(v))} />} note="Days with no recorded expenses" icon="spark" tone="lavender-metric" />
        <Stat index={3} label="Average purchase" value={<AnimatedNumber value={stats.average} format={money} />} note={`${stats.expenseCount} ${stats.expenseCount === 1 ? 'expense' : 'expenses'} this period`} icon="wallet" tone="peach-metric" />
      </div>

      <div className="content-grid dashboard-details">
        <section className="panel activity-panel">
          <PanelTitle eyebrow="THE EVERYDAY DETAILS" title={categoryFilter === 'all' ? 'Recent activity' : 'Category activity'}>
            <button className="text-button" onClick={categoryFilter === 'all' ? onSearch : () => setCategoryFilter('all')}>
              {categoryFilter === 'all' ? 'View all' : 'Clear filter'}
              <Icon name="arrow" size={15} />
            </button>
          </PanelTitle>
          <TransactionList vault={vault} items={activity} onEdit={onEdit} onDelete={onDelete} empty="Your next chapter starts with a transaction." />
          <button className="add-entry" onClick={onAdd}><Icon name="plus" size={17} />Add a little detail to your day</button>
        </section>
        <section className="panel">
          <PanelTitle eyebrow="WHERE IT ALL GOES" title="Spending mix">
            <span className="small-badge">{horizon === 'Today' ? 'Today' : `This ${horizon.toLowerCase()}`}</span>
          </PanelTitle>
          <CategoryChart totals={totals} total={stats.spent} selected={categoryFilter} onSelect={setCategoryFilter} />
        </section>
      </div>

      <div className="content-grid bottom-details">
        <section className="panel">
          <PanelTitle eyebrow="ONE LESS THING TO REMEMBER" title="Coming up">
            <button className="text-button" onClick={onBills}>All bills <Icon name="arrow" size={15} /></button>
          </PanelTitle>
          {upcoming.length ? (
            upcoming.slice(0, 3).map(b => (
              <button className="upcoming-row" key={b.id} onClick={onBills}>
                <span className="bill-date">
                  <small>{fmtDate(dueDate(b), { month: 'short' })}</small>
                  <strong>{fmtDate(dueDate(b), { day: 'numeric' })}</strong>
                </span>
                <span>
                  <strong>{b.title}</strong>
                  <small>Due {fmtDate(dueDate(b), { weekday: 'long' })} <span className="due-pill">{dueBadge(b)}</span></small>
                </span>
                <strong>{money(b.amount)}</strong>
                <Icon name="chevron" size={15} />
              </button>
            ))
          ) : (
            <div className="quiet-empty">
              <span className="empty-icon"><Icon name="check" /></span>
              <div>
                <strong>A little breathing room.</strong>
                <p>No unpaid bills due in the next seven days.</p>
              </div>
            </div>
          )}
        </section>

        <TiltCard className="panel capture-panel prism-border" maxTilt={2.5}>
          <span className="capture-icon"><Icon name="spark" size={23} /></span>
          <h2>Less typing. More living.</h2>
          <p>Paste a payment message and we’ll pick out the details. You review, then save.</p>
          <button className="button secondary small" onClick={onCapture}>Paste a payment <Icon name="arrow" size={15} /></button>
          {(vault.pendingCaptures || []).map(p => (
            <div className="pending-row" key={p.id}>
              <div>
                <strong>{p.title || 'Payment to review'}</strong>
                <small>{p.amount ? money(p.amount) : 'Amount needed'}</small>
              </div>
              <button className="text-button" onClick={() => onEdit(null, p)}>Review</button>
              <button className="subtle-icon" aria-label={`Dismiss ${p.title || 'payment'}`} onClick={() => onDismiss(p.id)}><Icon name="close" size={16} /></button>
            </div>
          ))}
        </TiltCard>
      </div>

      <div className="page-footnote"><Icon name="shield" size={14} />A private space for your financial life. Saved on this device.</div>
    </>
  );
}

export function Insights({ vault, all, period, setPeriod, start, setStart, end, setEnd, trendCat, setTrendCat, chartIndex, setChartIndex, Heading, TransactionList, SpendingChart, onEdit, onDelete }) {
  const [ledgerLimit, setLedgerLimit] = useState(8);
  useEffect(() => setLedgerLimit(8), [period, start, end, trendCat, chartIndex]);
  const range = periodRange(vault, period, start, end);
  const items = all.filter(t => inRange(t, ...range));
  const stats = summarize(items, ...range);
  const previous = previousRange(period, ...range);
  const prev = summarize(all.filter(t => inRange(t, ...previous)), ...previous);
  const buckets = chartBuckets(period, ...range, items);
  const bucket = chartIndex === null ? null : buckets[chartIndex];
  const ledger = (bucket ? bucket.items : items).filter(t => trendCat === 'all' || t.categoryId === trendCat);
  const budget = budgetStats(vault, all);
  const totals = categoryTotals(vault, items);
  const choosePeriod = p => {
    setPeriod(p);
    setChartIndex(null);
    setTrendCat('all');
    if (p === 'Custom' && !start) {
      setStart(localDate(addDays(new Date(), -29)));
      setEnd(localDate(new Date()));
    }
  };
  return (
    <>
      <Heading kicker="THE PATTERNS BEHIND THE PURCHASES" title="See the bigger picture." description="Explore your habits, spot the patterns, and find your balance." />
      <div className="insights-toolbar">
        <Segmented label="Insights period" options={['Today', 'Week', 'Month', 'Quarter', 'Year', 'Custom']} value={period} onChange={choosePeriod} />
        <span className="muted date-range">{fmtDate(range[0], { month: 'short', day: 'numeric', year: 'numeric' })} – {fmtDate(addDays(range[1], -1), { month: 'short', day: 'numeric', year: 'numeric' })}</span>
      </div>
      {period === 'Custom' && (
        <div className="range-row">
          <label>From<input className="input" aria-label="Start date" type="date" max={end || undefined} value={start} onChange={e => { setStart(e.target.value); setChartIndex(null); }} /></label>
          <label>To<input className="input" aria-label="End date" type="date" min={start} value={end} onChange={e => { setEnd(e.target.value); setChartIndex(null); }} /></label>
        </div>
      )}
      <div className="stats-row">
        <Stat index={0} label="Total spent" value={<AnimatedNumber value={stats.spent} format={money} />} note={`${money(Math.abs(stats.spent - prev.spent))} ${stats.spent >= prev.spent ? 'more' : 'less'} than previous period`} icon="wallet" />
        <Stat index={1} label="Net cash flow" value={`${stats.net < 0 ? '−' : ''}${money(Math.abs(stats.net))}`} note="Income / refunds minus expenses" icon="trends" tone="mint-metric" />
        <Stat index={2} label="Largest purchase" value={<AnimatedNumber value={stats.largest} format={money} />} note="Single expense in this period" icon="up" tone="peach-metric" />
        <Stat index={3} label="No-spend days" value={<AnimatedNumber value={stats.noSpendDays} format={v => String(Math.round(v))} />} note="Days with no recorded expenses" icon="spark" tone="lavender-metric" />
      </div>
      <div className="content-grid insights-primary">
        <section className="panel">
          <PanelTitle eyebrow="A MOMENT-BY-MOMENT VIEW" title="Spending over time">
            {bucket && <button className="text-button" onClick={() => setChartIndex(null)}>Clear selection</button>}
          </PanelTitle>
          <SpendingChart buckets={buckets} selectionIndex={chartIndex} onSelect={setChartIndex} />
        </section>
        <section className="panel">
          <PanelTitle eyebrow="THE SHAPE OF YOUR SPENDING" title="Category breakdown" />
          <CategoryChart totals={totals} total={stats.spent} selected={trendCat} onSelect={setTrendCat} />
        </section>
      </div>
      <div className="content-grid equal-columns">
        <section className="panel">
          <PanelTitle eyebrow="WHAT COMES IN. WHAT GOES OUT." title="Cash flow" />
          <CashFlowChart buckets={buckets} />
        </section>
        <section className="panel">
          <PanelTitle eyebrow="FIND YOUR WEEKLY RHYTHM" title="Spending by weekday" />
          <WeekdayChart days={weekdayTotals(items, ...range)} />
        </section>
      </div>
      <div className="content-grid equal-columns">
        <section className="panel">
          <PanelTitle eyebrow="YOUR CURRENT BUDGET CYCLE" title="Are you on pace?" />
          <BudgetPaceChart budget={budget} />
          <div className="forecast-strip">
            <span>Estimated cycle-end spend<strong>{budget.forecast === null ? 'Add expenses to see a forecast' : money(budget.forecast)}</strong></span>
            <small>Estimate from recorded daily spending so far.</small>
          </div>
        </section>
        <section className="panel">
          <PanelTitle eyebrow="SMALL HABITS, OVER TIME" title="Your spending calendar" />
          <ActivityChart days={activityDays(all)} />
          <div className="insight-note">
            <Icon name="spark" size={20} />
            <p>Every square tells a little story. Brighter neon cells show heavier spending. Dark cells have no recorded expenses.</p>
          </div>
        </section>
      </div>
      <section className="panel page-panel">
        <PanelTitle eyebrow="EVERY DETAIL, ALL TOGETHER" title="Transaction ledger">
          {(bucket || trendCat !== 'all') && <button className="text-button" onClick={() => { setChartIndex(null); setTrendCat('all'); }}>Clear filters</button>}
        </PanelTitle>
        <div className="ledger-summary">
          <span>{ledger.length} transactions{bucket ? ` · ${fmtDate(bucket.a)} selected` : ''}{trendCat !== 'all' ? ` · ${totals.find(c => c.id === trendCat)?.name || trendCat}` : ''}</span>
          <span>{money(summarize(ledger, ...range).spent)} spent</span>
        </div>
        <TransactionList vault={vault} items={ledger.slice(0, ledgerLimit)} onEdit={onEdit} onDelete={onDelete} empty="No transactions in this selection." />
        {ledger.length > ledgerLimit && (
          <div className="load-more">
            <span>Showing {ledgerLimit} of {ledger.length} transactions</span>
            <button className="button secondary small" onClick={() => setLedgerLimit(n => n + 20)}>Show more <Icon name="plus" size={14} /></button>
          </div>
        )}
      </section>
      <div className="page-footnote"><Icon name="shield" size={14} />All insights are calculated privately on your device.</div>
    </>
  );
}
