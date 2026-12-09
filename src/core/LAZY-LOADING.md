# Lazy Loading de Apps Pesados

O arquivo `src/core/lazy-apps.js` define quais apps devem ser carregados sob demanda.

## Apps atualmente marcados como lazy
- bible
- games
- browser
- office / office-doc / office-slides
- radio
- pdf
- spreadsheet

## Como ativar no script.js

Depois que o bundle `lazy-apps.bundle.js` for incluído na página, envolva a função `openApp` existente:

```js
const originalOpenApp = openApp;
openApp = async function(name, ...args) {
  if (window.DoosLazy && DoosLazy.isLazy(name)) {
    await DoosLazy.ensureAppLoaded(name);
  }
  return originalOpenApp(name, ...args);
};
```

## Próximo passo real
Quando os apps forem extraídos para arquivos separados (`src/apps/bible.js`, etc.), substitua o placeholder em `loadApp` por:

```js
await import(`./apps/${name}.js`);
```

Isso reduz o tamanho inicial do `script.js` e acelera o boot.
