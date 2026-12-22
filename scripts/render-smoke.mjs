import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { join, relative, resolve } from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { transformWithOxc } from 'vite';
import { dateToApple, defaults } from '../src/vault.js';

async function copyTransformed(srcRoot, outRoot, currentDir = srcRoot) {
  for (const entry of await readdir(currentDir, { withFileTypes: true })) {
    const srcPath = join(currentDir, entry.name);
    const relPath = relative(srcRoot, srcPath);
    if (entry.isDirectory()) {
      if (entry.name.startsWith('.render-test-') || entry.name === 'styles') continue;
      await mkdir(join(outRoot, relPath), { recursive: true });
      await copyTransformed(srcRoot, outRoot, srcPath);
      continue;
    }
    if (!/\.(jsx|js)$/.test(entry.name)) continue;
    const content = await readFile(srcPath, 'utf8');
    if (entry.name.endsWith('.jsx')) {
      const transformed = await transformWithOxc(content, srcPath);
      const outPath = join(outRoot, relPath.replace(/\.jsx$/, '.mjs'));
      await writeFile(outPath, transformed.code.replace(/(['"])(\.\.?\/[^'"]+)\.jsx\1/g, '$1$2.mjs$1'));
    } else {
      const outPath = join(outRoot, relPath);
      await writeFile(outPath, content.replace(/(['"])(\.\.?\/[^'"]+)\.jsx\1/g, '$1$2.mjs$1'));
    }
  }
}

test('all Aero Pop screens render populated and empty vaults without removed features', async () => {
  const source = resolve(fileURLToPath(new URL('../src/', import.meta.url)));
  const output = await mkdtemp(resolve(source, '.render-test-'));
  try {
    await copyTransformed(source, output);
    const { default: App, TransactionForm } = await import(pathToFileURL(resolve(output, 'App.mjs')).href);

    const vault = {
      ...defaults(),
      expenses: [
        {
          id: 'render-1',
          title: 'Coffee',
          amount: 280,
          category: 'food',
          date: dateToApple(new Date()),
          isExpense: true,
          notes: '',
          tags: [],
        },
      ],
      recurringBills: [
        { id: 'bill-1', title: 'Internet', amount: 999, category: 'utilities', dueDay: 5, isPaid: false },
      ],
    };
    const before = structuredClone(vault);

    const expected = {
      home: 'Safe daily runway',
      activity: 'Coffee',
      bills: 'Internet',
      trends: 'Median purchase',
      settings: 'Accent color',
    };

    for (const [page, needle] of Object.entries(expected)) {
      const markup = renderToStaticMarkup(React.createElement(App, { bootstrapVault: vault, bootstrapPage: page }));
      assert.ok(markup.includes(needle), `${page} failed to render ${needle}`);
      assert.ok(
        !/Paste a payment|Paste UPI|Set a passphrase|Passphrase protection|Spending digest|Vibration|Sound effects/i.test(
          markup
        ),
        `${page} exposes a removed feature`
      );
      const emptyMarkup = renderToStaticMarkup(
        React.createElement(App, { bootstrapVault: defaults(), bootstrapPage: page })
      );
      assert.ok(emptyMarkup.includes('well spent'), `${page} failed with an empty vault`);
    }

    assert.deepEqual(vault, before, 'rendering must not modify the dataset');

    const form = renderToStaticMarkup(React.createElement(TransactionForm, { vault, onSave: () => {}, onClose: () => {} }));
    assert.ok(form.includes('type="submit"'));
    assert.ok(form.includes('Save transaction'));
    assert.ok(form.includes('name="date"'));
    assert.ok(form.includes('name="direction"'));
  } finally {
    await rm(output, { recursive: true, force: true });
  }
});
