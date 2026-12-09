// Ativa o lazy-loading envolvendo a função openApp depois que o script.js carrega.
// Inclua este arquivo depois de script.js ou use defer.

(function activateLazy() {
  if (!window.DoosLazy) {
    console.warn('[Doos] DoosLazy não encontrado. Certifique-se de que lazy-apps.bundle.js foi carregado.');
    return;
  }

  const tryWrap = () => {
    if (typeof window.openApp === 'function' && !window.openApp.__lazyWrapped) {
      const original = window.openApp;
      window.openApp = async function(name, opts) {
        if (DoosLazy.isLazy(name)) {
          await DoosLazy.ensureAppLoaded(name);
        }
        return original.call(this, name, opts);
      };
      window.openApp.__lazyWrapped = true;
      console.log('[Doos] Lazy loading ativado para apps pesados.');
      return true;
    }
    return false;
  };

  if (!tryWrap()) {
    const observer = new MutationObserver(() => {
      if (tryWrap()) observer.disconnect();
    });
    observer.observe(document.documentElement, { childList: true, subtree: true });
    // Fallback timeout
    setTimeout(() => {
      tryWrap();
      observer.disconnect();
    }, 5000);
  }
})();
