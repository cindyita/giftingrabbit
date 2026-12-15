import { api, imgUrl, errorMessage } from '../api.js';
import { html, render, $, $$, toast, sheet, withLoading, formatDate, isPast, loadingView, errorView, actionSheet, confirmDialog } from '../ui.js';
import { navigate } from '../router.js';
import { shareCode, copyCode } from '../native.js';

export async function homePage(el, ctx) {
  ctx.setActions(html`<button class="icon-btn" id="refresh-btn" aria-label="Actualizar"><i class="fa-solid fa-rotate"></i></button>`);
  $('#refresh-btn').addEventListener('click', () => load());

  async function load() {
    render(el, loadingView());
    let list;
    try {
      list = await api('myExchanges');
    } catch (err) {
      if (!ctx.isCurrent()) return;
      render(el, errorView(errorMessage(err)));
      $('[data-retry]', el)?.addEventListener('click', load);
      return;
    }
    if (!ctx.isCurrent()) return;
    list = Array.isArray(list) ? list : [];

    render(
      el,
      html`
        <div class="quick-actions">
          <button class="btn btn-primary" id="new-btn"><i class="fa-solid fa-plus"></i> Crear intercambio</button>
          <button class="btn btn-secondary" id="join-btn"><i class="fa-solid fa-right-to-bracket"></i> Unirme</button>
        </div>

        <h2 class="section-title">Mis intercambios <span class="badge">${list.length}</span></h2>

        ${list.length
          ? html`<div class="exchange-list">${list.map(exchangeCard)}</div>`
          : html`<div class="card empty">
              <img src="img/gift_green.webp" alt="" class="state-img" />
              <p>Todavía no tienes intercambios.</p>
              <p class="muted">Crea uno o únete con el código que te compartieron.</p>
            </div>`}
      `
    );

    $('#new-btn').addEventListener('click', () => navigate('/new'));
    $('#join-btn').addEventListener('click', () => joinDialog().then((ok) => ok && load()));

    $$('[data-menu]', el).forEach((btn) =>
      btn.addEventListener('click', async (e) => {
        e.preventDefault();
        e.stopPropagation();
        const ex = list.find((x) => String(x.id_exchange ?? x.id) === btn.dataset.menu);
        await exchangeMenu(ex, load);
      })
    );
  }

  await load();
}

function exchangeCard(ex) {
  const id = ex.id_exchange ?? ex.id;
  const isAdmin = Number(ex.role) === 1;
  return html`
    <a class="card exchange-card" href="#/exchange/${id}">
      <img src="${imgUrl('exchanges', ex.img, 'img/defaultimg.webp')}" alt="" class="exchange-img" onerror="this.src='img/defaultimg.webp'" />
      <div class="exchange-info">
        <strong class="exchange-name">
          ${ex.name}
          ${isAdmin ? html`<i class="fa-solid fa-crown crown" title="Administras este intercambio"></i>` : ''}
        </strong>
        <span class="muted small"><i class="fa-regular fa-calendar"></i> ${formatDate(ex.event_date)}
          ${isPast(ex.event_date) ? html`<span class="tag tag-danger">Ya pasó</span>` : ''}</span>
        <span class="muted small"><i class="fa-solid fa-users"></i> ${ex.num_members ?? 0} · <i class="fa-solid fa-address-book"></i> ${ex.num_contacts ?? 0}</span>
        <div class="tags">
          ${ex.drawn_on ? html`<span class="tag tag-info">Ya sorteado</span>` : ''}
          ${Number(ex.entrance_lock) ? html`<span class="tag">Entradas cerradas</span>` : ''}
        </div>
      </div>
      <button class="icon-btn" data-menu="${id}" aria-label="Opciones"><i class="fa-solid fa-ellipsis-vertical"></i></button>
    </a>`;
}

async function exchangeMenu(ex, reload) {
  const id = ex.id_exchange ?? ex.id;
  const isAdmin = Number(ex.role) === 1;
  const choice = await actionSheet(ex.name, [
    { label: 'Ver intercambio', icon: 'fa-eye', value: 'view' },
    { label: 'Compartir código', icon: 'fa-share-nodes', value: 'share' },
    { label: 'Copiar código', icon: 'fa-copy', value: 'copy' },
    isAdmin
      ? { label: 'Borrar intercambio', icon: 'fa-trash', value: 'delete', danger: true }
      : { label: 'Salir del intercambio', icon: 'fa-right-from-bracket', value: 'exit', danger: true },
  ]);

  if (choice === 'view') navigate(`/exchange/${id}`);
  if (choice === 'share') shareCode(ex.name, ex.code);
  if (choice === 'copy') copyCode(ex.code);
  if (choice === 'exit' && (await confirmDialog({ title: '¿Salir del intercambio?', text: ex.name, okText: 'Salir', danger: true }))) {
    try {
      const res = await api('exitExchange', { id });
      res === 1 ? (toast('Saliste del intercambio'), reload()) : toast('Algo salió mal', 'error');
    } catch (err) {
      toast(errorMessage(err), 'error');
    }
  }
  if (choice === 'delete' && (await confirmDialog({ title: '¿Borrar el intercambio?', text: `Se borrará "${ex.name}" con sus comentarios, respuestas y resultados. No se puede deshacer.`, okText: 'Borrar', danger: true }))) {
    try {
      const res = await api('deleteExchange', { id });
      res === 1 ? (toast('Se borró el intercambio'), reload()) : toast('No tienes permiso para borrarlo', 'error');
    } catch (err) {
      toast(errorMessage(err), 'error');
    }
  }
}

export function joinDialog() {
  return sheet(
    html`
      <form class="form" id="join-form">
        <label>Código del intercambio
          <input name="code" autocapitalize="none" autocomplete="off" required placeholder="ej. a1b2c3d4" />
        </label>
        <button class="btn btn-primary btn-block" type="submit">Unirme</button>
      </form>`,
    {
      title: 'Unirme a un intercambio',
      onMount: (root, close) => {
        root.querySelector('input').focus();
        root.querySelector('#join-form').addEventListener('submit', async (e) => {
          e.preventDefault();
          const code = e.target.elements.code.value.trim();
          await withLoading(e.submitter, async () => {
            try {
              const res = await api('joinExchange', { code });
              const msg = {
                1: ['¡Te uniste al intercambio!', 'success'],
                3: ['No hay ningún intercambio con ese código', 'error'],
                4: ['Ya estás en este intercambio', 'info'],
                9: ['Este intercambio ya hizo su sorteo', 'error'],
                11: ['Las entradas a este intercambio están cerradas', 'error'],
              }[res] || ['Algo salió mal', 'error'];
              toast(...msg);
              if (res === 1) close(true);
            } catch (err) {
              toast(errorMessage(err), 'error');
            }
          });
        });
      },
    }
  );
}
