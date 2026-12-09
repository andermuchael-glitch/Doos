/**
 * Modular Window Manager skeleton for Doos OS.
 * Can be gradually adopted to replace the inline logic in script.js.
 *
 * Usage (after bundling or import):
 *   const wm = createWindowManager();
 *   const win = wm.open('notepad', { title: 'Nova nota' });
 */

export function createWindowManager(options = {}) {
  const windows = new Map();
  let zIndex = options.initialZ || 20;
  let seq = 0;

  function createWindowElement(id, app, opts = {}) {
    const el = document.createElement('div');
    el.className = 'window';
    el.dataset.id = id;
    el.style.zIndex = ++zIndex;
    el.innerHTML = `
      <header class="window-titlebar">
        <span class="window-icon">${app.icon || '📄'}</span>
        <span class="window-title">${opts.title || app.title || 'Janela'}</span>
        <div class="window-controls">
          <button data-action="min" title="Minimizar">–</button>
          <button data-action="max" title="Maximizar">□</button>
          <button data-action="close" title="Fechar">×</button>
        </div>
      </header>
      <div class="window-body"></div>
    `;
    // Basic drag (can be improved)
    const title = el.querySelector('.window-titlebar');
    let dragging = false, ox = 0, oy = 0;
    title.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button')) return;
      dragging = true;
      ox = e.clientX - el.offsetLeft;
      oy = e.clientY - el.offsetTop;
      el.setPointerCapture(e.pointerId);
    });
    title.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      el.style.left = (e.clientX - ox) + 'px';
      el.style.top = (e.clientY - oy) + 'px';
    });
    title.addEventListener('pointerup', () => { dragging = false; });

    el.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      const action = btn.dataset.action;
      if (action === 'close') close(id);
      if (action === 'min') minimize(id);
      if (action === 'max') maximize(id);
    });

    return el;
  }

  function open(appId, opts = {}) {
    const id = `win-${++seq}`;
    const app = options.apps?.[appId] || { title: appId, icon: '📄' };
    const el = createWindowElement(id, app, opts);
    const layer = document.getElementById('window-layer') || document.body;
    layer.appendChild(el);
    windows.set(id, { id, appId, el, minimized: false });
    focus(id);
    return { id, el };
  }

  function focus(id) {
    const win = windows.get(id);
    if (!win) return;
    win.el.style.zIndex = ++zIndex;
    // Emit event for taskbar update if needed
    window.dispatchEvent(new CustomEvent('doos:window-focus', { detail: { id } }));
  }

  function close(id) {
    const win = windows.get(id);
    if (win) {
      win.el.remove();
      windows.delete(id);
      window.dispatchEvent(new CustomEvent('doos:window-close', { detail: { id } }));
    }
  }

  function minimize(id) {
    const win = windows.get(id);
    if (win) {
      win.minimized = true;
      win.el.hidden = true;
    }
  }

  function maximize(id) {
    const win = windows.get(id);
    if (!win) return;
    const el = win.el;
    if (el.dataset.maximized) {
      el.style.width = el.dataset.prevW;
      el.style.height = el.dataset.prevH;
      el.style.left = el.dataset.prevL;
      el.style.top = el.dataset.prevT;
      delete el.dataset.maximized;
    } else {
      el.dataset.prevW = el.style.width;
      el.dataset.prevH = el.style.height;
      el.dataset.prevL = el.style.left;
      el.dataset.prevT = el.style.top;
      el.style.width = '100%';
      el.style.height = '100%';
      el.style.left = '0';
      el.style.top = '0';
      el.dataset.maximized = '1';
    }
  }

  return { open, close, focus, minimize, maximize, windows };
}
