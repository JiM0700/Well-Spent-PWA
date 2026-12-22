# Well Spent PWA

A React and Vite spending tracker with a private local vault. Records stay in this browser profile; there is no account, telemetry, or server sync.

## Develop

Requires Node.js 22.12+ and npm. In this folder:

```sh
npm install
npm run dev
```

Open <http://localhost:8000>. Vite uses port 8000 so records from the previous local server remain on the same browser origin. Build and preview the installable offline PWA with:

```sh
npm run build
npm run preview
```

Serve through Vite (`npm run dev` or `npm run preview`). Opening the project’s `index.html` directly or serving this source folder with `python3 -m http.server` sends uncompiled JSX and will not start React. If an old server owns port 8000, stop it before starting Vite. You can also serve the built `dist/` folder with any static server.

Run the storage, transaction, analytics, and screen rendering checks with `npm test`.

Deploy the contents of `dist/` over HTTPS. The production build includes a service worker that caches the React app shell and generated assets. After an update, open the app online once so the new service worker can install. The old plain JavaScript app is retained at `legacy/app.js` for reference only.

## Deploy with GitHub Pages

The workflow at `.github/workflows/deploy-pages.yml` builds the app and deploys `dist/` whenever a commit is pushed to `main`. It can also be started from the Actions tab with **Run workflow**.

1. Create a GitHub repository and push this project's `main` branch to it.
2. Either open **Settings → Pages** and set **Build and deployment → Source** to **GitHub Actions**, or let the workflow enable Pages by adding a `PAGES_ENABLEMENT_TOKEN` repository secret under **Settings → Secrets and variables → Actions**. That token must belong to a repository administrator and have permission to enable Pages: use a classic PAT with the `repo` scope, or a fine-grained PAT with **Pages: Read and write** and **Administration: Read and write** for this repository.
3. Open **Actions** and run **Deploy to GitHub Pages**, or push to `main`. The workflow deploys `dist/`. When it succeeds, the site URL appears in the deployment job and in **Settings → Pages**.

The Vite build uses relative asset paths so it works at either a repository Pages URL or a root Pages URL. GitHub Pages serves the app over HTTPS. The app stores transactions in the visitor's browser; uploading code does not upload anyone's vault. A Pages URL is a different browser origin from `localhost:8000`, so existing local records will not appear there automatically. Export a JSON backup from the old URL and restore it on the Pages URL if you want those records there. Keep that backup private because exported JSON is unencrypted.

## Existing data and backups

The React app reads the same IndexedDB database (`well-spent-local`), store (`data`), and `vault` key as the previous PWA. Passphrase encryption has been removed to keep the interface streamlined; if an older encrypted envelope (`well-spent-encrypted-v1`) is detected in IndexedDB, the app refuses to overwrite it and prompts you to reset the vault or restore an unencrypted JSON backup.

Settings can export and restore the iOS-compatible `well_spent_vault.json` format (preserving unknown fields, `sourceIdentifier`, custom categories, and Apple Cocoa epoch timestamps). Restore validates the whole file and asks before replacing existing records. Exported JSON backups are **not encrypted** — keep a private copy; clearing browser data removes local records.

## Customize

Central configuration lives in `src/config/theme.js` (currency, locale, built-in categories, quick-amount presets, navigation screens, and 5 Samsung-inspired pop accent palettes: One Blue, Mint Pulse, Berry Pop, Iris Glow, Mango Pop). Modular design tokens and Aero glass styles live under `src/styles/`.

## Use

The interface renders inside a Windows 7 Aero Glass workspace window with a bottom-docked Taskbar, Start Orb, two-column Start Menu popover, live System Tray clock, and five screens: Overview, Transactions, Insights, Bills, and Settings.

- **Overview** focuses on forward-looking telemetry: safe daily runway, burn pace index, savings rate / budget retained, fixed bills load, glossy budget progress bar, cycle-end forecast, budget runway, and fair like-for-like elapsed-period comparisons.
- **Insights** provides non-redundant diagnostics: median vs mean skew, top category concentration, weekend intensity multiplier, largest outlier share, spending over time, category breakdown, cash flow, weekday averages, budget pace curve, 12-week spending heatmap with no-spend streaks, and biggest category movers.
- **Transactions** supports search, category and direction filters, date periods, daily expense subtotals, editing, and deletion with undo. Search globally with **⌘/Ctrl K**, or press **N** outside an input to add an entry.
- **Bills** tracks recurring monthly commitments and paid status. Marking a bill paid does not add a transaction; log its payment separately to include it in spending totals.
- **Settings** contains budget and cycle controls, Aero Dark / Aero Light / System appearance, 5 live pop accent colors, custom categories, JSON backups, and local data deletion.

Low-usage options (paste payment message capture, passphrase lock/encryption, notifications, vibration, and sound effects) have been removed from the interface and runtime. Existing vault fields and backup formats remain compatible.
