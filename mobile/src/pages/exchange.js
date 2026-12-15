import confetti from 'canvas-confetti';
import { api, imgUrl, errorMessage, getUser } from '../api.js';
import {
  html, render, $, $$, toast, sheet, actionSheet, confirmDialog, withLoading,
  formatDate, relativeDate, isPast, money, loadingView, errorView, formData,
} from '../ui.js';
import { navigate } from '../router.js';
import { shareCode, copyCode } from '../native.js';

const avatar = (file) => imgUrl('user/img-profile', file, 'img/defaultimgsq.webp');

export async function exchangePage(el, ctx) {
  const id = Number(ctx.params.id);
  let d;

  async function load({ keepScroll = false } = {}) {
    const y = window.scrollY;
    if (!keepScroll) render(el, loadingView());
    try {
      d = await api('exchange', { id_exchange: id });
    } catch (err) {
      if (!ctx.isCurrent()) return;
      render(el, errorView(errorMessage(err)));
      $('[data-retry]', el)?.addEventListener('click', () => load());
      return;
    }
    if (!ctx.isCurrent()) return;
    if (!d || d === 6) {
      render(el, errorView('No perteneces a este intercambio', false));
      return;
    }
    draw();
    if (keepScroll) window.scrollTo(0, y);
  }

  const reload = () => load({ keepScroll: true });

  function draw() {
    const ex = d.exchange;
    const me = getUser() || {};
    const isAdmin = Number(d.access?.[0]?.role) === 1;
    const drawn = !!ex.drawn_on;
    const locked = Number(ex.entrance_lock) === 1;
    const result = d.resultRaffle && d.resultRaffle.result_name !== undefined ? d.resultRaffle : null;
    const myGift = d.wantGiftYou?.[0] || null;
    const siteAdmin = Number(me.id_rol) <= 2;

    ctx.setTitle(ex.name);
    ctx.setActions(html`<button class="icon-btn" id="share-btn" aria-label="Compartir"><i class="fa-solid fa-share-nodes"></i></button>`);
    $('#share-btn').onclick = () => shareCode(ex.name, ex.code);

    render(
      el,
      html`
        <section class="hero">
          <img src="${imgUrl('exchanges', ex.img, 'img/defaultimg.webp')}" alt="" onerror="this.src='img/defaultimg.webp'" />
          <div class="hero-text">
            <h2>${ex.name}</h2>
            <div class="tags">
              ${isAdmin ? html`<span class="tag tag-warning"><i class="fa-solid fa-crown"></i> Admin</span>` : ''}
              ${drawn ? html`<span class="tag tag-info">Sorteado ${relativeDate(ex.drawn_on)}</span>` : ''}
              ${locked ? html`<span class="tag">Entradas cerradas</span>` : ''}
              ${isPast(ex.event_date) ? html`<span class="tag tag-danger">El evento ya pasó</span>` : ''}
            </div>
          </div>
        </section>

        ${result ? resultCard(ex, result) : ''}

        ${isAdmin ? adminPanel(ex, drawn, locked) : ''}

        <section class="card">
          <h3 class="card-title"><i class="fa-solid fa-comment-dots"></i> ${ex.main_question || 'Tu respuesta'}</h3>
          ${myGift
            ? html`<div class="answer">
                <p class="pre">${myGift.comment}</p>
                <div class="btn-row">
                  <button class="btn btn-ghost btn-sm" id="edit-gift"><i class="fa-solid fa-pen"></i> Cambiar</button>
                  <button class="btn btn-ghost btn-sm danger" id="delete-gift"><i class="fa-solid fa-trash"></i> Borrar</button>
                </div>
              </div>`
            : html`<form class="form" id="gift-form">
                <textarea name="comment" rows="3" required placeholder="Escribe tu respuesta para que tu amigo secreto sepa qué regalarte"></textarea>
                <button class="btn btn-primary btn-block" type="submit">Enviar respuesta</button>
              </form>`}
          ${isAdmin
            ? html`<div class="answered">
                <p class="small"><strong>Ya respondieron (${d.wantGiftNames.length}):</strong></p>
                <div class="chips">${d.wantGiftNames.map((u) => html`<span class="chip">${u.username}</span>`)}</div>
                <p class="small"><strong>Faltan (${d.usersNotInWantGifts.length}):</strong></p>
                <div class="chips">${d.usersNotInWantGifts.map((u) => html`<span class="chip chip-danger">${u.username}</span>`)}</div>
              </div>`
            : ''}
          ${Array.isArray(d.wantGiftAll) && d.wantGiftAll.length
            ? html`<div class="answered">
                <p class="small"><strong>Respuestas:</strong></p>
                ${d.wantGiftAll.map((w) => html`<p class="small"><strong>${w.username}:</strong> ${w.comment}</p>`)}
              </div>`
            : ''}
        </section>

        <section class="card">
          <h3 class="card-title"><i class="fa-solid fa-circle-info"></i> Detalles</h3>
          <dl class="details">
            <dt>Código</dt>
            <dd><button class="code-btn" id="copy-code">${ex.code} <i class="fa-regular fa-copy"></i></button></dd>
            <dt>Fecha del evento</dt><dd>${formatDate(ex.event_date)}</dd>
            <dt>Precio</dt><dd>${money(ex.min_price)} – ${money(ex.max_price)}</dd>
            ${ex.type_gift ? html`<dt>Tipo de regalo</dt><dd>${ex.type_gift}</dd>` : ''}
            <dt>Creado por</dt><dd>${ex.username_create || '-'}</dd>
            <dt>Administra</dt><dd>${ex.username_admin || '-'}</dd>
          </dl>
          ${ex.about ? html`<h4>Descripción</h4><p class="pre">${ex.about}</p>` : ''}
          ${ex.rules ? html`<h4>Reglas</h4><p class="pre">${ex.rules}</p>` : ''}
        </section>

        <section class="card">
          <h3 class="card-title"><i class="fa-solid fa-users"></i> Participantes <span class="badge">${d.users.length}</span></h3>
          <div class="people">
            ${d.users.map(
              (u) => html`<button class="person" data-user="${u.id_user}">
                <img src="${avatar(u.img_profile)}" alt="" onerror="this.src='img/defaultimgsq.webp'" />
                <span>${u.username}</span>
                ${Number(u.role) === 1 ? html`<i class="fa-solid fa-crown crown"></i>` : ''}
              </button>`
            )}
          </div>

          <h3 class="card-title mt"><i class="fa-solid fa-address-book"></i> Contactos <span class="badge">${d.contacts.length}</span></h3>
          <p class="muted small">Personas sin cuenta que participan. Solo el admin ve sus datos.</p>
          <div class="people">
            ${d.contacts.map(
              (c) => html`<button class="person" data-contact="${c.id}">
                <span class="avatar-letter">${(c.name || '?').slice(0, 1).toUpperCase()}</span>
                <span>${c.name}</span>
              </button>`
            )}
          </div>
          ${isAdmin && !drawn ? html`<button class="btn btn-ghost btn-block" id="add-contact"><i class="fa-solid fa-user-plus"></i> Agregar contacto</button>` : ''}
        </section>

        <section class="card">
          <h3 class="card-title"><i class="fa-solid fa-comments"></i> Comentarios <span class="badge">${d.comments.length}</span></h3>
          <form class="form comment-form" id="comment-form">
            <textarea name="comment" rows="2" required placeholder="Deja un comentario"></textarea>
            <button class="btn btn-primary" type="submit" aria-label="Enviar"><i class="fa-solid fa-paper-plane"></i></button>
          </form>
          <div class="comments">
            ${d.comments.map(
              (c) => html`<div class="comment">
                <img src="${avatar(c.img_profile)}" alt="" onerror="this.src='img/defaultimgsq.webp'" />
                <div class="comment-body">
                  <div class="comment-head">
                    <a href="#/user/${c.id_user}"><strong>${c.username || 'Usuario'}</strong></a>
                    ${Number(c.id_user) === Number(ex.id_admin) ? html`<i class="fa-solid fa-crown crown"></i>` : ''}
                    <span class="muted small">${relativeDate(c.timestamp_create)}</span>
                    ${Number(c.id_user) === Number(me.id) || isAdmin || siteAdmin
                      ? html`<button class="icon-btn small danger" data-del-comment="${c.id}" aria-label="Borrar"><i class="fa-solid fa-trash"></i></button>`
                      : ''}
                  </div>
                  <p class="pre">${c.comment}</p>
                </div>
              </div>`
            )}
          </div>
        </section>

        ${!isAdmin
          ? html`<button class="btn btn-ghost btn-block danger" id="exit-btn"><i class="fa-solid fa-right-from-bracket"></i> Salir del intercambio</button>`
          : ''}
      `
    );

    bind(ex, { isAdmin, drawn, locked, myGift });
  }

  function bind(ex, { isAdmin, drawn, locked, myGift }) {
    $('#copy-code').onclick = () => copyCode(ex.code);

    // Revelar resultado del sorteo
    const reveal = $('#reveal-btn');
    if (reveal) {
      reveal.onclick = () => {
        localStorage.setItem(`revealed-${id}`, '1');
        $('#result-card').classList.add('revealed');
        confetti({ particleCount: 140, spread: 80, origin: { y: 0.4 }, colors: ['#FF8211', '#64F8A9', '#ffffff'] });
      };
    }

    // Respuesta a la pregunta central
    $('#gift-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      await sendGift(e.submitter, e.target.elements.comment.value);
    });
    $('#edit-gift')?.addEventListener('click', () =>
      sheet(
        html`<form class="form" id="gift-edit"><textarea name="comment" rows="4" required>${myGift.comment}</textarea>
          <button class="btn btn-primary btn-block" type="submit">Guardar</button></form>`,
        {
          title: ex.main_question,
          onMount: (root, close) =>
            root.querySelector('#gift-edit').addEventListener('submit', async (e) => {
              e.preventDefault();
              if (await sendGift(e.submitter, e.target.elements.comment.value)) close();
            }),
        }
      )
    );
    $('#delete-gift')?.addEventListener('click', async () => {
      if (!(await confirmDialog({ title: '¿Borrar tu respuesta?', okText: 'Borrar', danger: true }))) return;
      await run(() => api('deleteWantGift', { id_comm: myGift.id }), 'Se borró tu respuesta');
    });

    // Comentarios
    $('#comment-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const comment = e.target.elements.comment.value.trim();
      if (!comment) return;
      await withLoading(e.submitter, () => run(() => api('newCommentPost', { id_exchange: id, comment }), null));
    });
    $$('[data-del-comment]', el).forEach((b) =>
      b.addEventListener('click', async () => {
        if (!(await confirmDialog({ title: '¿Borrar este comentario?', okText: 'Borrar', danger: true }))) return;
        await run(() => api('deleteCommentPost', { id_comm: Number(b.dataset.delComment) }), 'Comentario borrado');
      })
    );

    // Participantes
    $$('[data-user]', el).forEach((b) =>
      b.addEventListener('click', async () => {
        const uid = Number(b.dataset.user);
        const u = d.users.find((x) => Number(x.id_user) === uid);
        const isMe = uid === Number(getUser()?.id);
        if (!isAdmin || isMe) return navigate(`/user/${uid}`);
        const choice = await actionSheet(u.username, [
          { label: 'Ver perfil', icon: 'fa-user', value: 'profile' },
          { label: 'Hacer admin', icon: 'fa-crown', value: 'admin' },
          ...(!drawn ? [{ label: 'Sacar del intercambio', icon: 'fa-user-minus', value: 'kick', danger: true }] : []),
        ]);
        if (choice === 'profile') navigate(`/user/${uid}`);
        if (choice === 'admin' && (await confirmDialog({ title: `¿Delegar la administración a ${u.username}?`, text: 'Dejarás de ser admin de este intercambio.', okText: 'Delegar' }))) {
          await run(() => api('giveAdmin', { id_exchange: id, id_user: uid }), 'Se cambió el admin del intercambio');
        }
        if (choice === 'kick' && (await confirmDialog({ title: `¿Sacar a ${u.username}?`, okText: 'Sacar', danger: true }))) {
          await run(() => api('kickUserExchange', { id_exchange: id, id_user: uid }), 'Se sacó al usuario del intercambio');
        }
      })
    );

    // Contactos
    $('#add-contact')?.addEventListener('click', () => contactForm(ex));
    $$('[data-contact]', el).forEach((b) =>
      b.addEventListener('click', async () => {
        if (!isAdmin) return;
        const c = d.contacts.find((x) => Number(x.id) === Number(b.dataset.contact));
        const choice = await actionSheet(c.name, [
          { label: 'Ver contacto', icon: 'fa-eye', value: 'view' },
          ...(drawn ? [{ label: 'Ver a quién le regala', icon: 'fa-gift', value: 'result' }] : []),
          ...(!drawn ? [{ label: 'Borrar contacto', icon: 'fa-trash', value: 'delete', danger: true }] : []),
        ]);
        if (choice === 'view') {
          sheet(
            html`<dl class="details">
              <dt>Correo</dt><dd>${c.email || '-'}</dd>
              <dt>Respuesta</dt><dd class="pre">${c.wantgift || '-'}</dd>
              <dt>Notas</dt><dd class="pre">${c.note || '-'}</dd>
            </dl>`,
            { title: c.name }
          );
        }
        if (choice === 'result') contactResult(c);
        if (choice === 'delete' && (await confirmDialog({ title: `¿Borrar a ${c.name}?`, okText: 'Borrar', danger: true }))) {
          await run(() => api('deleteContact', { id_contact: c.id }), 'Contacto borrado');
        }
      })
    );

    // Panel de admin
    $('#edit-btn')?.addEventListener('click', () => navigate(`/exchange/${id}/edit`));
    $('#raffle-btn')?.addEventListener('click', async () => {
      if (!(await confirmDialog({ title: '¿Realizar el sorteo?', text: 'Después ya no se podrá sacar gente ni agregar contactos.', okText: 'Sortear' }))) return;
      try {
        const res = await api('makeRaffle', { id_exchange: id });
        if (res === 1) {
          confetti({ particleCount: 160, spread: 90, origin: { y: 0.5 }, colors: ['#FF8211', '#64F8A9', '#ffffff'] });
          toast('¡Se realizó el sorteo!');
          reload();
        } else toast({ 6: 'No tienes permisos para esto', 7: '¡Los participantes no pueden ser menos de 3!', 9: 'El sorteo ya se había hecho' }[res] || 'Algo salió mal', 'error');
      } catch (err) {
        toast(errorMessage(err), 'error');
      }
    });
    $('#results-btn')?.addEventListener('click', () => allResults());
    $('#email-btn')?.addEventListener('click', async () => {
      if (!(await confirmDialog({ title: '¿Enviar los resultados por correo?', text: 'Cada participante recibirá a quién le toca regalar. A los contactos se les envía si tienen correo.', okText: 'Enviar' }))) return;
      await run(() => api('sendResultsByEmail', { id_exchange: id }), '¡Se enviaron los correos!');
    });
    $('#lock-btn')?.addEventListener('click', async () => {
      const action = locked ? 'entranceUnlock' : 'entranceLock';
      await run(() => api(action, { id_exchange: id }), locked ? 'Se abrieron las entradas' : 'Se cerraron las entradas');
    });
    $('#delete-btn')?.addEventListener('click', async () => {
      if (!(await confirmDialog({ title: '¿Borrar el intercambio?', text: 'Se borrará con todos sus comentarios, respuestas y resultados. No se puede deshacer.', okText: 'Borrar', danger: true }))) return;
      try {
        const res = await api('deleteExchange', { id });
        if (res === 1) {
          toast('Se borró el intercambio');
          navigate('/home', { replace: true });
        } else toast('No tienes permiso para borrarlo', 'error');
      } catch (err) {
        toast(errorMessage(err), 'error');
      }
    });

    $('#exit-btn')?.addEventListener('click', async () => {
      if (!(await confirmDialog({ title: '¿Salir del intercambio?', okText: 'Salir', danger: true }))) return;
      try {
        const res = await api('exitExchange', { id });
        if (res === 1) {
          toast('Saliste del intercambio');
          navigate('/home', { replace: true });
        } else toast('Algo salió mal', 'error');
      } catch (err) {
        toast(errorMessage(err), 'error');
      }
    });
  }

  /** Ejecuta una acción, avisa y recarga. */
  async function run(fn, okMessage) {
    try {
      const res = await fn();
      if (res === 1 || res === true || res === '1') {
        if (okMessage) toast(okMessage);
        await reload();
        return true;
      }
      toast(res === 6 ? 'No tienes permisos para esto' : 'Algo salió mal', 'error');
    } catch (err) {
      toast(errorMessage(err), 'error');
    }
    return false;
  }

  async function sendGift(button, comment) {
    comment = comment.trim();
    if (!comment) return false;
    return withLoading(button, () => run(() => api('newWantGift', { id_exchange: id, comment }), 'Se guardó tu respuesta'));
  }

  function contactForm(ex) {
    return sheet(
      html`<form class="form" id="contact-form">
        <label>Nombre*<input name="name" required /></label>
        <label>Correo<input name="email" type="email" autocapitalize="none" /></label>
        <label>Su respuesta a "${ex.main_question}"<textarea name="wantgift" rows="2"></textarea></label>
        <label>Notas<textarea name="note" rows="2"></textarea></label>
        <button class="btn btn-primary btn-block" type="submit">Agregar</button>
      </form>`,
      {
        title: 'Agregar contacto',
        onMount: (root, close) =>
          root.querySelector('#contact-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const data = { ...formData(e.target), id_exchange: id };
            const ok = await withLoading(e.submitter, () => run(() => api('newContact', data), 'Se agregó el contacto'));
            if (ok) close();
          }),
      }
    );
  }

  async function contactResult(c) {
    try {
      const res = await api('resultContact', { id: c.id, id_exchange: id });
      const r = Array.isArray(res) ? res[0] : null;
      sheet(
        r
          ? html`<dl class="details">
              <dt>Le regala a</dt><dd><strong>${r.result_name || '-'}</strong> (${r.type_result === 'USER' ? 'usuario' : 'contacto'})</dd>
              <dt>Su respuesta</dt><dd class="pre">${r.result_comment || '-'}</dd>
              <dt>Notas</dt><dd class="pre">${r.result_note || '-'}</dd>
            </dl>`
          : html`<p class="muted">No hay resultado para este contacto.</p>`,
        { title: `Resultado de ${c.name}` }
      );
    } catch (err) {
      toast(errorMessage(err), 'error');
    }
  }

  async function allResults() {
    try {
      const res = await api('viewResultsRaffle', { id_exchange: id });
      if (!Array.isArray(res)) return toast('No tienes permiso para ver los resultados', 'error');
      sheet(
        html`<div class="results">
          ${res.map(
            (r) => html`<div class="result-row">
              <span>${r.user_name || '?'} ${r.type_user === 'CONTACT' ? html`<small class="muted">(contacto)</small>` : ''}</span>
              <i class="fa-solid fa-arrow-right"></i>
              <span>${r.result_name || '?'} ${r.type_result === 'CONTACT' ? html`<small class="muted">(contacto)</small>` : ''}</span>
            </div>`
          )}
        </div>`,
        { title: 'Resultados del sorteo' }
      );
    } catch (err) {
      toast(errorMessage(err), 'error');
    }
  }

  await load();
}

function resultCard(ex, r) {
  const revealed = localStorage.getItem(`revealed-${ex.id}`) === '1';
  return html`
    <section class="card result-card ${revealed ? 'revealed' : ''}" id="result-card">
      <div class="result-cover">
        <img src="img/gift_green.webp" alt="" />
        <p><strong>¡Ya se hizo el sorteo!</strong></p>
        <button class="btn btn-primary" id="reveal-btn">Descubrir a quién le regalo</button>
      </div>
      <div class="result-content">
        <p class="muted small">Le vas a regalar a:</p>
        <div class="result-person">
          ${r.type_result === 'USER'
            ? html`<img src="${avatar(r.result_profile)}" alt="" onerror="this.src='img/defaultimgsq.webp'" />`
            : html`<span class="avatar-letter big">${(r.result_name || '?').slice(0, 1).toUpperCase()}</span>`}
          <strong>${r.result_name || (r.type_result === 'USER' ? '[Cuenta desconocida]' : '[Persona desconocida]')}</strong>
        </div>
        <p class="small"><strong>Su respuesta a "${ex.main_question}":</strong></p>
        <p class="pre">${r.result_comment || 'Todavía no responde.'}</p>
        ${r.result_note ? html`<p class="small"><strong>Notas:</strong></p><p class="pre">${r.result_note}</p>` : ''}
      </div>
    </section>`;
}

function adminPanel(ex, drawn, locked) {
  const canSeeResults = drawn && Number(ex.admin_view_raffle) === 1;
  return html`
    <section class="card admin-panel">
      <h3 class="card-title"><i class="fa-solid fa-crown"></i> Administrar</h3>
      <div class="admin-grid">
        <button class="admin-btn" id="edit-btn"><i class="fa-solid fa-pen"></i><span>Editar</span></button>
        ${!drawn ? html`<button class="admin-btn primary" id="raffle-btn"><i class="fa-solid fa-dice"></i><span>Realizar sorteo</span></button>` : ''}
        ${canSeeResults ? html`<button class="admin-btn" id="results-btn"><i class="fa-solid fa-list"></i><span>Ver resultados</span></button>` : ''}
        ${drawn ? html`<button class="admin-btn" id="email-btn"><i class="fa-solid fa-envelope"></i><span>Enviar por correo</span></button>` : ''}
        ${!drawn
          ? html`<button class="admin-btn" id="lock-btn"><i class="fa-solid ${locked ? 'fa-lock-open' : 'fa-lock'}"></i><span>${locked ? 'Abrir entradas' : 'Cerrar entradas'}</span></button>`
          : ''}
        <button class="admin-btn danger" id="delete-btn"><i class="fa-solid fa-trash"></i><span>Borrar</span></button>
      </div>
      ${drawn && ex.send_emails ? html`<p class="muted small">Correos enviados ${relativeDate(ex.send_emails)}.</p>` : ''}
    </section>`;
}
