/**
 * Root application shell combining:
 * - Windows 7 Aero Glass Window (Title Bar + Command Bar + Status Bar)
 * - Bottom Aero Taskbar with Start Orb & System Tray
 * - Global keyboard shortcuts (`⌘/Ctrl+K` Search, `N` New Entry)
 * - Accessible dialogs & toast feedback
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ACCENT_PRESETS,
  APP_META,
  PAGES,
  loadAccentId,
  saveAccentId,
} from './config/theme.js';
import * as storage from './storage.js';
import {
  billCategoryId,
  categories,
  categoryId,
  cents,
  clone,
  dayDiff,
  defaults,
  dueDate,
  exportData,
  fmtDate,
  money,
  prepareTransaction,
  transactions,
  uid,
  validateVault,
  vaultCategory,
} from './vault.js';
import Icon from './Icons.jsx';
import Taskbar from './components/Taskbar.jsx';
import {
  Brand,
  CategoryIcon,
  Empty,
  FormActions,
  Heading,
  Modal,
  Segmented,
  TransactionForm,
  TransactionList,
} from './UI.jsx';
import { SpendingChart } from './Charts.jsx';
import { Insights, Overview } from './Dashboard.jsx';
import { Activity, BillForm, Bills, Settings } from './Pages.jsx';

export { TransactionForm } from './UI.jsx';

const initialPage = () => {
  const hash = globalThis.location?.hash?.slice(1) || '';
  return PAGES.some(p => p.id === hash) ? hash : 'home';
};

/** Global quick search dialog with amount-band filter pills. */
function SearchDialog({ vault, items, onEdit, onClose }) {
  const [query, setQuery] = useState('');
  const [band, setBand] = useState('all');

  const found = items.filter(tx => {
    if (band === 'under500' && tx.amount >= 500) return false;
    if (band === 'mid' && (tx.amount < 500 || tx.amount > 2000)) return false;
    if (band === 'over2000' && tx.amount <= 2000) return false;
    const catName = categories(vault).find(c => c.id === categoryId(tx))?.name || '';
    const hay = [tx.title, catName, tx.notes, ...(tx.tags || []), String(tx.amount)].join(' ').toLowerCase();
    return hay.includes(query.toLowerCase().trim());
  });

  return (
    <>
      <div className="search-field" style={{ marginBottom: 10 }}>
        <Icon name="search" size={17} />
        <input
          className="input"
          data-autofocus
          type="search"
          aria-label="Search transactions"
          placeholder="Purchase, category, note, or tag…"
          value={query}
          onChange={e => setQuery(e.target.value)}
        />
      </div>

      <div className="preset-row" style={{ justifyContent: 'flex-start', marginTop: 0 }} role="group" aria-label="Filter by amount">
        {[
          { id: 'all', label: 'Any amount' },
          { id: 'under500', label: 'Under ₹500' },
          { id: 'mid', label: '₹500 – ₹2,000' },
          { id: 'over2000', label: 'Over ₹2,000' },
        ].map(opt => (
          <button
            type="button"
            key={opt.id}
            className={`chip-btn ${band === opt.id ? 'active' : ''}`}
            aria-pressed={band === opt.id}
            onClick={() => setBand(opt.id)}
          >
            {opt.label}
          </button>
        ))}
      </div>

      <div className="search-results">
        {found.slice(0, 40).map(tx => (
          <button
            type="button"
            key={tx.id}
            className="tx-row"
            style={{ width: 'calc(100% + 16px)' }}
            onClick={() => onEdit(tx.id)}
          >
            <CategoryIcon vault={vault} id={categoryId(tx)} />
            <span className="tx-info">
              <span className="tx-title">{tx.title}</span>
              <span className="tx-meta">
                {categories(vault).find(c => c.id === categoryId(tx))?.name || 'Other'} ·{' '}
                {fmtDate(tx.dateMs, { day: 'numeric', month: 'short', year: 'numeric' })}
              </span>
            </span>
            <strong className={`tx-amount ${tx.isExpense === false ? 'income' : ''}`}>
              {tx.isExpense === false ? '+' : '−'}
              {money(tx.amount)}
            </strong>
          </button>
        ))}
        {!found.length && <Empty title="No matches">Try a different keyword or amount range.</Empty>}
      </div>

      <div className="search-footer">
        <span>
          {found.length} {found.length === 1 ? 'match' : 'matches'}
          {found.length > 40 ? ' · first 40 shown' : ''}
        </span>
        <button type="button" className="text-button" onClick={onClose}>
          Done
        </button>
      </div>
    </>
  );
}

export default function App({ bootstrapVault = null, bootstrapPage = null } = {}) {
  const [vault, setVault] = useState(bootstrapVault || defaults);
  const vaultRef = useRef(vault);
  const [ready, setReady] = useState(Boolean(bootstrapVault));
  const [legacyEncrypted, setLegacyEncrypted] = useState(false);
  const [page, setPage] = useState(bootstrapPage || initialPage);
  const [modal, setModal] = useState(null);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);

  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);

  const [accentId, setAccentId] = useState(loadAccentId);
  const [isLight, setIsLight] = useState(false);

  // Analytical screen filters
  const [horizon, setHorizon] = useState('Month');
  const [period, setPeriod] = useState('Month');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [trendCat, setTrendCat] = useState('all');
  const [chartIndex, setChartIndex] = useState(null);

  const all = useMemo(() => transactions(vault).sort((a, b) => b.dateMs - a.dateMs), [vault]);

  const notify = useCallback((message, action) => {
    clearTimeout(toastTimer.current);
    setToast({ message, action });
    toastTimer.current = setTimeout(() => setToast(null), action ? 8000 : 4200);
  }, []);

  const close = useCallback(() => {
    setModal(null);
    setFormError('');
  }, []);

  const open = useCallback(value => {
    setFormError('');
    setModal(value);
  }, []);

  const updateVault = useCallback(next => {
    vaultRef.current = next;
    setVault(next);
  }, []);

  const navigate = useCallback(next => {
    setPage(next);
    setModal(null);
    setFormError('');
    if (location.hash !== `#${next}`) history.pushState({ page: next }, '', `#${next}`);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  const edit = id => open({ type: 'transaction', id });

  // Hydrate vault from IndexedDB and wire browser history navigation.
  useEffect(() => {
    let active = true;
    if (!bootstrapVault) {
      storage
        .initialize()
        .then(result => {
          if (!active) return;
          if (result.legacyEncrypted) {
            setLegacyEncrypted(true);
            setError(
              'An older passphrase-encrypted vault was detected. Because encryption was removed, reset this vault or restore an unencrypted JSON backup to continue.'
            );
          } else {
            updateVault(result.vault);
            const action = new URL(location.href).searchParams.get('action');
            if (action === 'add') open({ type: 'transaction' });
            if (action === 'search') open({ type: 'search' });
          }
          setReady(true);
        })
        .catch(err => {
          if (!active) return;
          setError(`${err.message} Changes cannot be saved until local storage is available.`);
          setReady(true);
        });
    }

    const syncHash = () => {
      const next = location.hash.slice(1);
      if (PAGES.some(p => p.id === next)) {
        setPage(next);
        setModal(null);
      }
    };
    window.addEventListener('hashchange', syncHash);
    window.addEventListener('popstate', syncHash);
    return () => {
      active = false;
      clearTimeout(toastTimer.current);
      window.removeEventListener('hashchange', syncHash);
      window.removeEventListener('popstate', syncHash);
    };
  }, [bootstrapVault, open, updateVault]);

  // Apply Dark / Light Aero theme and system theme-color meta tag.
  useEffect(() => {
    const media = window.matchMedia?.('(prefers-color-scheme: dark)');
    const apply = () => {
      const light = vault.appThemeMode === 'light' || (vault.appThemeMode === 'system' && media && !media.matches);
      setIsLight(Boolean(light));
      document.body.classList.toggle('theme-light', Boolean(light));
      document.body.classList.toggle('theme-dark', !light);
      document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute('content', light ? '#dce8f8' : '#070a10');
    };
    apply();
    media?.addEventListener?.('change', apply);
    return () => media?.removeEventListener?.('change', apply);
  }, [vault.appThemeMode]);

  // Apply live customizable Samsung pop accent preset onto `:root`.
  useEffect(() => {
    const preset = ACCENT_PRESETS.find(p => p.id === accentId) || ACCENT_PRESETS[0];
    const root = document.documentElement.style;
    root.setProperty('--accent', preset.primary);
    root.setProperty('--accent-hover', preset.primaryHover);
    root.setProperty('--accent-soft', preset.primarySoft);
    root.setProperty('--accent-glow', preset.glow);
    root.setProperty('--accent-gradient', preset.gradient);
    saveAccentId(preset.id);
  }, [accentId]);

  // Lock body scroll while modal dialog is open.
  useEffect(() => {
    if (!modal) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [modal]);

  // Global keyboard shortcuts: Cmd/Ctrl+K for search, N for quick add.
  useEffect(() => {
    if (!ready) return;
    const onKey = e => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        open({ type: 'search' });
      }
      if (
        !modal &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        e.key === 'n' &&
        !e.target.closest('input,select,textarea,[contenteditable="true"]')
      ) {
        e.preventDefault();
        open({ type: 'transaction' });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [modal, ready, open]);

  // Transactional save wrapper with optimistic guard and clear error reporting.
  const commit = useCallback(
    async (updater, message, action) => {
      if (busyRef.current) return false;
      busyRef.current = true;
      setBusy(true);
      setFormError('');
      try {
        const next = typeof updater === 'function' ? updater(clone(vaultRef.current)) : updater;
        const saved = await storage.saveVault(next);
        updateVault(saved);
        setLegacyEncrypted(false);
        setError('');
        if (message) notify(message, action);
        return true;
      } catch (err) {
        const text = `Could not save: ${err.message} Previous records were retained.`;
        setError(text);
        setFormError(text);
        return false;
      } finally {
        busyRef.current = false;
        setBusy(false);
      }
    },
    [notify, updateVault]
  );

  const confirm = (title, description, label, run, danger = true) =>
    open({ type: 'confirm', title, description, label, run, danger });

  const saveTransaction = async (form, item) => {
    let prepared;
    try {
      prepared = prepareTransaction(vaultRef.current, form, item);
    } catch (err) {
      setFormError(err.message);
      return;
    }
    if (prepared.duplicate) {
      edit(prepared.duplicate.id);
      notify('This payment reference already exists.');
      return;
    }
    const candidate = prepared.candidate;
    const saved = await commit(
      next => ({
        ...next,
        expenses: [...next.expenses.filter(t => t.id !== candidate.id), candidate],
      }),
      item ? 'Transaction updated.' : 'Transaction saved.',
      { label: 'View', run: () => edit(candidate.id) }
    );
    if (saved) close();
  };

  const deleteTransaction = id => {
    const original = vaultRef.current.expenses.find(t => t.id === id);
    if (!original) return;
    confirm(
      'Delete transaction?',
      `Remove “${original.title}” (${money(original.amount)}) from your records?`,
      'Delete',
      async () => {
        const ok = await commit(
          next => ({ ...next, expenses: next.expenses.filter(t => t.id !== id) }),
          'Transaction deleted.',
          {
            label: 'Undo',
            run: async () => {
              const restored = await commit(
                next => ({
                  ...next,
                  expenses: next.expenses.some(t => t.id === id) ? next.expenses : [...next.expenses, original],
                }),
                'Transaction restored.'
              );
              if (restored) setToast(null);
            },
          }
        );
        if (ok) close();
      }
    );
  };

  const saveBill = async (form, item) => {
    const title = String(form.get('title') || '').trim();
    const amount = cents(form.get('amount')) / 100;
    const dueDay = Number(form.get('dueDay'));
    const cat = String(form.get('category') || '');
    if (!title || !Number.isFinite(amount) || amount <= 0 || !Number.isInteger(dueDay) || dueDay < 1 || dueDay > 31) {
      setFormError('Enter a name, positive amount, and due day from 1 to 31.');
      return;
    }
    const bill = {
      ...(item || {}),
      id: item?.id || uid(),
      title,
      amount,
      dueDay,
      category: vaultCategory(vaultRef.current, cat, item?.category),
      isPaid: form.has('isPaid'),
    };
    const saved = await commit(
      next => ({
        ...next,
        recurringBills: [...next.recurringBills.filter(b => b.id !== bill.id), bill],
      }),
      item ? 'Bill updated.' : 'Bill added.'
    );
    if (saved) close();
  };

  const deleteBill = bill =>
    confirm(
      'Remove bill?',
      `Remove “${bill.title}” from recurring commitments? Existing transactions remain untouched.`,
      'Remove bill',
      async () => {
        if (
          await commit(
            next => ({ ...next, recurringBills: next.recurringBills.filter(x => x.id !== bill.id) }),
            'Bill removed.'
          )
        ) {
          close();
        }
      }
    );

  const markBill = bill => {
    if (!bill) {
      confirm(
        'Start new bill cycle?',
        'Mark all recurring bills unpaid for the next monthly cycle?',
        'Reset cycle',
        async () => {
          if (
            await commit(
              next => ({ ...next, recurringBills: next.recurringBills.map(x => ({ ...x, isPaid: false })) }),
              'New bill cycle started.'
            )
          ) {
            close();
          }
        },
        false
      );
      return;
    }
    commit(
      next => ({
        ...next,
        recurringBills: next.recurringBills.map(x => (x.id === bill.id ? { ...x, isPaid: !bill.isPaid } : x)),
      }),
      bill.isPaid ? 'Bill marked unpaid.' : 'Bill marked paid.'
    );
  };

  const saveBudget = async form => {
    const budget = Number(form.get('budget'));
    const day = Number(form.get('day'));
    if (!Number.isFinite(budget) || budget < 0 || !Number.isInteger(day) || day < 1 || day > 28) {
      notify('Enter a valid budget and cycle start day (1–28).');
      return;
    }
    await commit(next => ({ ...next, monthlyBudget: budget, cycleStartDay: day }), 'Budget updated.');
  };

  const saveCategory = async (form, item) => {
    const name = String(form.get('name') || '').trim();
    const icon = String(form.get('icon') || '✦').trim() || '✦';
    const color = String(form.get('color') || '#2b7fff');
    if (!name) {
      setFormError('Enter a category name.');
      return;
    }
    const cat = {
      ...(item || {}),
      id: item?.id || uid(),
      displayName: name,
      sfSymbol: icon,
      colorHex: color,
      isCustom: true,
    };
    const saved = await commit(next => {
      next.customCategories = [...next.customCategories.filter(x => x.id !== cat.id), cat];
      next.expenses = next.expenses.map(t =>
        categoryId(t) === cat.id ? { ...t, category: vaultCategory(next, cat.id, t.category) } : t
      );
      next.recurringBills = next.recurringBills.map(b =>
        billCategoryId(b) === cat.id ? { ...b, category: vaultCategory(next, cat.id, b.category) } : b
      );
      return next;
    }, item ? 'Category updated.' : 'Category created.');
    if (saved) close();
  };

  const deleteCategory = cat =>
    confirm(
      'Remove category?',
      `“${cat.displayName || cat.name}” will be removed and its entries moved to Other.`,
      'Remove category',
      async () => {
        if (
          await commit(
            next => ({
              ...next,
              customCategories: next.customCategories.filter(x => x.id !== cat.id),
              expenses: next.expenses.map(t => (categoryId(t) === cat.id ? { ...t, category: 'other' } : t)),
              recurringBills: next.recurringBills.map(b =>
                billCategoryId(b) === cat.id ? { ...b, category: 'other' } : b
              ),
            }),
            'Category removed.'
          )
        ) {
          close();
        }
      }
    );

  const exportBackup = () => {
    const blob = new Blob([exportData(vaultRef.current)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = APP_META.backupFileName;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    notify('Backup exported.');
  };

  const importBackup = async file => {
    if (!file) return;
    try {
      const candidate = validateVault(JSON.parse(await file.text()));
      confirm(
        'Restore backup?',
        `${candidate.expenses.length} transactions and ${candidate.recurringBills.length} bills will replace local records.`,
        'Restore',
        async () => {
          if (await commit(candidate, 'Backup restored.')) close();
        }
      );
    } catch (err) {
      open({ type: 'message', title: 'Invalid backup file', description: err.message });
    }
  };

  const eraseAll = () =>
    confirm(
      'Delete all local data?',
      'Transactions, bills, custom categories, and preferences will be permanently cleared from this browser.',
      'Delete everything',
      async () => {
        if (busyRef.current) return;
        busyRef.current = true;
        setBusy(true);
        try {
          updateVault(await storage.erase());
          setLegacyEncrypted(false);
          close();
          setError('');
          notify('Local data cleared.');
        } catch (err) {
          setFormError(err.message);
        } finally {
          busyRef.current = false;
          setBusy(false);
        }
      }
    );

  const toggleTheme = () =>
    commit(next => ({ ...next, appThemeMode: isLight ? 'dark' : 'light' }));

  const upcoming = (vault.recurringBills || [])
    .filter(b => !b.isPaid && dayDiff(new Date(), dueDate(b)) <= 7)
    .sort((a, b) => dueDate(a) - dueDate(b));

  const currentPageMeta = PAGES.find(p => p.id === page) || PAGES[0];
  const txItem = modal?.type === 'transaction' && modal.id ? all.find(t => t.id === modal.id) : null;
  const billItem = modal?.type === 'bill' ? (vault.recurringBills || []).find(b => b.id === modal.id) : null;
  const catItem = modal?.type === 'category' ? (vault.customCategories || []).find(c => c.id === modal.id) : null;

  if (!ready) {
    return (
      <div className="loading-screen">
        <Brand />
        <span className="loading-track" />
        <span>Opening {APP_META.name}…</span>
      </div>
    );
  }

  return (
    <>
      <div className="desktop-stage" inert={modal ? true : undefined}>
        <a className="skip-link" href="#window-content">
          Skip to content
        </a>

        {/* Windows 7 Aero Glass Application Window */}
        <main className="aero-window">
          <header className="window-titlebar">
            <div className="window-breadcrumb">
              <a
                className="window-brand-link"
                href="#home"
                onClick={e => {
                  e.preventDefault();
                  navigate('home');
                }}
                aria-label="Well Spent home"
              >
                <Brand />
              </a>
              <Icon name="chevron" size={14} />
              <strong>{currentPageMeta.label}</strong>
            </div>

            <div className="window-actions">
              <button
                type="button"
                className="title-search"
                onClick={() => open({ type: 'search' })}
                aria-label="Search transactions"
              >
                <Icon name="search" size={14} />
                <span>Search ledger…</span>
                <kbd>⌘K</kbd>
              </button>
              <span className="window-dot-status">
                <span className="live-dot" />
                Local vault
              </span>
              <button
                type="button"
                className="icon-button"
                onClick={toggleTheme}
                aria-label="Toggle theme"
                title={isLight ? 'Switch to Aero Dark' : 'Switch to Aero Light'}
              >
                <Icon name={isLight ? 'moon' : 'sun'} size={15} />
              </button>
            </div>
          </header>

          {/* Explorer-style Command Bar */}
          <div className="command-bar">
            <div className="command-group">
              <button type="button" className="cmd-btn primary" onClick={() => open({ type: 'transaction' })}>
                <Icon name="plus" size={15} />
                New entry
              </button>
              <button type="button" className="cmd-btn" onClick={() => open({ type: 'bill' })}>
                <Icon name="bills" size={15} />
                Add bill
              </button>
              <button type="button" className="cmd-btn" onClick={exportBackup}>
                <Icon name="download" size={15} />
                Export JSON
              </button>
            </div>

            {page === 'home' && (
              <div className="command-group">
                <Segmented
                  label="Overview period"
                  options={[
                    { value: 'Today', label: 'Today' },
                    { value: 'Week', label: 'Week' },
                    { value: 'Month', label: 'Cycle' },
                  ]}
                  value={horizon}
                  onChange={setHorizon}
                />
              </div>
            )}
          </div>

          <div className="window-body" id="window-content" tabIndex="-1" key={page}>
            {error && (
              <div className="notice" role="alert">
                <Icon name="shield" size={18} />
                <div>
                  <strong>Storage notice</strong>
                  <div>{error}</div>
                  {legacyEncrypted && (
                    <button
                      type="button"
                      className="button danger small"
                      style={{ marginTop: 10 }}
                      onClick={eraseAll}
                    >
                      Reset device vault
                    </button>
                  )}
                </div>
              </div>
            )}

            {page === 'home' && (
              <Overview
                vault={vault}
                all={all}
                horizon={horizon}
                Heading={Heading}
                TransactionList={TransactionList}
                SpendingChart={SpendingChart}
                upcoming={upcoming}
                onAdd={() => open({ type: 'transaction' })}
                onSearch={() => navigate('activity')}
                onEdit={edit}
                onDelete={deleteTransaction}
                onBills={() => navigate('bills')}
                onTrends={(p, i) => {
                  setPeriod(p);
                  setChartIndex(i);
                  setTrendCat('all');
                  navigate('trends');
                }}
                onBudget={() => navigate('settings')}
              />
            )}

            {page === 'activity' && (
              <Activity
                vault={vault}
                items={all}
                onAdd={() => open({ type: 'transaction' })}
                onEdit={edit}
                onDelete={deleteTransaction}
              />
            )}

            {page === 'trends' && (
              <Insights
                vault={vault}
                all={all}
                period={period}
                setPeriod={setPeriod}
                start={start}
                setStart={setStart}
                end={end}
                setEnd={setEnd}
                trendCat={trendCat}
                setTrendCat={setTrendCat}
                chartIndex={chartIndex}
                setChartIndex={setChartIndex}
                Heading={Heading}
                TransactionList={TransactionList}
                SpendingChart={SpendingChart}
                onEdit={edit}
                onDelete={deleteTransaction}
              />
            )}

            {page === 'bills' && (
              <Bills
                vault={vault}
                onAdd={() => open({ type: 'bill' })}
                onEdit={id => open({ type: 'bill', id })}
                onDelete={deleteBill}
                onPaid={markBill}
              />
            )}

            {page === 'settings' && (
              <Settings
                vault={vault}
                busy={busy}
                accentId={accentId}
                onAccent={setAccentId}
                onBudget={saveBudget}
                onTheme={val => commit(next => ({ ...next, appThemeMode: val }), 'Appearance updated.')}
                onCategory={id => open({ type: 'category', id })}
                onDeleteCategory={deleteCategory}
                onExport={exportBackup}
                onImport={importBackup}
                onErase={eraseAll}
              />
            )}
          </div>

          {/* Windows 7 Status Bar */}
          <footer className="window-statusbar">
            <div className="status-group">
              <span>
                <span className="live-dot" />
                Saved locally · IndexedDB
              </span>
              <span>{all.length} {all.length === 1 ? 'record' : 'records'}</span>
              <span>{(vault.recurringBills || []).length} {(vault.recurringBills || []).length === 1 ? 'bill' : 'bills'}</span>
            </div>
            <span>iOS backup compatible · Offline ready</span>
          </footer>
        </main>

        {/* Bottom Aero Taskbar & Start Menu */}
        <Taskbar
          page={page}
          isLight={isLight}
          accentId={accentId}
          onNavigate={navigate}
          onAdd={() => open({ type: 'transaction' })}
          onSearch={() => open({ type: 'search' })}
          onExport={exportBackup}
          onToggleTheme={toggleTheme}
          onAccentChange={setAccentId}
        />
      </div>

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          <span className="toast-icon">
            <Icon name="check" size={14} />
          </span>
          <span>{toast.message}</span>
          {toast.action && (
            <button type="button" onClick={toast.action.run}>
              {toast.action.label}
            </button>
          )}
          <button type="button" className="subtle-icon" onClick={() => setToast(null)} aria-label="Dismiss">
            <Icon name="close" size={14} />
          </button>
        </div>
      )}

      {modal && (
        <Modal
          key={`${modal.type}-${modal.id || ''}`}
          title={
            modal.type === 'transaction'
              ? txItem
                ? 'Edit transaction'
                : 'New transaction'
              : modal.type === 'bill'
                ? billItem
                  ? 'Edit bill'
                  : 'Add recurring bill'
                : modal.type === 'search'
                  ? 'Search ledger'
                  : modal.type === 'category'
                    ? catItem
                      ? 'Edit category'
                      : 'New category'
                    : modal.title
          }
          subtitle={
            modal.type === 'transaction'
              ? 'Log an expense or income entry.'
              : modal.type === 'bill'
                ? 'Track a monthly recurring commitment.'
                : modal.type === 'search'
                  ? 'Filter instantly by keyword or amount band.'
                  : modal.type === 'category'
                    ? 'Customize category name, symbol, and pop color.'
                    : modal.description
          }
          onClose={close}
        >
          {dismiss => (
            <>
              {formError && (
                <div className="form-error" role="alert">
                  {formError}
                </div>
              )}

              {modal.type === 'transaction' && (
                <TransactionForm
                  key={modal.id || 'new'}
                  vault={vault}
                  item={txItem}
                  busy={busy}
                  onClose={dismiss}
                  onSave={saveTransaction}
                />
              )}

              {modal.type === 'bill' && (
                <BillForm vault={vault} item={billItem} busy={busy} onClose={dismiss} onSave={saveBill} />
              )}

              {modal.type === 'search' && (
                <SearchDialog vault={vault} items={all} onEdit={edit} onClose={dismiss} />
              )}

              {modal.type === 'category' && (
                <form
                  onSubmit={e => {
                    e.preventDefault();
                    saveCategory(new FormData(e.currentTarget), catItem);
                  }}
                >
                  <div className="form-grid">
                    <div className="field full">
                      <label htmlFor="categoryName">Category name</label>
                      <input
                        className="input"
                        id="categoryName"
                        name="name"
                        required
                        maxLength="40"
                        placeholder="e.g. Fitness, Pets, Coffee"
                        defaultValue={catItem?.displayName || catItem?.name || ''}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="categoryIcon">Symbol / Emoji</label>
                      <input
                        className="input"
                        id="categoryIcon"
                        name="icon"
                        maxLength="8"
                        defaultValue={catItem?.sfSymbol || catItem?.icon || '✦'}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="categoryColor">Color</label>
                      <input
                        className="input color-input"
                        id="categoryColor"
                        name="color"
                        type="color"
                        defaultValue={/^#[0-9a-f]{6}$/i.test(catItem?.colorHex || '') ? catItem.colorHex : '#2b7fff'}
                      />
                    </div>
                  </div>
                  <FormActions busy={busy} onClose={dismiss} label={catItem ? 'Save changes' : 'Add category'} />
                </form>
              )}

              {modal.type === 'confirm' && (
                <form
                  onSubmit={e => {
                    e.preventDefault();
                    modal.run();
                  }}
                >
                  <FormActions busy={busy} onClose={dismiss} danger={modal.danger} label={modal.label} />
                </form>
              )}

              {modal.type === 'message' && (
                <div className="modal-actions">
                  <button type="button" className="button" onClick={dismiss}>
                    Got it
                  </button>
                </div>
              )}
            </>
          )}
        </Modal>
      )}
    </>
  );
}
