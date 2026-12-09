/**
 * Lazy loading for heavy Doos apps.
 * Apps listed in LAZY_APPS are only initialized when first opened.
 *
 * Usage (after including the bundle):
 *   // In script.js, replace or wrap openApp:
 *   const originalOpenApp = openApp;
 *   openApp = async function(name, ...args) {
 *     if (LAZY_APPS.has(name) && !loadedApps.has(name)) {
 *       await loadApp(name);
 *       loadedApps.add(name);
 *     }
 *     return originalOpenApp(name, ...args);
 *   };
 */

const LAZY_APPS = new Set([
  'bible',
  'games',
  'browser',
  'office',
  'office-doc',
  'office-slides',
  'radio',
  'pdf',
  'spreadsheet'
]);

const loadedApps = new Set();
const loading = new Map();

async function loadApp(name) {
  if (loadedApps.has(name) || loading.has(name)) {
    return loading.get(name);
  }
  const promise = (async () => {
    // Placeholder: in a fully modular setup this would be:
    // await import(`./apps/${name}.js`);
    // For now we just mark as loaded and log (the logic remains in script.js)
    console.log(`[Doos] Lazy loading app: ${name}`);
    // Simulate network / parse delay for demo
    await new Promise(r => setTimeout(r, 50));
    loadedApps.add(name);
  })();
  loading.set(name, promise);
  try {
    await promise;
  } finally {
    loading.delete(name);
  }
  return promise;
}

export function isLazy(name) {
  return LAZY_APPS.has(name);
}

export function isLoaded(name) {
  return loadedApps.has(name);
}

export async function ensureAppLoaded(name) {
  if (LAZY_APPS.has(name)) await loadApp(name);
}

// Optional: expose globally when bundled as IIFE
export const DoosLazy = { ensureAppLoaded, isLazy, isLoaded, LAZY_APPS };
