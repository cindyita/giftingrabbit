import { api, saveSession, errorMessage, WEB_URL } from '../api.js';
import { html, render, $, toast, withLoading, formData } from '../ui.js';
import { navigate } from '../router.js';

const PASSWORD_RULE = /^(?=.*[a-zA-Z])(?=.*\d).{6,}$/;

function authShell(content) {
  return html`
    <div class="auth">
      <img src="img/logov2.webp" alt="Gifting Rabbit" class="auth-logo" />
      <div class="card auth-card">${content}</div>
    </div>`;
}

export async function loginPage(el) {
  render(
    el,
    authShell(html`
      <h2>Inicia sesión</h2>
      <form id="login-form" class="form" autocomplete="on">
        <label>Usuario o correo
          <input name="username" autocomplete="username" autocapitalize="none" required />
        </label>
        <label>Contraseña
          <div class="input-icon">
            <input name="pass" type="password" autocomplete="current-password" required />
            <button type="button" class="icon-btn" data-toggle-pass aria-label="Mostrar contraseña"><i class="fa-solid fa-eye"></i></button>
          </div>
        </label>
        <button class="btn btn-primary btn-block" type="submit">Entrar</button>
      </form>
      <a href="#/forgot" class="link center">¿Olvidaste tu contraseña?</a>
      <div class="divider"></div>
      <p class="center muted">¿No tienes cuenta?</p>
      <a href="#/signup" class="btn btn-secondary btn-block">Crear cuenta</a>
    `)
  );

  passwordToggles(el);

  $('#login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = formData(e.target);
    await withLoading(e.submitter || $('button[type=submit]', e.target), async () => {
      try {
        const res = await api('login', data);
        if (res && res.token) {
          await saveSession(res.token, res.user);
          navigate('/home', { replace: true });
        } else {
          toast('Usuario o contraseña incorrectos', 'error');
        }
      } catch (err) {
        toast(errorMessage(err), 'error');
      }
    });
  });
}

export async function signupPage(el) {
  render(
    el,
    authShell(html`
      <h2>Crear cuenta</h2>
      <form id="signup-form" class="form">
        <label>Nombre
          <input name="name" autocomplete="name" required />
        </label>
        <label>Nombre de usuario
          <input name="username" autocapitalize="none" autocomplete="username" required pattern="\\S+" />
          <small class="field-hint" data-hint="username"></small>
        </label>
        <label>Correo
          <input name="email" type="email" autocomplete="email" autocapitalize="none" required />
          <small class="field-hint" data-hint="email"></small>
        </label>
        <label>Contraseña
          <div class="input-icon">
            <input name="pass" type="password" autocomplete="new-password" required />
            <button type="button" class="icon-btn" data-toggle-pass aria-label="Mostrar contraseña"><i class="fa-solid fa-eye"></i></button>
          </div>
          <small class="muted">Mínimo 6 caracteres, con letras y números.</small>
        </label>
        <label class="check">
          <input type="checkbox" name="terms" required />
          <span>Acepto los <a href="${WEB_URL}/termsandconditions" target="_blank" rel="noopener">términos</a> y el <a href="${WEB_URL}/privacypolicy" target="_blank" rel="noopener">aviso de privacidad</a></span>
        </label>
        <button class="btn btn-primary btn-block" type="submit">Registrarme</button>
      </form>
      <a href="#/login" class="link center">Ya tengo cuenta</a>
    `)
  );

  passwordToggles(el);
  const form = $('#signup-form');
  const taken = { username: false, email: false };

  const check = async (field, action, message) => {
    const input = form.elements[field];
    const hint = $(`[data-hint=${field}]`, form);
    if (!input.value.trim()) return;
    try {
      const res = await api(action, { input: input.value.trim() });
      taken[field] = res === 1;
      hint.textContent = res === 1 ? message : res === 2 ? 'Correo inválido' : '';
      hint.classList.toggle('error', res === 1 || res === 2);
    } catch (e) {}
  };
  form.elements.username.addEventListener('blur', () => check('username', 'checkusername', 'Ese usuario ya existe'));
  form.elements.email.addEventListener('blur', () => check('email', 'checkemail', 'Ese correo ya está registrado'));

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = formData(form);
    if (taken.username || taken.email) return toast('El usuario o el correo ya están registrados', 'error');
    if (/\s/.test(data.username)) return toast('El usuario no puede tener espacios', 'error');
    if (!PASSWORD_RULE.test(data.pass)) return toast('La contraseña necesita 6 caracteres con letras y números', 'error');
    data.timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;

    await withLoading(e.submitter, async () => {
      try {
        const res = await api('signup', data);
        if (res === 1 || res === true) {
          const login = await api('login', { username: data.username, pass: data.pass });
          if (login && login.token) {
            await saveSession(login.token, login.user);
            toast('¡Bienvenid@ a Gifting Rabbit!');
            navigate('/home', { replace: true });
            return;
          }
          navigate('/login', { replace: true });
        } else {
          toast('No se pudo crear la cuenta. Revisa tus datos.', 'error');
        }
      } catch (err) {
        toast(errorMessage(err), 'error');
      }
    });
  });
}

export async function forgotPage(el) {
  render(
    el,
    authShell(html`
      <h2>Recuperar contraseña</h2>
      <p class="muted">Te enviaremos un correo con un enlace para crear una contraseña nueva.</p>
      <form id="forgot-form" class="form">
        <label>Usuario o correo
          <input name="usernamemail" autocapitalize="none" required />
        </label>
        <button class="btn btn-primary btn-block" type="submit">Enviar correo</button>
      </form>
      <a href="#/login" class="link center">Volver a iniciar sesión</a>
    `)
  );

  $('#forgot-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    await withLoading(e.submitter, async () => {
      try {
        const res = await api('forgotPassword', formData(e.target));
        if (res === 9) toast('No hay ninguna cuenta con esos datos', 'error');
        else if (res === 1 || res === true || res === '1null') {
          toast('Revisa tu correo para recuperar tu contraseña');
          navigate('/login');
        } else toast('No se pudo enviar el correo', 'error');
      } catch (err) {
        toast(errorMessage(err), 'error');
      }
    });
  });
}

export function passwordToggles(root) {
  root.querySelectorAll('[data-toggle-pass]').forEach((btn) =>
    btn.addEventListener('click', () => {
      const input = btn.parentElement.querySelector('input');
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      btn.innerHTML = `<i class="fa-solid ${show ? 'fa-eye-slash' : 'fa-eye'}"></i>`;
    })
  );
}
