import React, { useId, useRef, useState } from 'react';
import { cents, fmtDate, money } from './vault.js';
import Icon from './Icons.jsx';

export function CategoryChart({ totals, total, selected = 'all', onSelect }) {
  const [hover, setHover] = useState(null);
  const active = totals.find(c => c.id === (hover || selected));
  let offset = 0;
  return (
    <div className="category-chart">
      <div className="donut-wrap">
        <svg viewBox="0 0 180 180" className="donut" role="img" aria-label={total ? `Category distribution, total ${money(total)}` : 'No spending recorded'}>
          <circle cx="90" cy="90" r="82" fill="none" stroke="var(--line)" strokeWidth="1" strokeDasharray="3 6" className="donut-orbit" />
          <circle cx="90" cy="90" r="68" fill="none" stroke="var(--track)" strokeWidth="16" />
          {totals.map(c => {
            const size = total ? (c.amount / total) * 100 : 0;
            const start = offset;
            offset += size;
            const dash = Math.max(0.6, size - 0.8);
            return (
              <circle
                key={c.id}
                cx="90"
                cy="90"
                r="68"
                pathLength="100"
                fill="none"
                stroke={c.color}
                strokeWidth={active?.id === c.id ? 21 : 16}
                strokeLinecap="round"
                strokeDasharray={`${dash} ${100 - dash}`}
                strokeDashoffset={-start}
                transform="rotate(-90 90 90)"
                className="donut-segment"
                style={{ '--seg-color': c.color }}
                opacity={active && active.id !== c.id ? '.25' : 1}
              />
            );
          })}
        </svg>
        <div className="donut-center">
          <span>{active ? active.name : 'Total spent'}</span>
          <strong>{money(active ? active.amount : total)}</strong>
          <small>{active ? `${Math.round((active.amount / total) * 100)}% of spending` : `${totals.length} ${totals.length === 1 ? 'category' : 'categories'}`}</small>
        </div>
      </div>
      <div className="category-legend">
        {totals.length ? (
          totals.map((c, idx) => {
            const pct = total ? Math.round((c.amount / total) * 100) : 0;
            return (
              <button
                key={c.id}
                className={`legend-row ${selected === c.id ? 'selected' : ''}`}
                style={{ '--cat-color': c.color, '--share': `${pct}%`, '--stagger': `${idx * 45}ms` }}
                onMouseEnter={() => setHover(c.id)}
                onMouseLeave={() => setHover(null)}
                onFocus={() => setHover(c.id)}
                onBlur={() => setHover(null)}
                onClick={() => onSelect?.(selected === c.id ? 'all' : c.id)}
                aria-pressed={selected === c.id}
              >
                <span className="legend-bar" aria-hidden="true" />
                <i style={{ background: c.color, boxShadow: `0 0 10px ${c.color}` }} />
                <span>{c.name}</span>
                <strong>{money(c.amount)}</strong>
                <small>{pct}%</small>
              </button>
            );
          })
        ) : (
          <div className="chart-empty">
            <Icon name="wallet" size={26} />
            <strong>A little clarity starts here.</strong>
            <span>Add an expense to see where your money goes.</span>
          </div>
        )}
      </div>
    </div>
  );
}

export function BudgetRing({ used, budget, spent }) {
  const gradId = useId();
  const percent = budget > 0 ? Math.round(used * 100) : 0;
  const state = used > 1 ? 'over-budget' : used >= 0.8 ? 'near-budget' : 'healthy-budget';
  const clamped = Math.min(100, Math.max(0, percent));
  return (
    <div className={`budget-ring ${state}`}>
      <svg viewBox="0 0 120 120" role="img" aria-label={budget > 0 ? `${percent}% of budget used` : 'No budget set'}>
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={used > 1 ? '#ff2a85' : used >= 0.8 ? '#ffbe0b' : '#00f5d4'} />
            <stop offset="55%" stopColor={used > 1 ? '#ff4d6d' : used >= 0.8 ? '#ff6b35' : '#38bdf8'} />
            <stop offset="100%" stopColor={used > 1 ? '#a855f7' : used >= 0.8 ? '#ff2a85' : '#a855f7'} />
          </linearGradient>
        </defs>
        <circle cx="60" cy="60" r="55" fill="none" stroke="var(--line)" strokeWidth="1" strokeDasharray="2 5" className="ring-orbit" />
        <circle cx="60" cy="60" r="46" className="ring-track" />
        <circle
          cx="60"
          cy="60"
          r="46"
          pathLength="100"
          stroke={`url(#${gradId})`}
          strokeDasharray={`${clamped} 100`}
          transform="rotate(-90 60 60)"
          className="ring-fill"
        />
      </svg>
      <div>
        <strong>{budget > 0 ? `${percent}%` : '—'}</strong>
        <span>{budget > 0 ? 'used' : 'set a budget'}</span>
      </div>
    </div>
  );
}

export function CashFlowChart({ buckets }) {
  const [active, setActive] = useState(null);
  const step = Math.max(1, Math.ceil(buckets.length / 12));
  const grouped = [];
  for (let i = 0; i < buckets.length; i += step) {
    const group = buckets.slice(i, i + step);
    grouped.push({
      a: group[0].a,
      b: group.at(-1).b,
      items: group.flatMap(b => b.items),
      amount: group.reduce((sum, b) => sum + cents(b.amount), 0) / 100,
    });
  }
  const periodLabel = b =>
    b.b - b.a > 86400000
      ? `${fmtDate(b.a)} – ${fmtDate(new Date(b.b.getTime() - 1))}`
      : b.b - b.a < 86400000
        ? fmtDate(b.a, { hour: 'numeric', minute: '2-digit' })
        : fmtDate(b.a);
  const values = grouped.map(b => ({
    ...b,
    income: b.items.filter(t => t.isExpense === false).reduce((s, t) => s + Math.round(Number(t.amount) * 100), 0) / 100,
  }));
  const max = Math.max(1, ...values.flatMap(b => [b.amount, b.income]));
  return (
    <div>
      <div className="chart-key">
        <span><i className="key-dot income-dot" />Income / refunds</span>
        <span><i className="key-dot expense-dot" />Expenses</span>
      </div>
      <div className="cashflow-chart" role="group" aria-label="Income and expense comparison by date">
        <div className="bar-grid" style={{ '--bar-count': values.length }}>
          {values.map((b, i) => (
            <button
              className={`bar-column ${active === i ? 'active' : ''}`}
              key={i}
              aria-label={`${periodLabel(b)}: income ${money(b.income)}, expenses ${money(b.amount)}`}
              onMouseEnter={() => setActive(i)}
              onMouseLeave={() => setActive(null)}
              onFocus={() => setActive(i)}
              onBlur={() => setActive(null)}
              onClick={() => setActive(active === i ? null : i)}
            >
              <div className="bar-pair">
                <span className="cash-bar income-bar" style={{ height: `${(b.income / max) * 100}%`, animationDelay: `${i * 35}ms` }} />
                <span className="cash-bar expense-bar" style={{ height: `${(b.amount / max) * 100}%`, animationDelay: `${i * 35 + 60}ms` }} />
              </div>
              <small>{values.length > 12 ? (i % Math.ceil(values.length / 6) === 0 ? fmtDate(b.a, { day: 'numeric' }) : '') : fmtDate(b.a, { month: 'short', day: 'numeric' })}</small>
            </button>
          ))}
        </div>
      </div>
      <div className="chart-readout" role="status">
        {active !== null ? (
          <>
            <strong>{periodLabel(values[active])}</strong>
            <span className="positive">In {money(values[active].income)}</span>
            <span className="negative">Out {money(values[active].amount)}</span>
          </>
        ) : (
          <span>Tap or focus a bar to inspect cash flow.</span>
        )}
      </div>
    </div>
  );
}

export function WeekdayChart({ days }) {
  const max = Math.max(1, ...days.map(d => d.amount));
  const highest = days.reduce((a, b) => (b.amount > a.amount ? b : a), days[0]);
  const [active, setActive] = useState(null);
  return (
    <>
      <div className="weekday-chart" role="group" aria-label="Average spending by weekday">
        {days.map((d, i) => (
          <button
            key={d.label}
            className={`weekday-column ${d.amount > 0 && d === highest ? 'peak' : ''}`}
            onMouseEnter={() => setActive(i)}
            onMouseLeave={() => setActive(null)}
            onFocus={() => setActive(i)}
            onBlur={() => setActive(null)}
            onClick={() => setActive(active === i ? null : i)}
            aria-label={`${d.label}: ${money(d.amount)} average across ${d.count} days`}
          >
            <div className="weekday-track">
              <span style={{ height: `${(d.amount / max) * 100}%`, animationDelay: `${i * 55}ms` }} />
            </div>
            <small>{d.label}</small>
          </button>
        ))}
      </div>
      <div className="chart-readout" role="status">
        {active !== null ? (
          <>
            <strong>{days[active].label}</strong>
            <span>{money(days[active].amount)} daily average</span>
          </>
        ) : (
          <span>{highest.amount > 0 ? `${highest.label} is your peak spending day on average.` : 'Your weekday rhythm appears as you log expenses.'}</span>
        )}
      </div>
    </>
  );
}

export function BudgetPaceChart({ budget }) {
  const id = useId();
  const strokeId = `${id}-stroke`;
  const max = Math.max(1, ...budget.pace.flatMap(p => [p.actual || 0, p.target]));
  const points = key =>
    budget.pace
      .filter(p => p[key] !== null)
      .map(p => `${20 + (budget.pace.indexOf(p) / Math.max(1, budget.days - 1)) * 600},${170 - (p[key] / max) * 145}`)
      .join(' ');
  const actual = points('actual');
  const target = points('target');
  return (
    <>
      <div className="chart-key">
        <span><i className="key-dot expense-dot" />Actual spending</span>
        <span><i className="key-dot target-dot" />Budget pace</span>
      </div>
      <svg className="pace-chart" viewBox="0 0 640 200" role="img" aria-label={`Cumulative spending ${money(budget.spent)} against a ${money(budget.days ? budget.pace.at(-1).target : 0)} cycle budget`}>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#00f5d4" stopOpacity=".28" />
            <stop offset="100%" stopColor="#a855f7" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={strokeId} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#00f5d4" />
            <stop offset="50%" stopColor="#38bdf8" />
            <stop offset="100%" stopColor="#ff2a85" />
          </linearGradient>
        </defs>
        {[25, 97, 170].map(y => (
          <line key={y} x1="20" x2="620" y1={y} y2={y} className="chart-grid-line" />
        ))}
        <polyline points={target} className="pace-target" />
        {actual && (
          <>
            <polygon points={`20,170 ${actual} ${actual.split(' ').at(-1).split(',')[0]},170`} fill={`url(#${id})`} />
            <polyline points={actual} stroke={`url(#${strokeId})`} className="chart-line" pathLength="1" />
          </>
        )}
        <text x="20" y="194">{fmtDate(budget.start)}</text>
        <text x="620" y="194" textAnchor="end">{fmtDate(new Date(budget.end.getTime() - 86400000))}</text>
      </svg>
      <p className="chart-hint">Cumulative expenses against an even daily budget. Dashed line shows the planned pace.</p>
    </>
  );
}

export function ActivityChart({ days }) {
  const [active, setActive] = useState(null);
  const max = Math.max(1, ...days.map(d => d.amount));
  const level = d => (d.amount === 0 ? 0 : Math.max(1, Math.ceil((d.amount / max) * 4)));
  return (
    <>
      <div className="activity-grid" role="group" aria-label="Daily spending for the last 12 weeks">
        {days.map((d, i) => (
          <button
            key={i}
            className={`activity-cell level-${level(d)}`}
            style={{ animationDelay: `${(i % 12) * 28}ms` }}
            aria-label={`${fmtDate(d.date)}: ${money(d.amount)}`}
            onMouseEnter={() => setActive(i)}
            onMouseLeave={() => setActive(null)}
            onFocus={() => setActive(i)}
            onBlur={() => setActive(null)}
            onClick={() => setActive(active === i ? null : i)}
          />
        ))}
      </div>
      <div className="activity-footer">
        <span role="status">{active !== null ? `${fmtDate(days[active].date)} · ${money(days[active].amount)}` : 'Last 12 weeks · each cell is a day'}</span>
        <div className="heat-key">
          Less {[0, 1, 2, 3, 4].map(i => <i key={i} className={`level-${i}`} />)} More
        </div>
      </div>
    </>
  );
}

export function SpendingChart({ buckets, selectionIndex = null, onSelect = () => {} }) {
  const id = useId();
  const strokeId = `${id}-line`;
  const glowId = `${id}-glow`;
  const targets = useRef([]);
  const [hover, setHover] = useState(null);
  const index = hover ?? selectionIndex;
  const active = index === null ? null : buckets[index];
  const max = Math.max(1, ...buckets.map(b => b.amount));
  const w = 720;
  const baseline = 166;
  const points = buckets.map((b, i) => ({
    x: 24 + (w - 48) * (i / Math.max(1, buckets.length - 1)),
    y: baseline - (b.amount / max) * 128,
  }));
  const line = points.map((p, i) => (i ? `C ${(points[i - 1].x + p.x) / 2} ${points[i - 1].y} ${(points[i - 1].x + p.x) / 2} ${p.y} ${p.x} ${p.y}` : `M ${p.x} ${p.y}`)).join(' ');
  const area = points.length ? `${line} L ${points.at(-1).x} ${baseline} L ${points[0].x} ${baseline} Z` : '';
  const label = b => (b.b - b.a < 86400000 ? fmtDate(b.a, { hour: 'numeric', minute: '2-digit' }) : fmtDate(b.a, { day: 'numeric', month: 'short' }));
  const ticks = [0, Math.floor((buckets.length - 1) / 2), buckets.length - 1].filter((v, i, a) => v >= 0 && a.indexOf(v) === i);
  const move = (e, i) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault();
    const next = e.key === 'Home' ? 0 : e.key === 'End' ? buckets.length - 1 : Math.max(0, Math.min(buckets.length - 1, i + (e.key === 'ArrowRight' ? 1 : -1)));
    targets.current[next]?.focus({ preventScroll: true });
  };
  return (
    <div className="chart-block">
      <div className="chart-shell" role="group" aria-label="Spending over time. Use arrow keys to explore, Enter to select a date." onMouseLeave={() => setHover(null)}>
        <span className="chart-scale">{money(max === 1 && buckets.every(b => b.amount === 0) ? 0 : max)}</span>
        <svg className="chart-svg" viewBox="0 0 720 200" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#00f5d4" stopOpacity=".28" />
              <stop offset="50%" stopColor="#8b5cf6" stopOpacity=".12" />
              <stop offset="100%" stopColor="#ff2a85" stopOpacity="0" />
            </linearGradient>
            <linearGradient id={strokeId} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#00f5d4" />
              <stop offset="50%" stopColor="#8b5cf6" />
              <stop offset="100%" stopColor="#ff2a85" />
            </linearGradient>
            <filter id={glowId} x="-20%" y="-40%" width="140%" height="180%">
              <feGaussianBlur stdDeviation="3.5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          {[38, 102, 166].map(y => (
            <line key={y} x1="24" x2="696" y1={y} y2={y} className="chart-grid-line" />
          ))}
          {area && <path d={area} fill={`url(#${id})`} />}
          {line && <path d={line} stroke={`url(#${strokeId})`} filter={`url(#${glowId})`} className="chart-line" pathLength="1" />}
          {active && (
            <>
              <line x1={points[index].x} x2={points[index].x} y1="26" y2={baseline} className="chart-crosshair" />
              <circle cx={points[index].x} cy={points[index].y} r="11" className="chart-point-halo" />
              <circle cx={points[index].x} cy={points[index].y} r="4.5" className="chart-point" />
            </>
          )}
        </svg>
        {active && (
          <div className="chart-tooltip" style={{ left: `${Math.max(24, Math.min(76, (points[index].x / w) * 100))}%` }} role="status">
            <span>{label(active)}</span>
            <strong>{money(active.amount)}</strong>
            <small>{active.items.length} {active.items.length === 1 ? 'transaction' : 'transactions'}</small>
          </div>
        )}
        <div className="chart-targets" style={{ gridTemplateColumns: `repeat(${buckets.length},minmax(0,1fr))` }}>
          {buckets.map((b, i) => (
            <button
              key={b.a.getTime()}
              ref={el => (targets.current[i] = el)}
              className={`chart-target ${selectionIndex === i ? 'selected' : ''}`}
              tabIndex={i === (hover ?? selectionIndex ?? 0) ? 0 : -1}
              aria-label={`${label(b)}: ${money(b.amount)}, ${b.items.length} transactions. Select to filter activity.`}
              aria-pressed={selectionIndex === i}
              onFocus={() => setHover(i)}
              onBlur={() => setHover(null)}
              onMouseEnter={() => setHover(i)}
              onKeyDown={e => move(e, i)}
              onClick={() => onSelect(selectionIndex === i ? null : i)}
            />
          ))}
        </div>
        <div className="chart-axis" aria-hidden="true">
          {ticks.map(i => (
            <span key={i}>{label(buckets[i])}</span>
          ))}
        </div>
      </div>
      <p className="chart-hint">Tap or hover a point to explore · Arrow keys to jump across dates</p>
    </div>
  );
}
