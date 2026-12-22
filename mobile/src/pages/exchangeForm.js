import { api, imgUrl, errorMessage } from '../api.js';
import { html, render, $, toast, withLoading, loadingView, errorView } from '../ui.js';
import { navigate } from '../router.js';
import { prepareImageField, uploadErrorMessage } from '../image.js';

/** Crear (sin id) o editar (con id) un intercambio. Mismos campos que la web. */
export async function exchangeFormPage(el, ctx) {
  const id = ctx.params.id ? Number(ctx.params.id) : null;
  let ex = {};

  if (id) {
    ctx.setTitle('Editar intercambio');
    render(el, loadingView());
    try {
      const detail = await api('exchange', { id_exchange: id });
      if (!detail || detail === 6 || Number(detail.access?.[0]?.role) !== 1) {
        render(el, errorView('Solo el admin puede editar este intercambio', false));
        return;
      }
      ex = detail.exchange;
    } catch (err) {
      render(el, errorView(errorMessage(err), false));
      return;
    }
    if (!ctx.isCurrent()) return;
  }

  const drawn = !!ex.drawn_on;

  render(
    el,
    html`
      <form class="card form" id="exchange-form">
        <label class="image-picker">
          <img id="img-preview" src="${imgUrl('exchanges', ex.img, 'img/defaultimg.webp')}" alt="" />
          <span class="btn btn-ghost btn-sm"><i class="fa-solid fa-image"></i> ${id ? 'Cambiar imagen' : 'Elegir imagen'}</span>
          <input type="file" name="img" accept="image/*" hidden />
        </label>
        <label>Nombre del intercambio*
          <input name="name" required maxlength="100" value="${ex.name || ''}" placeholder="Navidad en familia" />
        </label>
        <label>Descripción
          <textarea name="about" rows="3" placeholder="¿De qué se trata?">${ex.about || ''}</textarea>
        </label>
        <label>Reglas
          <textarea name="rules" rows="3" placeholder="Ej. nada de calcetines">${ex.rules || ''}</textarea>
        </label>
        <label>Tipo de regalo
          <input name="type_gift" value="${ex.type_gift || ''}" placeholder="Libros, ropa, lo que sea..." />
        </label>
        <label>Pregunta central*
          <input name="main_question" required value="${ex.main_question || '¿Qué te gustaría recibir?'}" ${drawn ? 'disabled' : ''} />
          <small class="muted">Cada participante la responde para que su amigo secreto sepa qué regalarle.</small>
        </label>
        <div class="grid-2">
          <label>Precio mínimo
            <input name="min_price" type="number" min="0" step="0.01" inputmode="decimal" value="${ex.min_price ?? ''}" />
          </label>
          <label>Precio máximo
            <input name="max_price" type="number" min="0" step="0.01" inputmode="decimal" value="${ex.max_price ?? ''}" />
          </label>
        </div>
        <label>Día del evento*
          <input name="event_date" type="date" required value="${ex.event_date ? String(ex.event_date).slice(0, 10) : ''}" />
        </label>
        <button class="btn btn-primary btn-block" type="submit">${id ? 'Guardar cambios' : 'Crear intercambio'}</button>
      </form>`
  );

  const form = $('#exchange-form');
  form.elements.img.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) $('#img-preview').src = URL.createObjectURL(file);
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const min = parseFloat(fd.get('min_price'));
    const max = parseFloat(fd.get('max_price'));
    if (!isNaN(min) && !isNaN(max) && min > max) return toast('El precio mínimo no puede ser mayor al máximo', 'error');
    if (drawn) fd.delete('main_question');
    if (id) fd.append('id_exchange', id);

    await withLoading(e.submitter, async () => {
      try {
        await prepareImageField(fd, 'img');
        const res = await api(id ? 'editExchange' : 'createExchange', fd);
        if (res === 1) {
          toast(id ? 'Se guardaron los cambios' : '¡Se creó el intercambio!');
          if (id) navigate(`/exchange/${id}`, { replace: true });
          else navigate('/home', { replace: true });
        } else if (res === 6) {
          toast('No tienes permiso para editarlo', 'error');
        } else {
          toast(uploadErrorMessage(res) || 'Algo salió mal', 'error');
        }
      } catch (err) {
        toast(errorMessage(err), 'error');
      }
    });
  });
}
