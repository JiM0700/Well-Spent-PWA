/**
 * Local IndexedDB vault persistence with serialized writes, read-back
 * verification, and automatic rollback on failure.
 *
 * Passphrase encryption was removed to keep the app lean and frictionless.
 * If an older AES-GCM encrypted envelope (`well-spent-encrypted-v1`) is found,
 * initialization refuses to overwrite it silently and returns `legacyEncrypted: true`.
 */

import { APP_META } from './config/theme.js';
import { clone, defaults } from './vault.js';

const LEGACY_ENCRYPTED_FORMAT = 'well-spent-encrypted-v1';

let db = null;
let writeQueue = Promise.resolve();

function openDB() {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) {
      reject(new Error('IndexedDB is unavailable in this browser.'));
      return;
    }
    const request = indexedDB.open(APP_META.storageDb, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames?.contains?.(APP_META.storageStore)) {
        request.result.createObjectStore(APP_META.storageStore);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Could not open local database.'));
  });
}

function readRaw() {
  return new Promise((resolve, reject) => {
    const request = db
      .transaction(APP_META.storageStore)
      .objectStore(APP_META.storageStore)
      .get(APP_META.storageKey);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Could not read local vault.'));
  });
}

function writeRaw(value) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(APP_META.storageStore, 'readwrite');
    tx.objectStore(APP_META.storageStore).put(value, APP_META.storageKey);
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error || new Error('Could not write local vault.'));
    tx.onabort = () => reject(tx.error || new Error('Local write was aborted.'));
  });
}

/** Initialize IndexedDB and hydrate the saved vault snapshot. */
export async function initialize() {
  db = await openDB();
  const saved = await readRaw();
  if (saved?.format === LEGACY_ENCRYPTED_FORMAT) {
    return {
      legacyEncrypted: true,
      vault: defaults(),
    };
  }
  return {
    legacyEncrypted: false,
    vault: saved ? { ...defaults(), ...saved } : defaults(),
  };
}

/**
 * Persist a new vault snapshot safely.
 * Writes are queued sequentially, verified via read-back, and rolled back if verification fails.
 */
export function saveVault(value) {
  const candidate = clone(value);
  const operation = writeQueue.then(async () => {
    if (!db) throw new Error('Local storage is unavailable.');
    const previous = await readRaw();
    let wrote = false;
    try {
      await writeRaw(candidate);
      wrote = true;
      const stored = await readRaw();
      if (JSON.stringify(stored) !== JSON.stringify(candidate)) {
        throw new Error('Saved data could not be verified.');
      }
      return candidate;
    } catch (error) {
      if (wrote && previous !== undefined) {
        try {
          await writeRaw(previous);
        } catch (rollbackError) {
          throw new Error(`Save verification and rollback failed: ${rollbackError.message}`);
        }
      }
      throw error;
    }
  });
  writeQueue = operation.catch(() => {});
  return operation;
}

/** Permanently clear local vault records back to clean defaults. */
export async function reset() {
  await writeQueue;
  await writeRaw(defaults());
  return defaults();
}

export const erase = reset;
