# Storage Layer (OPFS + IndexedDB)

This module provides a unified file system API that prefers the modern **Origin Private File System (OPFS)** when available.

## Why OPFS?
- Better performance for binary files (images, PDFs, music, ZIPs)
- Larger practical quotas than IndexedDB in many browsers
- Native File/Blob handles (no base64 round-trips)
- Works offline

## Adoption plan
1. Import the helpers in the existing code:
   ```js
   import { getFileSystem, writeFile, readFile, listFiles, deleteFile } from './src/core/storage.js';
   ```
2. Replace direct IndexedDB calls gradually (start with the Explorer and Gallery).
3. Add a setting “Usar armazenamento avançado (OPFS)” that switches the backend.
4. Offer a one-time migration from the old IndexedDB `files` store.

The current `script.js` continues to work unchanged. This is a drop-in improvement path.
