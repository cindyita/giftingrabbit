import { hasToken } from './api.js';
import { html, render, $ } from './ui.js';

const routes = [];
let currentCleanup = null;
let renderId = 0;

/**
 * path: '/exchange/:id'
 * options: { public, guestOnly, tab, back, title }
 */
export function route(path, page, options = {}) {
  const keys = [];
  const pattern = new RegExp('^' + path.replace(/:(\w+)/g, (_, k) => (keys.push(k), '([^/]+)')) + '$');
  routes.push({ path, pattern, keys, page, ...options });
}

export function navigate(path, { replace = false } = {}) {
  const hash = '#' + path;
  if (replace) {
    history.replaceState(null, '', hash);
    handle();
  } else if (location.hash === hash) {
    handle();
  } else {
    location.hash = hash;
  }
}

export function currentPath() {
  return location.hash.replace(/^#/, '') || '/home';
}

export function isRootTab() {
  const r = match(currentPath());
  return !r || !!r.route.tab || !!r.route.guestOnly;
}

function match(path) {
  for (const r of routes) {
    const m = path.match(r.pattern);
    if (m) {
      const params = {};
      r.keys.forEach((k, i) => (params[k] = decodeURIComponent(m[i + 1])));
      return { route: r, params };
    }
  }
  return null;
}

async function handle() {
  const path = currentPath();
  const found = match(path);

  if (!found) return navigate(hasToken() ? '/home' : '/login', { replace: true });
  const { route: r, params } = found;

  if (!r.public && !hasToken()) return navigate('/login', { replace: true });
  if (r.guestOnly && hasToken()) return navigate('/home', { replace: true });

  if (currentCleanup) {
    try {
      currentCleanup();
    } catch (e) {}
    currentCleanup = null;
  }

  const id = ++renderId;
  const app = document.getElementById('app');
  app.dataset.layout = r.guestOnly ? 'guest' : 'main';

  render(
    app,
    html`
      ${r.guestOnly
        ? ''
        : html`<header class="topbar">
            ${r.back
              ? html`<button class="icon-btn" id="back-btn" aria-label="Atrás"><i class="fa-solid fa-chevron-left"></i></button>`
              : html`<img src="img/logo_sq.png" class="topbar-logo" alt="Gifting Rabbit" />`}
            <h1 id="page-title">${r.title || ''}</h1>
            <div id="page-actions" class="topbar-actions"></div>
          </header>`}
      <main id="view" class="view"></main>
      ${r.tab
        ? html`<nav class="tabbar">
            ${tab('/home', 'fa-gift', 'Intercambios', r.tab)}
            ${tab('/games', 'fa-dice', 'Juegos', r.tab)}
            ${tab('/profile', 'fa-user', 'Mi perfil', r.tab)}
            ${tab('/settings', 'fa-gear', 'Ajustes', r.tab)}
          </nav>`
        : ''}
    `
  );

  $('#back-btn')?.addEventListener('click', () => goBack());

  const ctx = {
    params,
    setTitle: (t) => {
      const el = $('#page-title');
      if (el) el.textContent = t;
    },
    setActions: (tpl) => {
      const el = $('#page-actions');
      if (el) render(el, tpl);
      return el;
    },
    isCurrent: () => id === renderId,
    onCleanup: (fn) => (currentCleanup = fn),
  };

  window.scrollTo(0, 0);
  await r.page($('#view'), ctx);
}

function tab(path, icon, label, active) {
  return html`<a href="#${path}" class="tab ${active === path ? 'active' : ''}">
    <i class="fa-solid ${icon}"></i><span>${label}</span>
  </a>`;
}

export function goBack() {
  if (history.length > 1) history.back();
  else navigate('/home');
}

export function startRouter() {
  window.addEventListener('hashchange', handle);
  handle();
}
