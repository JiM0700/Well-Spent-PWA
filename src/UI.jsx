/**
 * Reusable interface primitives built with consistent spacing, radii, and accessibility.
 */

import React, { useEffect, useId, useRef, useState } from 'react';
import { AMOUNT_PRESETS } from './config/theme.js';
import Icon from './Icons.jsx';
import { categories, category, categoryId, fmtDate, localDate, money } from './vault.js';

/** App wordmark and squircle emblem. */
export function Brand({ compact = false }) {
  return (
    <span className="brand-content">
      <span className="brand-mark">
        <svg viewBox="0 0 28 28" fill="none" aria-hidden="true">
          <path
            d="m5 9 4 12 5-14 5 14 4-12"
            stroke="currentColor"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      {!compact && (
        <span>
          well spent<span className="brand-period">.</span>
        </span>
      )}
    </span>
  );
}

/** Standard view header with optional right-aligned actions. */
export function Heading({ kicker, title, description, children }) {
  return (
    <div className="page-heading">
      <div>
        {kicker && <span className="page-kicker">{kicker}</span>}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {children && <div className="heading-actions">{children}</div>}
    </div>
  );
}

/** Apple-style segmented control with smooth sliding indicator thumb. */
export function Segmented({ options, value, onChange, label }) {
  const index = Math.max(0, options.findIndex(o => (o.value ?? o) === value));
  return (
    <div
      className="segmented"
      role="group"
      aria-label={label}
      style={{ '--segments': options.length, '--selected-index': index }}
    >
      <span className="segment-indicator" aria-hidden="true" />
      {options.map(option => {
        const val = option.value ?? option;
        const active = val === value;
        return (
          <button
            type="button"
            key={val}
            aria-pressed={active}
            className={active ? 'active' : ''}
            onClick={() => onChange(val)}
          >
            {option.label ?? option}
          </button>
        );
      })}
    </div>
  );
}

/** Reusable KPI card with Samsung One UI icon squircle and semantic pop tone. */
export function KpiCard({ label, value, note, icon = 'wallet', tone = 'accent' }) {
  return (
    <div className={`kpi-card tone-${tone}`}>
      <div className="kpi-top">
        <span className="kpi-label">{label}</span>
        <span className="kpi-icon">
          <Icon name={icon} size={17} />
        </span>
      </div>
      <strong className="kpi-value">{value}</strong>
      {note && <span className="kpi-note">{note}</span>}
    </div>
  );
}

/** Windows 7-style glossy Aero progress bar with subtle moving sheen. */
export function AeroProgress({ value, max = 100, color = 'var(--mint)', label = 'Progress' }) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div
      className="aero-progress"
      role="progressbar"
      aria-label={label}
      aria-valuenow={Math.round(pct)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <span style={{ width: `${pct}%`, '--bar-color': color }} />
    </div>
  );
}

/** Empty placeholder state with optional call-to-action button. */
export function Empty({ title = 'Nothing here yet', children, icon = 'wallet', action, onAction }) {
  return (
    <div className="empty-state">
      <span className="empty-icon">
        <Icon name={icon} size={24} />
      </span>
      <strong>{title}</strong>
      {children && <p>{children}</p>}
      {action && (
        <button type="button" className="button secondary small" onClick={onAction}>
          <Icon name="plus" size={16} />
          {action}
        </button>
      )}
    </div>
  );
}

/** Accessible dialog with focus trap, Escape handling, and smooth close animation. */
export function Modal({ title, subtitle, children, onClose, className = '' }) {
  const ref = useRef(null);
  const timer = useRef(null);
  const titleId = useId();
  const descId = useId();
  const [closing, setClosing] = useState(false);

  const close = () => {
    if (closing) return;
    setClosing(true);
    const delay = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 0 : 140;
    timer.current = setTimeout(onClose, delay);
  };
  const closeRef = useRef(close);
  closeRef.current = close;

  useEffect(() => {
    const previousFocus = document.activeElement;
    const frame = requestAnimationFrame(() => {
      const target =
        ref.current?.querySelector('[data-autofocus]') ||
        ref.current?.querySelector('input:not([type=hidden]),textarea,select') ||
        ref.current?.querySelector('button');
      target?.focus({ preventScroll: true });
    });

    const onKeyDown = e => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeRef.current();
        return;
      }
      if (e.key !== 'Tab') return;
      const focusable = [
        ...ref.current.querySelectorAll(
          'button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),summary,[tabindex="0"]'
        ),
      ].filter(el => el.getClientRects().length);
      if (!focusable.length) {
        e.preventDefault();
        return;
      }
      if (e.shiftKey && document.activeElement === focusable[0]) {
        e.preventDefault();
        focusable.at(-1).focus();
      } else if (!e.shiftKey && document.activeElement === focusable.at(-1)) {
        e.preventDefault();
        focusable[0].focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer.current);
      document.removeEventListener('keydown', onKeyDown);
      if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
    };
  }, []);

  return (
    <div
      className={`modal-backdrop ${closing ? 'is-closing' : ''}`}
      onClick={e => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <section
        ref={ref}
        className={`modal ${className}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={subtitle ? descId : undefined}
      >
        <div className="sheet-handle" />
        <div className="modal-head">
          <div>
            <h2 id={titleId}>{title}</h2>
            {subtitle && <p id={descId}>{subtitle}</p>}
          </div>
          <button type="button" className="close-button" onClick={close} aria-label="Close dialog">
            <Icon name="close" size={18} />
          </button>
        </div>
        {typeof children === 'function' ? children(close) : children}
      </section>
    </div>
  );
}

/** Standard modal action bar (Cancel + Submit). */
export function FormActions({ onClose, label = 'Save', busy = false, danger = false }) {
  return (
    <div className="modal-actions">
      <button className="button secondary" type="button" onClick={onClose}>
        Cancel
      </button>
      <button className={`button ${danger ? 'danger' : ''}`} type="submit" disabled={busy}>
        {busy ? (
          <>
            <span className="button-spinner" />
            Saving…
          </>
        ) : (
          label
        )}
      </button>
    </div>
  );
}

/** Category dropdown preserving archived/unknown category IDs. */
export function CategorySelect({ vault, value, name = 'category', id, required = true }) {
  const list = categories(vault);
  const extra = value && !list.some(c => c.id === value) ? [{ id: value, name: `${value} (archived)` }] : [];
  return (
    <select className="select" id={id} name={name} defaultValue={value || 'food'} required={required}>
      {[...extra, ...list].map(c => (
        <option key={c.id} value={c.id}>
          {c.name}
        </option>
      ))}
    </select>
  );
}

/** Samsung One UI squircle category icon badge. */
export function CategoryIcon({ vault, id }) {
  const info = category(vault, id);
  const safeColor = /^#[0-9a-f]{6}$/i.test(info.color) ? info.color : '#2b7fff';
  const isGlyph = info.icon && [...info.icon].length <= 2 && !/^[a-z]+$/i.test(info.icon);
  return (
    <span className="cat-icon" style={{ '--cat-color': safeColor }}>
      {isGlyph ? info.icon : <Icon name={info.icon || 'wallet'} size={18} />}
    </span>
  );
}

/** Date-grouped transaction list with daily expense totals and tag pills. */
export function TransactionList({ vault, items, onEdit, onDelete, empty = 'Add your first transaction to begin.' }) {
  if (!items.length) return <Empty title="No entries yet">{empty}</Empty>;

  const dayTotals = new Map();
  for (const tx of items) {
    if (tx.isExpense === true) {
      const key = localDate(tx.dateMs);
      dayTotals.set(key, (dayTotals.get(key) || 0) + Math.round(Number(tx.amount || 0) * 100));
    }
  }

  let prevDay = '';
  const todayKey = localDate(new Date());

  return (
    <div>
      {items.map(tx => {
        const dayKey = localDate(tx.dateMs);
        const showHeader = dayKey !== prevDay;
        prevDay = dayKey;
        const label =
          dayKey === todayKey
            ? 'Today'
            : fmtDate(tx.dateMs, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
        const daySpent = (dayTotals.get(dayKey) || 0) / 100;
        const cat = category(vault, categoryId(tx));

        return (
          <React.Fragment key={tx.id}>
            {showHeader && (
              <div className="date-group-row">
                <h3 className="date-group">{label}</h3>
                {daySpent > 0 && <span className="date-group-total">−{money(daySpent)}</span>}
              </div>
            )}
            <div className="tx-row">
              <CategoryIcon vault={vault} id={categoryId(tx)} />
              <button type="button" className="tx-info" onClick={() => onEdit(tx.id)} aria-label={`Edit ${tx.title}`}>
                <span className="tx-title">{tx.title}</span>
                <span className="tx-meta">
                  {cat.name}
                  {tx.notes ? ` · ${tx.notes}` : ''}
                </span>
                {Boolean(tx.tags?.length) && (
                  <span className="tx-tags">
                    {tx.tags.slice(0, 3).map(tag => (
                      <span className="tag-pill" key={tag}>
                        #{tag}
                      </span>
                    ))}
                  </span>
                )}
              </button>
              <div className={`tx-amount ${tx.isExpense === false ? 'income' : ''}`}>
                {tx.isExpense === false ? '+' : '−'}
                {money(tx.amount)}
                <small>{tx.isExpense === false ? 'Income' : 'Expense'}</small>
              </div>
              <button
                type="button"
                className="subtle-icon tx-delete"
                onClick={() => onDelete(tx.id)}
                aria-label={`Delete ${tx.title}`}
              >
                <Icon name="close" size={15} />
              </button>
            </div>
          </React.Fragment>
        );
      })}
    </div>
  );
}

/** Add/Edit transaction form with quick amount presets and visual category chip picker. */
export function TransactionForm({ vault, item, busy, onClose, onSave }) {
  const [direction, setDirection] = useState(item?.isExpense === false ? 'income' : 'expense');
  const [amount, setAmount] = useState(item?.amount ?? '');
  const initialCategory = item ? categoryId(item) : 'food';
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);

  const list = categories(vault);
  const extra =
    initialCategory && !list.some(c => c.id === initialCategory)
      ? [{ id: initialCategory, name: `${initialCategory} (archived)`, icon: 'wallet', color: '#7b879e' }]
      : [];
  const options = [...extra, ...list];

  const bumpAmount = add => {
    setAmount(prev => String(Math.round(((Number(prev) || 0) + add) * 100) / 100));
  };

  return (
    <form
      onSubmit={e => {
        e.preventDefault();
        onSave(new FormData(e.currentTarget), item);
      }}
    >
      <Segmented
        options={[
          { value: 'expense', label: 'Expense' },
          { value: 'income', label: 'Income / refund' },
        ]}
        value={direction}
        onChange={setDirection}
        label="Transaction direction"
      />
      <input type="hidden" name="direction" value={direction} />

      <div className="amount-box">
        <label htmlFor="txAmount">{direction === 'expense' ? 'Amount spent' : 'Amount received'}</label>
        <div className="amount-input-wrap">
          <span>₹</span>
          <input
            id="txAmount"
            name="amount"
            data-autofocus
            type="number"
            inputMode="decimal"
            min="0.01"
            max="999999999999"
            step="0.01"
            placeholder="0.00"
            required
            value={amount}
            onChange={e => setAmount(e.target.value)}
          />
        </div>
        {!item && (
          <div className="preset-row" role="group" aria-label="Quick amount additions">
            {AMOUNT_PRESETS.map(preset => (
              <button
                type="button"
                key={preset}
                className="chip-btn"
                onClick={() => bumpAmount(preset)}
              >
                +₹{preset.toLocaleString('en-IN')}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="form-grid">
        <div className="field full">
          <label htmlFor="txTitle">Description</label>
          <input
            className="input"
            id="txTitle"
            name="title"
            required
            maxLength="100"
            placeholder={direction === 'expense' ? 'Coffee, groceries, cab…' : 'Salary, cashback, refund…'}
            defaultValue={item?.title || ''}
          />
        </div>

        <div className="field full">
          <label id="txCategoryLabel">Category</label>
          <input type="hidden" name="category" value={selectedCategory} />
          <div className="category-chips" role="radiogroup" aria-labelledby="txCategoryLabel">
            {options.map(cat => (
              <button
                type="button"
                key={cat.id}
                role="radio"
                aria-checked={selectedCategory === cat.id}
                className={`cat-chip ${selectedCategory === cat.id ? 'selected' : ''}`}
                onClick={() => setSelectedCategory(cat.id)}
              >
                <CategoryIcon vault={vault} id={cat.id} />
                <span>{cat.name}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="field full">
          <label htmlFor="txDate">Date</label>
          <input
            className="input"
            id="txDate"
            name="date"
            type="date"
            required
            defaultValue={item ? localDate(item.dateMs) : localDate(new Date())}
          />
        </div>
      </div>

      <details className="more-details" open={Boolean(item?.notes || item?.tags?.length)}>
        <summary>
          Notes &amp; tags <span>Optional</span>
          <Icon name="chevron" size={14} />
        </summary>
        <div className="form-grid">
          <div className="field full">
            <label htmlFor="txNotes">Note</label>
            <textarea
              className="textarea"
              id="txNotes"
              name="notes"
              rows="2"
              maxLength="1000"
              placeholder="Context for later"
              defaultValue={item?.notes || ''}
            />
          </div>
          <div className="field full">
            <label htmlFor="txTags">Tags</label>
            <input
              className="input"
              id="txTags"
              name="tags"
              placeholder="work, weekend, travel"
              defaultValue={item?.tags?.join(', ') || ''}
            />
            <small className="field-help">Separate tags with commas.</small>
          </div>
        </div>
      </details>

      {item?.sourceIdentifier && (
        <input type="hidden" name="sourceIdentifier" value={item.sourceIdentifier} />
      )}

      <FormActions onClose={onClose} busy={busy} label={item ? 'Save changes' : 'Save transaction'} />
    </form>
  );
}
