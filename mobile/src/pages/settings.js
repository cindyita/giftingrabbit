import { api, errorMessage, saveSession, getUser, setUser, WEB_URL } from '../api.js';
import { html, render, $, toast, sheet, confirmDialog, withLoading, formData } from '../ui.js';
import { navigate } from '../router.js';
import { passwordToggles } from './auth.js';
import { applyTheme, currentTheme } from '../theme.js';

const PASSWORD_RULE = /^(?=.*[a-zA-Z])(?=.*\d).{6,}$/;

export async function settingsPage(el) {
  const user = getUser() || {};
  const theme = currentTheme();

  render(
    el,
    html`
      <section class="card">
        <h3 class="card-title"><i class="fa-solid fa-user-lock"></i> Cuenta</h3>
        <form class="form" id="settings-form">
          <label>Correo
            <input name="email" type="email" autocapitalize="none" value="${user.email || ''}" />
          </label>
          <label>Contraseña nueva
            <div class="input-icon">
              <input name="pass" type="password" autocomplete="new-password" placeholder="Déjala vacía para no cambiarla" />
              <button type="button" class="icon-btn" data-toggle-pass aria-label="Mostrar contraseña"><i class="fa-solid fa-eye"></i></button>
            </div>
          </label>
          <button class="btn btn-primary btn-block" type="submit">Guardar</button>
        </form>
      </section>

      <section class="card">
        <h3 class="card-title"><i class="fa-solid fa-palette"></i> Apariencia</h3>
        <div class="segmented" id="theme-switch">
          <button data-theme-option="light" class="${theme === 'light' ? 'active' : ''}"><i class="fa-solid fa-sun"></i> Claro</button>
          <button data-theme-option="dark" class="${theme === 'dark' ? 'active' : ''}"><i class="fa-solid fa-moon"></i> Oscuro</button>
        </div>
      </section>

      <section class="card menu-list">
        <button class="menu-item" id="contact-btn"><i class="fa-solid fa-envelope"></i><span>Contáctanos</span></button>
        <a class="menu-item" href="${WEB_URL}/tutorials" target="_blank" rel="noopener"><i class="fa-solid fa-circle-question"></i><span>Tutoriales</span></a>
        <a class="menu-item" href="${WEB_URL}/termsandconditions" target="_blank" rel="noopener"><i class="fa-solid fa-file-contract"></i><span>Términos y condiciones</span></a>
        <a class="menu-item" href="${WEB_URL}/privacypolicy" target="_blank" rel="noopener"><i class="fa-solid fa-shield-halved"></i><span>Aviso de privacidad</span></a>
      </section>

      <button class="btn btn-secondary btn-block" id="logout-btn"><i class="fa-solid fa-right-from-bracket"></i> Cerrar sesión</button>
      <button class="btn btn-ghost btn-block danger" id="delete-account"><i class="fa-solid fa-user-xmark"></i> Borrar mi cuenta</button>
      <p class="center muted small">Gifting Rabbit · v${__APP_VERSION__}</p>
    `
  );

  passwordToggles(el);

  $('#settings-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = formData(e.target);
    if (data.email === user.email) delete data.email;
    if (!data.pass) delete data.pass;
    if (!data.email && !data.pass) return toast('No hay cambios', 'info');
    if (data.pass && !PASSWORD_RULE.test(data.pass)) return toast('La contraseña necesita 6 caracteres con letras y números', 'error');

    await withLoading(e.submitter, async () => {
      try {
        const res = await api('saveSettings', data);
        if (res === 1) {
          toast('Se guardaron los cambios');
          e.target.elements.pass.value = '';
          const me = await api('me');
          if (me) await setUser(me);
        } else if (res === 2) toast('El correo no es válido', 'error');
        else toast('No se pudo guardar (¿el correo ya está en uso?)', 'error');
      } catch (err) {
        toast(errorMessage(err), 'error');
      }
    });
  });

  el.querySelectorAll('[data-theme-option]').forEach((b) =>
    b.addEventListener('click', () => {
      applyTheme(b.dataset.themeOption);
      el.querySelectorAll('[data-theme-option]').forEach((x) => x.classList.toggle('active', x === b));
    })
  );

  $('#contact-btn').addEventListener('click', () => contactSheet(user));

  $('#logout-btn').addEventListener('click', async () => {
    try {
      await api('logout');
    } catch (e) {}
    await saveSession(null, null);
    navigate('/login', { replace: true });
  });

  $('#delete-account').addEventListener('click', async () => {
    const ok = await confirmDialog({
      title: '¿Borrar tu cuenta?',
      text: 'Se borrarán tus comentarios, respuestas y participaciones. No se puede deshacer.',
      okText: 'Borrar mi cuenta',
      danger: true,
    });
    if (!ok) return;
    try {
      const res = await api('deleteAccount');
      if (res === 10) return toast('Primero delega o borra los intercambios que administras', 'error');
      if (res === 1) {
        await saveSession(null, null);
        toast('Tu cuenta fue borrada');
        navigate('/login', { replace: true });
      } else toast('Algo salió mal', 'error');
    } catch (err) {
      toast(errorMessage(err), 'error');
    }
  });
}

function contactSheet(user) {
  return sheet(
    html`<form class="form" id="contact-form">
      <label>Nombre<input name="name" required value="${user.name || user.username || ''}" /></label>
      <label>Correo<input name="email" type="email" required autocapitalize="none" value="${user.email || ''}" /></label>
      <label>Asunto<input name="subject" required /></label>
      <label>Mensaje<textarea name="comment" rows="4" required></textarea></label>
      <button class="btn btn-primary btn-block" type="submit">Enviar</button>
    </form>`,
    {
      title: 'Contáctanos',
      onMount: (root, close) =>
        root.querySelector('#contact-form').addEventListener('submit', async (e) => {
          e.preventDefault();
          await withLoading(e.submitter, async () => {
            try {
              const res = await api('sendContactForm', formData(e.target));
              if (res === 1 || res === true) {
                toast('Tu mensaje fue enviado');
                close();
              } else toast('No se pudo enviar el mensaje', 'error');
            } catch (err) {
              toast(errorMessage(err), 'error');
            }
          });
        }),
    }
  );
}
