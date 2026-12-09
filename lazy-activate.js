// Normaliza a API gerada pelo esbuild e confirma que o módulo está disponível.
// A abertura dos aplicativos é integrada no openApp local de script.js.
(function activateLazy() {
  const exported = window.DoosLazy;
  if (exported?.DoosLazy) window.DoosLazy = exported.DoosLazy;
  if (window.DoosLazy?.isLazy && window.DoosLazy?.ensureAppLoaded) {
    window.DoosLazyReady = true;
    console.log('[Doos] Módulo de carregamento sob demanda disponível.');
  } else {
    console.warn('[Doos] Módulo lazy não disponível; os aplicativos continuarão funcionando normalmente.');
  }
})();
