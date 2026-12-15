/* Utilidades de interfaz: plantillas con escape, avisos, diálogos y hojas inferiores. */

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

class Raw {
  constructor(s) {
    this.s = s;
  }
  toString() {
    return this.s;
  }
}
export const raw = (s) => new Raw(s);

function fmt(v) {
  if (v instanceof Raw) return v.s;
  if (Array.isArray(v)) return v.map(fmt).join('');
  if (v === false || v === null || v === undefined) return '';
  return esc(v);
}

/** Plantilla HTML: todo lo interpolado se escapa salvo lo que venga de html`` o raw(). */
export function html(strings, ...vals) {
  let out = '';
  strings.forEach((s, i) => {
    out += s;
    if (i < vals.length) out += fmt(vals[i]);
  });
  return new Raw(out);
}

export function render(el, tpl) {
  el.innerHTML = String(tpl);
}

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

/*-------- Avisos --------*/

export function toast(message, type = 'success') {
  const wrap = document.getElementById('toasts');
  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  const icon = { success: 'fa-circle-check', error: 'fa-circle-exclamation', info: 'fa-circle-info' }[type] || 'fa-circle-info';
  el.innerHTML = String(html`<i class="fa-solid ${icon}"></i><span>${message}</span>`);
  wrap.appendChild(el);
  requestAnimationFrame(() => el.classList.add('show'));
  setTimeout(() => {
    el.classList.remove('show');
    setTimeout(() => el.remove(), 300);
  }, 3200);
}

/*-------- Hoja inferior (formularios y menús) --------*/

export function sheet(content, { title = '', onMount } = {}) {
  return new Promise((resolve) => {
    const backdrop = document.createElement('div');
    backdrop.className = 'sheet-backdrop';
    backdrop.innerHTML = String(html`
      <div class="sheet" role="dialog" aria-modal="true">
        <div class="sheet-handle"></div>
        ${title ? html`<h3 class="sheet-title">${title}</h3>` : ''}
        <div class="sheet-body">${content}</div>
      </div>`);
    document.body.appendChild(backdrop);
    document.body.classList.add('no-scroll');
    requestAnimationFrame(() => backdrop.classList.add('show'));

    let closed = false;
    const close = (value) => {
      if (closed) return;
      closed = true;
      backdrop.classList.remove('show');
      document.body.classList.remove('no-scroll');
      setTimeout(() => backdrop.remove(), 250);
      window.removeEventListener('app:back', onBack);
      window.removeEventListener('hashchange', onNavigate);
      document.removeEventListener('keydown', onKey);
      resolve(value);
    };
    const onBack = (e) => {
      e.preventDefault();
      close(null);
    };
    const onNavigate = () => close(null);
    const onKey = (e) => {
      if (e.key === 'Escape') close(null);
    };
    window.addEventListener('app:back', onBack);
    window.addEventListener('hashchange', onNavigate);
    document.addEventListener('keydown', onKey);

    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) close(null);
    });
    const root = backdrop.querySelector('.sheet');
    root.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => close(null)));
    if (onMount) onMount(root, close);
  });
}

export function confirmDialog({ title, text = '', okText = 'Aceptar', danger = false }) {
  return sheet(
    html`
      ${text ? html`<p class="muted">${text}</p>` : ''}
      <div class="btn-row">
        <button class="btn btn-ghost" data-close>Cancelar</button>
        <button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-ok>${okText}</button>
      </div>`,
    {
      title,
      onMount: (root, close) => root.querySelector('[data-ok]').addEventListener('click', () => close(true)),
    }
  ).then((v) => v === true);
}

/** Menú de opciones: items = [{label, icon, value, danger}] */
export function actionSheet(title, items) {
  return sheet(
    html`<div class="menu-list">
      ${items.map(
        (it) => html`<button class="menu-item ${it.danger ? 'danger' : ''}" data-value="${it.value}">
          <i class="fa-solid ${it.icon}"></i><span>${it.label}</span>
        </button>`
      )}
      <button class="menu-item" data-close><i class="fa-solid fa-xmark"></i><span>Cancelar</span></button>
    </div>`,
    {
      title,
      onMount: (root, close) =>
        root.querySelectorAll('[data-value]').forEach((b) => b.addEventListener('click', () => close(b.dataset.value))),
    }
  );
}

/** Pone el botón en estado "cargando" mientras corre fn. */
export async function withLoading(button, fn) {
  const label = button.innerHTML;
  button.disabled = true;
  button.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i>';
  try {
    return await fn();
  } finally {
    button.disabled = false;
    button.innerHTML = label;
  }
}

/*-------- Fechas --------*/

/** Fecha del evento (YYYY-MM-DD) en español. */
export function formatDate(value) {
  if (!value) return '-';
  const d = new Date(String(value).slice(0, 10) + 'T12:00:00');
  if (isNaN(d)) return value;
  return d.toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' });
}

/** Marca de tiempo UTC del servidor ("YYYY-MM-DD HH:MM:SS") → "hace 5 minutos". */
export function relativeDate(value) {
  if (!value) return '';
  const d = new Date(String(value).replace(' ', 'T') + 'Z');
  if (isNaN(d)) return value;
  const diff = (d.getTime() - Date.now()) / 1000;
  const rtf = new Intl.RelativeTimeFormat('es', { numeric: 'auto' });
  const steps = [
    [60, 'second'],
    [3600, 'minute', 60],
    [86400, 'hour', 3600],
    [604800, 'day', 86400],
    [2629800, 'week', 604800],
    [31557600, 'month', 2629800],
    [Infinity, 'year', 31557600],
  ];
  const abs = Math.abs(diff);
  for (const [limit, unit, div = 1] of steps) {
    if (abs < limit) return rtf.format(Math.round(diff / div), unit);
  }
  return '';
}

export function isPast(dateStr) {
  if (!dateStr) return false;
  const today = new Date().toISOString().slice(0, 10);
  return String(dateStr).slice(0, 10) < today;
}

export function money(v) {
  if (v === null || v === undefined || v === '') return '-';
  const n = Number(v);
  return isNaN(n) ? v : n.toLocaleString('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 2 });
}

/** Lee los campos de un formulario como objeto. */
export function formData(form) {
  return Object.fromEntries(new FormData(form).entries());
}

export function loadingView() {
  return html`<div class="center-state"><i class="fa-solid fa-spinner fa-spin fa-2x"></i></div>`;
}

export function errorView(message, retry = true) {
  return html`<div class="center-state">
    <img src="img/gift1.webp" alt="" class="state-img" />
    <p>${message}</p>
    ${retry ? html`<button class="btn btn-primary" data-retry>Reintentar</button>` : ''}
  </div>`;
}
