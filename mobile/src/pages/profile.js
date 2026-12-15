import { api, imgUrl, errorMessage, setUser, getUser } from '../api.js';
import { html, render, $, toast, sheet, withLoading, formatDate, loadingView, errorView, relativeDate } from '../ui.js';

const avatar = (file, bust) => {
  const url = imgUrl('user/img-profile', file, 'img/defaultimgsq.webp');
  return file && bust ? `${url}?v=${bust}` : url;
};

function profileView(user, { editable }) {
  return html`
    <section class="profile-head">
      <img src="${avatar(user.img_profile, editable ? Date.now() : 0)}" alt="" class="profile-img" onerror="this.src='img/defaultimgsq.webp'" />
      <h2>${user.name || user.username}</h2>
      <p class="muted">@${user.username}</p>
      ${editable ? html`<button class="btn btn-secondary btn-sm" id="edit-profile"><i class="fa-solid fa-pen"></i> Editar perfil</button>` : ''}
    </section>
    <section class="card">
      <h3 class="card-title"><i class="fa-solid fa-user"></i> Sobre ${editable ? 'mí' : user.username}</h3>
      <p class="pre">${user.biography || (editable ? 'Cuéntale a tus amigos algo de ti.' : 'Sin biografía.')}</p>
    </section>
    <section class="card">
      <dl class="details">
        <dt><i class="fa-solid fa-heart"></i> Me gusta</dt><dd class="pre">${user.likes || '-'}</dd>
        <dt><i class="fa-solid fa-heart-crack"></i> No me gusta</dt><dd class="pre">${user.dislikes || '-'}</dd>
        <dt><i class="fa-solid fa-cake-candles"></i> Cumpleaños</dt><dd>${user.birthday ? formatDate(user.birthday) : '-'}</dd>
        ${editable && user.email ? html`<dt><i class="fa-solid fa-envelope"></i> Correo</dt><dd>${user.email}</dd>` : ''}
        <dt><i class="fa-regular fa-clock"></i> Miembro desde</dt><dd>${relativeDate(user.timestamp_create)}</dd>
      </dl>
    </section>`;
}

export async function profilePage(el, ctx) {
  async function load() {
    render(el, loadingView());
    let user;
    try {
      user = await api('me');
    } catch (err) {
      if (!ctx.isCurrent()) return;
      render(el, errorView(errorMessage(err)));
      $('[data-retry]', el)?.addEventListener('click', load);
      return;
    }
    if (!ctx.isCurrent() || !user) return;
    setUser(user);
    render(el, profileView(user, { editable: true }));
    $('#edit-profile').addEventListener('click', () => editProfile(user).then((ok) => ok && load()));
  }
  await load();
}

/** Mismos campos que "Mi perfil" en la web. */
function editProfile(user) {
  return sheet(
    html`<form class="form" id="profile-form">
      <label class="image-picker round">
        <img id="avatar-preview" src="${avatar(user.img_profile, Date.now())}" alt="" onerror="this.src='img/defaultimgsq.webp'" />
        <span class="btn btn-ghost btn-sm"><i class="fa-solid fa-camera"></i> Cambiar foto</span>
        <input type="file" name="img-profile" accept="image/*" hidden />
      </label>
      <label>Nombre<input name="name" value="${user.name || ''}" /></label>
      <label>Biografía<textarea name="biography" rows="3">${user.biography || ''}</textarea></label>
      <label>Me gusta<textarea name="likes" rows="2">${user.likes || ''}</textarea></label>
      <label>No me gusta<textarea name="dislikes" rows="2">${user.dislikes || ''}</textarea></label>
      <label>Cumpleaños<input name="birthday" type="date" value="${user.birthday ? String(user.birthday).slice(0, 10) : ''}" /></label>
      <button class="btn btn-primary btn-block" type="submit">Guardar</button>
    </form>`,
    {
      title: 'Editar perfil',
      onMount: (root, close) => {
        const form = root.querySelector('#profile-form');
        form.elements['img-profile'].addEventListener('change', (e) => {
          const f = e.target.files[0];
          if (f) root.querySelector('#avatar-preview').src = URL.createObjectURL(f);
        });
        form.addEventListener('submit', async (e) => {
          e.preventDefault();
          const fd = new FormData(form);
          const file = fd.get('img-profile');
          if (file && file.size > 5 * 1024 * 1024) return toast('La imagen pesa más de 5 MB', 'error');
          if (!file || !file.size) fd.delete('img-profile');
          await withLoading(e.submitter, async () => {
            try {
              const res = await api('saveprofile', fd);
              if (res === 1) {
                toast('Se guardó tu perfil');
                close(true);
              } else toast('Algo salió mal', 'error');
            } catch (err) {
              toast(errorMessage(err), 'error');
            }
          });
        });
      },
    }
  );
}

export async function userPage(el, ctx) {
  const id = Number(ctx.params.id);
  if (id === Number(getUser()?.id)) {
    location.hash = '#/profile';
    return;
  }
  render(el, loadingView());
  try {
    const user = await api('user', { id });
    if (!ctx.isCurrent()) return;
    if (!user) return render(el, errorView('No encontramos a este usuario', false));
    ctx.setTitle(user.username);
    render(el, profileView(user, { editable: false }));
  } catch (err) {
    render(el, errorView(errorMessage(err), false));
  }
}
