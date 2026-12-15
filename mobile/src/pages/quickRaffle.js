import confetti from 'canvas-confetti';
import { html, render, $, $$, toast, confirmDialog } from '../ui.js';
import { quickRaffle } from '../games/quickRaffle.js';
import { shareText } from '../native.js';

const KEY = 'gr-quick-raffle';

function loadRows() {
  try {
    const rows = JSON.parse(localStorage.getItem(KEY));
    if (Array.isArray(rows) && rows.length) return rows;
  } catch (e) {}
  return [{ left: '', right: '' }, { left: '', right: '' }, { left: '', right: '' }];
}

function saveRows(rows) {
  try {
    localStorage.setItem(KEY, JSON.stringify(rows));
  } catch (e) {}
}

export async function quickRafflePage(el, ctx) {
  let rows = loadRows();
  let lastResult = null;

  ctx.setActions(html`<button class="icon-btn" id="clear-btn" aria-label="Limpiar"><i class="fa-solid fa-eraser"></i></button>`);
  $('#clear-btn').onclick = async () => {
    if (!(await confirmDialog({ title: '¿Borrar todas las filas?', okText: 'Borrar', danger: true }))) return;
    rows = [{ left: '', right: '' }, { left: '', right: '' }, { left: '', right: '' }];
    saveRows(rows);
    drawForm();
  };

  function readRows() {
    rows = $$('.qr-row', el).map((r) => ({ left: $('[data-left]', r).value, right: $('[data-right]', r).value }));
    saveRows(rows);
  }

  function drawForm() {
    render(
      el,
      html`
        <details class="card info">
          <summary><i class="fa-solid fa-circle-question"></i> ¿Qué es?</summary>
          <p class="small">Si buscas hacer un intercambio sencillo, un sorteo rápido de turnos o decidir a quién le toca traer la botana, ¡estás en el lugar indicado!</p>
          <p class="small">Escribe nombres a la izquierda y lo que quieras a la derecha (otros nombres, números, tareas...) y toca <strong>Sortear</strong> para revolverlos. Si pones los mismos nombres en ambos lados, nadie se toca a sí mismo.</p>
        </details>

        <div class="card">
          <div class="qr-tools">
            <button class="btn btn-ghost btn-sm" id="copy-names"><i class="fa-solid fa-clone"></i> Copiar nombres</button>
            <button class="btn btn-ghost btn-sm" id="numbers"><i class="fa-solid fa-arrow-down-1-9"></i> Numerar</button>
          </div>
          <div class="qr-head small muted"><span>Nombre</span><span></span><span>Le toca</span></div>
          <div id="qr-rows">
            ${rows.map(
              (r, i) => html`<div class="qr-row">
                <input data-left value="${r.left}" placeholder="Nombre ${i + 1}" enterkeyhint="next" />
                <i class="fa-solid fa-chevron-right"></i>
                <input data-right value="${r.right}" placeholder="..." enterkeyhint="next" />
                <button class="icon-btn small" data-remove="${i}" aria-label="Quitar fila"><i class="fa-solid fa-circle-xmark"></i></button>
              </div>`
            )}
          </div>
          <button class="btn btn-ghost btn-block" id="add-row"><i class="fa-solid fa-plus"></i> Agregar fila</button>
        </div>

        <button class="btn btn-primary btn-block btn-lg" id="raffle"><i class="fa-solid fa-dice"></i> Sortear</button>
      `
    );

    $('#qr-rows').addEventListener('input', readRows);
    $('#add-row').onclick = () => {
      readRows();
      rows.push({ left: '', right: '' });
      saveRows(rows);
      drawForm();
      $$('.qr-row [data-left]', el).at(-1).focus();
    };
    $$('[data-remove]', el).forEach((b) =>
      b.addEventListener('click', () => {
        readRows();
        rows.splice(Number(b.dataset.remove), 1);
        if (!rows.length) rows.push({ left: '', right: '' });
        saveRows(rows);
        drawForm();
      })
    );
    $('#copy-names').onclick = () => {
      readRows();
      rows = rows.map((r) => ({ ...r, right: r.left }));
      saveRows(rows);
      drawForm();
      toast('Se copiaron los nombres a la derecha', 'info');
    };
    $('#numbers').onclick = () => {
      readRows();
      rows = rows.map((r, i) => ({ ...r, right: String(i + 1) }));
      saveRows(rows);
      drawForm();
    };
    $('#raffle').onclick = () => {
      readRows();
      const filled = rows.filter((r) => r.left.trim() || r.right.trim());
      if (filled.some((r) => !r.left.trim() || !r.right.trim())) return toast('Completa ambos lados de cada fila o bórrala', 'error');
      if (filled.length < 2) return toast('Agrega al menos 2 filas', 'error');
      lastResult = quickRaffle(filled);
      drawResult();
      confetti({ particleCount: 150, spread: 70, origin: { y: 0.35 }, colors: ['#FF8211', '#64F8A9', '#ffffff'] });
    };

    // "Enter" pasa al siguiente campo y agrega fila al final
    $$('#qr-rows input', el).forEach((input, idx, all) =>
      input.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        if (all[idx + 1]) all[idx + 1].focus();
        else $('#add-row').click();
      })
    );
  }

  function drawResult() {
    const { results, clashes } = lastResult;
    window.scrollTo(0, 0);
    render(
      el,
      html`
        <section class="card">
          <h3 class="card-title"><i class="fa-solid fa-dice"></i> Resultado</h3>
          ${clashes
            ? html`<p class="small danger"><i class="fa-solid fa-triangle-exclamation"></i> No hubo forma de evitar ${clashes === 1 ? 'una coincidencia' : `${clashes} coincidencias`} (marcadas en rojo). Revisa que haya textos distintos.</p>`
            : ''}
          <div class="qr-results">
            ${results.map(
              (r) => html`<div class="qr-result ${r.clash ? 'clash' : ''}">
                <span>${r.left}</span><i class="fa-solid fa-chevron-right"></i><strong>${r.right}</strong>
              </div>`
            )}
          </div>
        </section>
        <button class="btn btn-primary btn-block" id="share"><i class="fa-solid fa-share-nodes"></i> Compartir resultado</button>
        <div class="btn-row">
          <button class="btn btn-secondary" id="again"><i class="fa-solid fa-dice"></i> Resortear</button>
          <button class="btn btn-ghost" id="edit"><i class="fa-solid fa-pen"></i> Editar</button>
        </div>`
    );
    $('#share').onclick = () =>
      shareText('Sorteo rápido', `🎲 Sorteo rápido - Gifting Rabbit\n\n${results.map((r) => `${r.left} → ${r.right}`).join('\n')}`);
    $('#again').onclick = () => {
      lastResult = quickRaffle(rows.filter((r) => r.left.trim() && r.right.trim()));
      drawResult();
      confetti({ particleCount: 90, spread: 60, origin: { y: 0.35 }, colors: ['#FF8211', '#64F8A9'] });
    };
    $('#edit').onclick = drawForm;
  }

  drawForm();
}
