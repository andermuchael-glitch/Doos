/**
 * Helpers to gradually integrate the new OPFS storage into the existing Explorer app.
 * Can be called from script.js once DoosStorage is available globally.
 *
 * Example:
 *   if (window.DoosStorage) {
 *     const fs = await DoosStorage.getFileSystem();
 *     const files = await DoosStorage.listFiles(fs);
 *     // render files in the Explorer UI
 *   }
 */

export async function listExplorerFiles(dirPath = '') {
  if (!window.DoosStorage) {
    console.warn('DoosStorage not loaded yet');
    return [];
  }
  const fs = await window.DoosStorage.getFileSystem();
  return window.DoosStorage.listFiles(fs, dirPath);
}

export async function saveExplorerFile(path, content) {
  if (!window.DoosStorage) throw new Error('DoosStorage not available');
  const fs = await window.DoosStorage.getFileSystem();
  await window.DoosStorage.writeFile(fs, path, content);
  return true;
}

export async function loadExplorerFile(path) {
  if (!window.DoosStorage) throw new Error('DoosStorage not available');
  const fs = await window.DoosStorage.getFileSystem();
  return window.DoosStorage.readFile(fs, path);
}

export async function removeExplorerFile(path) {
  if (!window.DoosStorage) throw new Error('DoosStorage not available');
  const fs = await window.DoosStorage.getFileSystem();
  await window.DoosStorage.deleteFile(fs, path);
  return true;
}

// Simple migration helper from old IndexedDB records (can be called once)
export async function migrateFromIndexedDB() {
  if (!window.DoosStorage) return { migrated: 0 };
  const fs = await window.DoosStorage.getFileSystem();
  if (fs.type !== 'opfs') return { migrated: 0, reason: 'OPFS not available' };

  // This assumes the old store is still accessible; adapt as needed
  try {
    const db = await new Promise((resolve, reject) => {
      const req = indexedDB.open('doos-os', 1);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    const tx = db.transaction('files', 'readonly');
    const all = await new Promise((resolve) => {
      const req = tx.objectStore('files').getAll();
      req.onsuccess = () => resolve(req.result || []);
    });

    let migrated = 0;
    for (const record of all) {
      if (record.id && record.content) {
        const content = record.type && record.type !== 'text/plain'
          ? base64ToBlob(record.content, record.type)
          : record.content;
        await window.DoosStorage.writeFile(fs, record.id, content);
        migrated++;
      }
    }
    return { migrated };
  } catch (e) {
    console.warn('Migration skipped or failed:', e);
    return { migrated: 0, error: e.message };
  }
}

function base64ToBlob(base64, type) {
  const bin = atob(base64);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new Blob([arr], { type });
}
