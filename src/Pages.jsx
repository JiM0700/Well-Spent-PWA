/**
 * Ledger, Recurring Bills, and Settings screens.
 *
 * Removed passphrase encryption and paste-capture UI to keep the experience
 * crisp and focused. Added live Samsung pop accent customization in Settings.
 */

import React, { useEffect, useMemo, useState } from 'react';
import { ACCENT_PRESETS } from './config/theme.js';
import Icon from './Icons.jsx';
import {
  AeroProgress,
  CategoryIcon,
  CategorySelect,
  Empty,
  FormActions,
  Heading,
  KpiCard,
  Segmented,
  TransactionList,
} from './UI.jsx';
import {
  billCategoryId,
  categories,
  category,
  categoryId,
  cents,
  dueDate,
  fmtDate,
  inRange,
  money,
  periodRange,
} from './vault.js';

/** Full searchable & filterable transaction ledger. */
export function Activity({ vault, items, onAdd, onEdit, onDelete, initialQuery = '' }) {
  const [limit, setLimit] = useState(25);
  const [query, setQuery] = useState(initialQuery);
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [direction, setDirection] = useState('all');
  const [period, setPeriod] = useState('All time');

  const filtered = useMemo(() => {
    const range = period === 'All time' ? null : periodRange(vault, period);
    const q = query.toLowerCase().trim();
    return items.filter(tx => {
      if (range && !inRange(tx, ...range)) return false;
      if (categoryFilter !== 'all' && categoryId(tx) !== categoryFilter) return false;
      if (direction === 'expense' && tx.isExpense !== true) return false;
      if (direction === 'income' && tx.isExpense !== false) return false;
      if (!q) return true;
      const hay = [tx.title, category(vault, categoryId(tx)).name, tx.notes, ...(tx.tags || []), String(tx.amount)]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [items, vault, query, categoryFilter, direction, period]);

  useEffect(() => setLimit(25), [query, categoryFilter, direction, period]);

  const expense = filtered.filter(t => t.isExpense === true).reduce((s, t) => s + cents(t.amount), 0) / 100;
  const income = filtered.filter(t => t.isExpense === false).reduce((s, t) => s + cents(t.amount), 0) / 100;
  const hasFilter = query || categoryFilter !== 'all' || direction !== 'all' || period !== 'All time';

  const reset = () => {
    setQuery('');
    setCategoryFilter('all');
    setDirection('all');
    setPeriod('All time');
  };

  return (
    <>
      <Heading
        kicker="Ledger · Full History"
        title="Transactions"
        description="Search, filter, edit, and organize every recorded entry."
      >
        <button type="button" className="button" onClick={onAdd}>
          <Icon name="plus" size={17} />
          Add transaction
        </button>
      </Heading>

      <section className="panel">
        <div className="toolbar-row">
          <div className="search-field">
            <Icon name="search" size={17} />
            <input
              className="input"
              type="search"
              aria-label="Search transactions"
              placeholder="Search title, category, note, or tag…"
              value={query}
              onChange={e => setQuery(e.target.value)}
            />
          </div>
          <select
            className="select"
            style={{ width: 148 }}
            aria-label="Transaction period"
            value={period}
            onChange={e => setPeriod(e.target.value)}
          >
            {['All time', 'Today', 'Week', 'Month', 'Quarter', 'Year'].map(opt => (
              <option key={opt}>{opt}</option>
            ))}
          </select>
        </div>

        <div className="toolbar-row">
          <Segmented
            label="Transaction type"
            options={[
              { value: 'all', label: 'All' },
              { value: 'expense', label: 'Expenses' },
              { value: 'income', label: 'Income' },
            ]}
            value={direction}
            onChange={setDirection}
          />
          <select
            className="select"
            style={{ maxWidth: 190 }}
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={e => setCategoryFilter(e.target.value)}
          >
            <option value="all">All categories</option>
            {categories(vault).map(c => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          {hasFilter && (
            <button type="button" className="text-button" onClick={reset}>
              Reset filters
            </button>
          )}
        </div>

        <div className="summary-strip">
          <span>
            Showing<strong>{filtered.length}</strong>
          </span>
          <span>
            Out<strong>{money(expense)}</strong>
          </span>
          <span>
            In<strong className="positive">{money(income)}</strong>
          </span>
        </div>

        <TransactionList
          vault={vault}
          items={filtered.slice(0, limit)}
          onEdit={onEdit}
          onDelete={onDelete}
          empty={hasFilter ? 'Try adjusting or resetting your filters.' : 'Add your first transaction to begin.'}
        />

        {filtered.length > limit && (
          <div className="load-more">
            <span>
              Showing {limit} of {filtered.length}
            </span>
            <button type="button" className="button secondary small" onClick={() => setLimit(n => n + 25)}>
              Show 25 more
            </button>
          </div>
        )}
      </section>
    </>
  );
}

/** Recurring monthly bills & subscription tracker. */
export function Bills({ vault, onAdd, onEdit, onDelete, onPaid }) {
  const [view, setView] = useState('all');
  const [query, setQuery] = useState('');

  const bills = vault.recurringBills || [];
  const total = bills.reduce((s, b) => s + cents(b.amount), 0) / 100;
  const paid = bills.filter(b => b.isPaid).reduce((s, b) => s + cents(b.amount), 0) / 100;
  const paidCount = bills.filter(b => b.isPaid).length;
  const unpaidCount = bills.length - paidCount;

  const visible = bills
    .filter(
      b =>
        (view === 'all' || (view === 'paid' ? b.isPaid : !b.isPaid)) &&
        b.title.toLowerCase().includes(query.toLowerCase())
    )
    .sort((a, b) => Number(a.isPaid) - Number(b.isPaid) || dueDate(a) - dueDate(b));

  return (
    <>
      <Heading
        kicker="Commitments · Monthly"
        title="Bills & subscriptions"
        description="Track fixed monthly outflows and cycle payment status."
      >
        <button type="button" className="button" onClick={onAdd}>
          <Icon name="plus" size={17} />
          Add bill
        </button>
      </Heading>

      <div className="bills-summary">
        <section className="panel bill-hero">
          <span className="card-eyebrow">Monthly commitment</span>
          <strong>{money(total)}</strong>
          <span className="muted">
            {bills.length} recurring {bills.length === 1 ? 'bill' : 'bills'} · {money(total - paid)} left to pay
          </span>
          <AeroProgress value={paid} max={total || 1} color="var(--mint)" label="Bills paid progress" />
          <small className="muted">{total ? Math.round((paid / total) * 100) : 0}% marked paid</small>
        </section>

        <KpiCard
          label="Paid this cycle"
          value={money(paid)}
          note={`${paidCount} ${paidCount === 1 ? 'bill' : 'bills'} settled`}
          icon="check"
          tone="mint"
        />
        <KpiCard
          label="Still to pay"
          value={money(total - paid)}
          note={`${unpaidCount} ${unpaidCount === 1 ? 'bill' : 'bills'} remaining`}
          icon="calendar"
          tone="amber"
        />
      </div>

      <section className="panel">
        <div className="panel-head">
          <div>
            <span className="card-eyebrow">Monthly routine</span>
            <h2>Upcoming commitments</h2>
          </div>
          <Segmented
            label="Bill status"
            options={[
              { value: 'all', label: 'All' },
              { value: 'unpaid', label: 'To pay' },
              { value: 'paid', label: 'Paid' },
            ]}
            value={view}
            onChange={setView}
          />
        </div>

        <div className="search-field" style={{ maxWidth: 340, marginBottom: 12 }}>
          <Icon name="search" size={16} />
          <input
            className="input"
            type="search"
            aria-label="Search bills"
            placeholder="Find a bill…"
            value={query}
            onChange={e => setQuery(e.target.value)}
          />
        </div>

        <div>
          {visible.length ? (
            visible.map(bill => (
              <div className="bill-item" key={bill.id}>
                <CategoryIcon vault={vault} id={billCategoryId(bill)} />
                <button
                  type="button"
                  className="bill-info"
                  onClick={() => onEdit(bill.id)}
                  aria-label={`Edit ${bill.title}`}
                >
                  <strong>{bill.title}</strong>
                  <small>
                    {category(vault, billCategoryId(bill)).name} ·{' '}
                    {bill.isPaid ? 'Paid this cycle' : `Due ${fmtDate(dueDate(bill))}`}
                  </small>
                </button>
                <strong className="bill-amount">
                  {money(bill.amount)}
                  <small>/ month</small>
                </strong>
                <button
                  type="button"
                  className={`paid-toggle ${bill.isPaid ? 'checked' : ''}`}
                  aria-pressed={bill.isPaid}
                  onClick={() => onPaid(bill)}
                >
                  <Icon name="check" size={14} />
                  {bill.isPaid ? 'Paid' : 'Mark paid'}
                </button>
                <button
                  type="button"
                  className="subtle-icon"
                  aria-label={`Delete ${bill.title}`}
                  onClick={() => onDelete(bill)}
                >
                  <Icon name="close" size={15} />
                </button>
              </div>
            ))
          ) : (
            <Empty
              title={bills.length ? 'No matching bills' : 'No bills added yet'}
              icon="calendar"
              action={!bills.length ? 'Add your first bill' : undefined}
              onAction={onAdd}
            >
              {bills.length
                ? 'Try changing status filter or search.'
                : 'Track rent, internet, and recurring subscriptions.'}
            </Empty>
          )}
        </div>

        <p className="field-help" style={{ borderTop: '1px solid var(--line)', paddingTop: 12 }}>
          Marking a bill paid tracks its status only. Log the payment as a transaction to include it in spending totals.
        </p>

        {bills.some(b => b.isPaid) && (
          <button type="button" className="text-button" style={{ marginTop: 8 }} onClick={() => onPaid(null)}>
            Start new bill cycle <Icon name="arrow" size={14} />
          </button>
        )}
      </section>
    </>
  );
}

function SettingsCard({ icon, title, description, children }) {
  return (
    <section className="panel">
      <div className="settings-head">
        <span className="settings-icon">
          <Icon name={icon} size={18} />
        </span>
        <div>
          <h2>{title}</h2>
          {description && <p>{description}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

/** Focused Settings screen with budget, appearance, pop accents, categories & JSON backups. */
export function Settings({
  vault,
  busy,
  accentId,
  onAccent,
  onBudget,
  onTheme,
  onCategory,
  onDeleteCategory,
  onExport,
  onImport,
  onErase,
}) {
  return (
    <>
      <Heading
        kicker="Personalize · Control"
        title="Settings"
        description="Configure budget targets, Aero theme, pop accent colors, categories, and backups."
      />

      <div className="settings-grid">
        <div className="settings-stack">
          <SettingsCard icon="wallet" title="Budget & cycle" description="Set your monthly target and reset day.">
            <form
              key={`${vault.monthlyBudget}-${vault.cycleStartDay}`}
              onSubmit={e => {
                e.preventDefault();
                onBudget(new FormData(e.currentTarget));
              }}
            >
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="monthlyBudget">Monthly budget (₹)</label>
                  <input
                    className="input"
                    id="monthlyBudget"
                    name="budget"
                    type="number"
                    min="0"
                    max="999999999999"
                    step="0.01"
                    required
                    defaultValue={vault.monthlyBudget}
                  />
                </div>
                <div className="field">
                  <label htmlFor="cycleStart">Cycle starts on day</label>
                  <input
                    className="input"
                    id="cycleStart"
                    name="day"
                    type="number"
                    min="1"
                    max="28"
                    required
                    defaultValue={vault.cycleStartDay}
                  />
                </div>
              </div>
              <p className="field-help">Set budget to 0 to track spending without a cap.</p>
              <button type="submit" className="button small" style={{ marginTop: 12 }} disabled={busy}>
                Save budget
              </button>
            </form>
          </SettingsCard>

          <SettingsCard icon="sun" title="Appearance & pop color" description="Aero glass mode and vibrant accent.">
            <div className="theme-grid" role="group" aria-label="Theme mode">
              {[
                { id: 'dark', label: 'Aero Dark' },
                { id: 'light', label: 'Aero Light' },
                { id: 'system', label: 'System' },
              ].map(mode => (
                <button
                  type="button"
                  key={mode.id}
                  className={`theme-card ${vault.appThemeMode === mode.id ? 'selected' : ''}`}
                  aria-pressed={vault.appThemeMode === mode.id}
                  onClick={() => onTheme(mode.id)}
                  disabled={busy}
                >
                  <span className={`theme-swatch ${mode.id}`} />
                  <span>{mode.label}</span>
                </button>
              ))}
            </div>

            <div style={{ marginTop: 16 }}>
              <span className="card-eyebrow" style={{ marginBottom: 8 }}>
                Accent color
              </span>
              <div className="accent-grid" role="group" aria-label="Pop accent color">
                {ACCENT_PRESETS.map(preset => (
                  <button
                    type="button"
                    key={preset.id}
                    className={`accent-tile ${accentId === preset.id ? 'selected' : ''}`}
                    aria-pressed={accentId === preset.id}
                    onClick={() => onAccent(preset.id)}
                  >
                    <span className="accent-dot" style={{ background: preset.gradient }} />
                    <span>{preset.shortName || preset.name}</span>
                  </button>
                ))}
              </div>
            </div>
          </SettingsCard>
        </div>

        <div className="settings-stack">
          <SettingsCard icon="bag" title="Categories" description="Organize entries with custom names and colors.">
            <div className="cat-pill-list">
              {categories(vault)
                .filter(c => !(vault.customCategories || []).some(x => x.id === c.id))
                .map(c => (
                  <span className="cat-pill" key={c.id}>
                    <CategoryIcon vault={vault} id={c.id} />
                    {c.name}
                  </span>
                ))}
            </div>

            {(vault.customCategories || []).map(c => (
              <div className="cat-manage-row" key={c.id}>
                <CategoryIcon vault={vault} id={c.id} />
                <strong>{c.displayName || c.name}</strong>
                <button type="button" className="text-button" onClick={() => onCategory(c.id)}>
                  Edit
                </button>
                <button
                  type="button"
                  className="subtle-icon"
                  aria-label={`Delete category ${c.displayName || c.name}`}
                  onClick={() => onDeleteCategory(c)}
                >
                  <Icon name="close" size={15} />
                </button>
              </div>
            ))}

            <button
              type="button"
              className="button secondary small"
              style={{ marginTop: 10 }}
              onClick={() => onCategory()}
            >
              <Icon name="plus" size={15} />
              Add category
            </button>
          </SettingsCard>

          <SettingsCard icon="shield" title="Local data & backup" description="All records remain private in this browser.">
            <button type="button" className="backup-row" onClick={onExport}>
              <span className="settings-icon">
                <Icon name="download" size={17} />
              </span>
              <div>
                <strong>Export JSON backup</strong>
                <small>Download iOS-compatible well_spent_vault.json</small>
              </div>
              <Icon name="chevron" size={16} />
            </button>

            <label className="backup-row">
              <span className="settings-icon">
                <Icon name="upload" size={17} />
              </span>
              <div>
                <strong>Restore JSON backup</strong>
                <small>Validate and replace records from a saved file</small>
              </div>
              <Icon name="chevron" size={16} />
              <input
                className="file-input"
                type="file"
                accept="application/json,.json,.txt"
                aria-label="Restore a backup"
                onChange={e => {
                  onImport(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </label>

            <p className="field-help">Exported JSON files are unencrypted. Keep backups somewhere private.</p>
          </SettingsCard>

          <SettingsCard icon="trash" title="Clear device data" description="Permanently delete local transactions, bills, and preferences.">
            <button type="button" className="button danger small" onClick={onErase}>
              Delete all local data
            </button>
          </SettingsCard>
        </div>
      </div>
    </>
  );
}

/** Add/Edit recurring bill form. */
export function BillForm({ vault, item, busy, onClose, onSave }) {
  return (
    <form
      onSubmit={e => {
        e.preventDefault();
        onSave(new FormData(e.currentTarget), item);
      }}
    >
      <div className="form-grid">
        <div className="field full">
          <label htmlFor="billTitle">Bill or subscription</label>
          <input
            className="input"
            id="billTitle"
            name="title"
            maxLength="100"
            required
            placeholder="Rent, internet, streaming…"
            defaultValue={item?.title || ''}
          />
        </div>
        <div className="field">
          <label htmlFor="billAmount">Monthly amount (₹)</label>
          <input
            className="input"
            id="billAmount"
            name="amount"
            type="number"
            inputMode="decimal"
            min="0.01"
            max="999999999999"
            step="0.01"
            required
            defaultValue={item?.amount ?? ''}
          />
        </div>
        <div className="field">
          <label htmlFor="billDue">Due day (1–31)</label>
          <input
            className="input"
            id="billDue"
            name="dueDay"
            type="number"
            min="1"
            max="31"
            required
            defaultValue={item?.dueDay ?? 1}
          />
        </div>
        <div className="field full">
          <label htmlFor="billCategory">Category</label>
          <CategorySelect vault={vault} value={item ? billCategoryId(item) : 'utilities'} id="billCategory" />
        </div>
        <div className="field full">
          <label className="check-label">
            <input type="checkbox" name="isPaid" defaultChecked={item?.isPaid || false} />
            <span>Already paid this cycle</span>
          </label>
        </div>
      </div>
      <FormActions busy={busy} onClose={onClose} label={item ? 'Save changes' : 'Add bill'} />
    </form>
  );
}
