/**
 * Central application configuration.
 *
 * Customize currency, built-in categories, accent palettes, quick-amount
 * presets, and navigation destinations in one place without touching views.
 */

export const APP_META = {
  name: 'Well Spent',
  tagline: 'Private local finance cockpit',
  storageDb: 'well-spent-local',
  storageStore: 'data',
  storageKey: 'vault',
  backupFileName: 'well_spent_vault.json',
};

export const LOCALE_CONFIG = {
  locale: 'en-IN',
  currencyCode: 'INR',
  currencySymbol: '₹',
  maxFractionDigits: 2,
};

/**
 * Samsung One UI-inspired pop accent palettes.
 * Stored locally under `localStorage` so the iOS JSON vault contract stays clean.
 */
export const ACCENT_PRESETS = [
  {
    id: 'samsung-blue',
    name: 'One Blue',
    shortName: 'Blue',
    primary: '#2b7fff',
    primaryHover: '#4591ff',
    primarySoft: 'rgba(43, 127, 255, 0.16)',
    glow: 'rgba(43, 127, 255, 0.36)',
    gradient: 'linear-gradient(135deg, #2b7fff 0%, #38b6ff 100%)',
  },
  {
    id: 'mint-pulse',
    name: 'Mint Pulse',
    shortName: 'Mint',
    primary: '#00c896',
    primaryHover: '#19dda9',
    primarySoft: 'rgba(0, 200, 150, 0.16)',
    glow: 'rgba(0, 200, 150, 0.34)',
    gradient: 'linear-gradient(135deg, #00b88a 0%, #2de0b0 100%)',
  },
  {
    id: 'berry-pop',
    name: 'Berry Pop',
    shortName: 'Berry',
    primary: '#ff4769',
    primaryHover: '#ff6482',
    primarySoft: 'rgba(255, 71, 105, 0.16)',
    glow: 'rgba(255, 71, 105, 0.34)',
    gradient: 'linear-gradient(135deg, #ff3d62 0%, #ff7a59 100%)',
  },
  {
    id: 'iris-violet',
    name: 'Iris Glow',
    shortName: 'Iris',
    primary: '#7c5cff',
    primaryHover: '#947aff',
    primarySoft: 'rgba(124, 92, 255, 0.17)',
    glow: 'rgba(124, 92, 255, 0.36)',
    gradient: 'linear-gradient(135deg, #7048ff 0%, #a78bfa 100%)',
  },
  {
    id: 'mango-gold',
    name: 'Mango Pop',
    shortName: 'Mango',
    primary: '#ff9f1a',
    primaryHover: '#ffb347',
    primarySoft: 'rgba(255, 159, 26, 0.17)',
    glow: 'rgba(255, 159, 26, 0.34)',
    gradient: 'linear-gradient(135deg, #ff8f00 0%, #ffbe3b 100%)',
  },
];

export const DEFAULT_ACCENT_ID = 'samsung-blue';

/** Quick-addition amount chips displayed inside the transaction entry dialog. */
export const AMOUNT_PRESETS = [50, 100, 250, 500, 1000];

/**
 * Built-in categories mapped to consistent icon keys and Samsung pop hues.
 * IDs match the companion iOS app JSON backup contract.
 */
export const BUILT_IN_CATEGORIES = [
  { id: 'food', name: 'Food & dining', icon: 'coffee', color: '#ff8a2b' },
  { id: 'transport', name: 'Transport', icon: 'transport', color: '#2b7fff' },
  { id: 'utilities', name: 'Utilities', icon: 'bolt', color: '#00b4d8' },
  { id: 'entertainment', name: 'Entertainment', icon: 'spark', color: '#ffbe0b' },
  { id: 'health', name: 'Health', icon: 'health', color: '#ff4769' },
  { id: 'shopping', name: 'Shopping', icon: 'bag', color: '#8f65ff' },
  { id: 'housing', name: 'Housing', icon: 'house', color: '#00c896' },
  { id: 'investment', name: 'Investment', icon: 'trends', color: '#10b981' },
  { id: 'other', name: 'Other', icon: 'wallet', color: '#7b879e' },
];

/** Ordered chart palette aligned with the Samsung pop color system. */
export const CHART_COLORS = [
  '#2b7fff',
  '#00c896',
  '#ff4769',
  '#ff9f1a',
  '#7c5cff',
  '#00b4d8',
  '#10b981',
  '#f472b6',
  '#94a3b8',
];

/** Primary application screens shown in the Aero taskbar and Start Menu. */
export const PAGES = [
  { id: 'home', label: 'Overview', short: 'Home', icon: 'home', desc: 'Control cockpit & runway' },
  { id: 'activity', label: 'Transactions', short: 'Ledger', icon: 'activity', desc: 'Search, filter & edit entries' },
  { id: 'trends', label: 'Insights', short: 'Insights', icon: 'trends', desc: 'Deep spending diagnostics' },
  { id: 'bills', label: 'Bills', short: 'Bills', icon: 'bills', desc: 'Recurring monthly commitments' },
  { id: 'settings', label: 'Settings', short: 'Settings', icon: 'settings', desc: 'Budget, colors & backups' },
];

/** Read persisted UI accent preset safely (works in SSR tests and restricted browsers). */
export function loadAccentId() {
  try {
    const saved = globalThis.localStorage?.getItem('well-spent-accent');
    return ACCENT_PRESETS.some(p => p.id === saved) ? saved : DEFAULT_ACCENT_ID;
  } catch {
    return DEFAULT_ACCENT_ID;
  }
}

/** Persist selected UI accent preset safely. */
export function saveAccentId(id) {
  try {
    globalThis.localStorage?.setItem('well-spent-accent', id);
  } catch {
    // Ignore storage quota or private-mode errors for purely cosmetic preference.
  }
}
