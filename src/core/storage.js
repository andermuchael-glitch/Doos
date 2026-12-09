/**
 * Doos OS Storage Abstraction
 * Prefers OPFS (Origin Private File System) when available for better
 * performance with binary files and larger quotas.
 * Falls back to IndexedDB (existing behavior).
 *
 * Usage:
 *   const fs = await getFileSystem();
 *   await writeFile(fs, 'documentos/nota.txt', 'conteúdo');
 *   const data = await readFile(fs, 'documentos/nota.txt');
 */

export async function getFileSystem() {
  if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.getDirectory) {
    try {
      const root = await navigator.storage.getDirectory();
      return { type: 'opfs', root };
    } catch (e) {
      console.warn('OPFS not available, falling back to IndexedDB:', e);
    }
  }

  // Fallback: open or reuse the existing Doos IndexedDB
  const db = await openIndexedDB();
  return { type: 'idb', db };
}

function openIndexedDB() {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) {
      reject(new Error('IndexedDB não disponível'));
      return;
    }
    const req = indexedDB.open('doos-os', 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('files')) db.createObjectStore('files', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('tasks')) db.createObjectStore('tasks', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta', { keyPath: 'key' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function writeFile(fs, path, content) {
  if (fs.type === 'opfs') {
    const parts = path.split('/').filter(Boolean);
    let dir = fs.root;
    for (let i = 0; i < parts.length - 1; i++) {
      dir = await dir.getDirectoryHandle(parts[i], { create: true });
    }
    const fileName = parts[parts.length - 1];
    const fileHandle = await dir.getFileHandle(fileName, { create: true });
    const writable = await fileHandle.createWritable();
    await writable.write(content);
    await writable.close();
    return;
  }

  // IndexedDB fallback
  const id = path;
  const value = {
    id,
    content: typeof content === 'string' ? content : await blobToBase64(content),
    type: content instanceof Blob ? content.type : 'text/plain',
    updated: Date.now()
  };
  await idbPut(fs.db, 'files', value);
}

export async function readFile(fs, path) {
  if (fs.type === 'opfs') {
    const parts = path.split('/').filter(Boolean);
    let dir = fs.root;
    for (let i = 0; i < parts.length - 1; i++) {
      dir = await dir.getDirectoryHandle(parts[i]);
    }
    const fileHandle = await dir.getFileHandle(parts[parts.length - 1]);
    const file = await fileHandle.getFile();
    return file; // File/Blob
  }

  const record = await idbGet(fs.db, 'files', path);
  if (!record) return null;
  if (record.content && record.type && record.type !== 'text/plain') {
    return base64ToBlob(record.content, record.type);
  }
  return record.content;
}

export async function listFiles(fs, dirPath = '') {
  if (fs.type === 'opfs') {
    const parts = dirPath.split('/').filter(Boolean);
    let dir = fs.root;
    for (const p of parts) dir = await dir.getDirectoryHandle(p);
    const entries = [];
    for await (const [name, handle] of dir.entries()) {
      entries.push({ name, kind: handle.kind, path: dirPath ? `${dirPath}/${name}` : name });
    }
    return entries;
  }

  const all = await idbGetAll(fs.db, 'files');
  return all
    .filter(r => !dirPath || r.id.startsWith(dirPath))
    .map(r => ({ name: r.id.split('/').pop(), path: r.id, kind: 'file' }));
}

export async function deleteFile(fs, path) {
  if (fs.type === 'opfs') {
    const parts = path.split('/').filter(Boolean);
    let dir = fs.root;
    for (let i = 0; i < parts.length - 1; i++) {
      dir = await dir.getDirectoryHandle(parts[i]);
    }
    await dir.removeEntry(parts[parts.length - 1]);
    return;
  }
  await idbDelete(fs.db, 'files', path);
}

// --- IndexedDB helpers ---
function idbPut(db, store, value) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readwrite');
    tx.objectStore(store).put(value);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function idbGet(db, store, key) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readonly');
    const req = tx.objectStore(store).get(key);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function idbGetAll(db, store) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readonly');
    const req = tx.objectStore(store).getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

function idbDelete(db, store, key) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readwrite');
    tx.objectStore(store).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function blobToBase64(blob) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result.split(',')[1]);
    reader.readAsDataURL(blob);
  });
}

function base64ToBlob(base64, type) {
  const bin = atob(base64);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new Blob([arr], { type });
}
