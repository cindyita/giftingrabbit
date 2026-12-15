import confetti from 'canvas-confetti';
import { html, render, $, $$, toast, sheet } from '../ui.js';
import { NEVER_DECKS, neverPhrase } from '../games/partyContent.js';
import { buildNeverDeck, randomPenalty, START_FINGERS } from '../games/party.js';

const KEY = 'gr-never';

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && Array.isArray(s.decks)) return { custom: [], game: null, ...s };
  } catch (e) {}
  return { decks: ['navidad', 'regalos'], custom: [], game: null };
}

export async function neverHaveIPage(el, ctx) {
  let state = load();
  let recentPenalties = [];

  const save = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch (e) {}
  };

  function draw() {
    if (state.game) return drawCard();
    return drawSetup();
  }

  /*-------- Configuración --------*/

  function drawSetup() {
    ctx.setActions(html``);
    const total = buildNeverDeck(state.decks, state.custom).length;
    render(
      el,
      html`
        <details class="card info">
          <summary><i class="fa-solid fa-circle-question"></i> ¿Cómo se juega?</summary>
          <ol class="rules small">
            <li>Todos levantan ${START_FINGERS} dedos.</li>
            <li>Lean la frase en voz alta. Quien <strong>sí</strong> lo ha hecho, baja un dedo (y si quiere, cuenta la historia 👀).</li>
            <li>Pasen a la siguiente frase.</li>
            <li>Quien se quede sin dedos pierde y cumple un castigo. ¡Se vale volver a empezar!</li>
          </ol>
        </details>

        <section class="card">
          <h3 class="card-title"><i class="fa-solid fa-layer-group"></i> Elige los temas</h3>
          <div class="deck-grid">
            ${NEVER_DECKS.map(
              (d) => html`<button class="deck-chip ${state.decks.includes(d.id) ? 'active' : ''}" data-deck="${d.id}">
                <i class="fa-solid ${d.icon}"></i><span>${d.name}</span><small>${d.cards.length}</small>
              </button>`
            )}
          </div>
        </section>

        <section class="card">
          <h3 class="card-title"><i class="fa-solid fa-pen"></i> Mis frases <span class="badge">${state.custom.length}</span></h3>
          <form class="add-row" id="custom-form">
            <input name="text" placeholder="he… (ej. he llorado con un comercial)" maxlength="120" autocomplete="off" enterkeyhint="done" />
            <button class="btn btn-primary" type="submit" aria-label="Agregar"><i class="fa-solid fa-plus"></i></button>
          </form>
          ${state.custom.length
            ? html`<div class="name-list">
                ${state.custom.map(
                  (c, i) => html`<div class="name-item"><span class="small">${neverPhrase(c)}</span><button class="icon-btn small" data-remove="${i}" aria-label="Quitar"><i class="fa-solid fa-xmark"></i></button></div>`
                )}
              </div>`
            : html`<p class="muted small">Agrega frases de tu grupo para hacerlo más personal.</p>`}
        </section>

        <button class="btn btn-primary btn-block btn-lg" id="start" ${total ? '' : 'disabled'}>
          <i class="fa-solid fa-play"></i> Empezar (${total} frases)
        </button>`
    );

    $$('[data-deck]', el).forEach((b) =>
      b.addEventListener('click', () => {
        const id = b.dataset.deck;
        state.decks = state.decks.includes(id) ? state.decks.filter((x) => x !== id) : [...state.decks, id];
        save();
        draw();
      })
    );
    $('#custom-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const text = e.target.elements.text.value.trim().replace(/^yo nunca nunca\s*/i, '');
      if (!text) return;
      state.custom.push(text);
      save();
      draw();
      $('#custom-form input').focus();
    });
    $$('[data-remove]', el).forEach((b) =>
      b.addEventListener('click', () => {
        state.custom.splice(Number(b.dataset.remove), 1);
        save();
        draw();
      })
    );
    $('#start').onclick = () => {
      state.game = { cards: buildNeverDeck(state.decks, state.custom), index: 0 };
      save();
      draw();
    };
  }

  /*-------- Tarjetas --------*/

  function drawCard(direction = 0) {
    const { cards, index } = state.game;
    ctx.setActions(html`
      <button class="icon-btn" id="penalty-btn" aria-label="Castigo"><i class="fa-solid fa-bolt"></i></button>
      <button class="icon-btn" id="setup-btn" aria-label="Temas"><i class="fa-solid fa-sliders"></i></button>`);
    $('#penalty-btn').onclick = showPenalty;
    $('#setup-btn').onclick = () => {
      state.game = null;
      save();
      draw();
    };

    if (index >= cards.length) {
      render(
        el,
        html`
          <section class="card done-card">
            <img src="img/gift_green.webp" alt="" class="state-img" />
            <h2>¡Se acabaron las frases!</h2>
            <p class="muted">¿Quién se quedó con más dedos?</p>
          </section>
          <button class="btn btn-primary btn-block btn-lg" id="reshuffle"><i class="fa-solid fa-shuffle"></i> Revolver y jugar otra vez</button>
          <button class="btn btn-ghost btn-block" id="back-setup"><i class="fa-solid fa-sliders"></i> Cambiar temas</button>`
      );
      confetti({ particleCount: 120, spread: 80, origin: { y: 0.4 }, colors: ['#FF8211', '#64F8A9', '#ffffff'] });
      $('#reshuffle').onclick = () => {
        state.game = { cards: buildNeverDeck(state.decks, state.custom), index: 0 };
        save();
        draw();
      };
      $('#back-setup').onclick = () => {
        state.game = null;
        save();
        draw();
      };
      return;
    }

    render(
      el,
      html`
        <p class="card-counter small">${index + 1} de ${cards.length}</p>
        <section class="never-card ${direction > 0 ? 'in-next' : direction < 0 ? 'in-prev' : ''}" id="never-card">
          <span class="never-label">Yo nunca nunca…</span>
          <p class="never-text">${neverPhrase(cards[index]).replace(/^Yo nunca nunca\s*/, '')}</p>
          <span class="never-hint small">Si sí lo has hecho, baja un dedo ✋</span>
        </section>
        <div class="btn-row never-nav">
          <button class="btn btn-ghost" id="prev" ${index === 0 ? 'disabled' : ''}><i class="fa-solid fa-chevron-left"></i> Anterior</button>
          <button class="btn btn-primary" id="next">Siguiente <i class="fa-solid fa-chevron-right"></i></button>
        </div>`
    );

    const go = (delta) => {
      const next = state.game.index + delta;
      if (next < 0) return;
      state.game.index = next;
      save();
      drawCard(delta);
    };
    $('#next').onclick = () => go(1);
    $('#prev').onclick = () => go(-1);

    // Deslizar la tarjeta: izquierda = siguiente, derecha = anterior
    const card = $('#never-card');
    let startX = null;
    card.addEventListener('touchstart', (e) => (startX = e.touches[0].clientX), { passive: true });
    card.addEventListener('touchend', (e) => {
      if (startX === null) return;
      const dx = e.changedTouches[0].clientX - startX;
      startX = null;
      if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
    });
  }

  function showPenalty() {
    const r = randomPenalty(recentPenalties);
    recentPenalties = r.recent;
    sheet(
      html`<p class="penalty-sheet">${r.choice}</p>
        <button class="btn btn-ghost btn-block" id="other-penalty"><i class="fa-solid fa-shuffle"></i> Otro castigo</button>`,
      {
        title: 'Castigo para quien se quedó sin dedos',
        onMount: (root) =>
          root.querySelector('#other-penalty').addEventListener('click', () => {
            const n = randomPenalty(recentPenalties);
            recentPenalties = n.recent;
            root.querySelector('.penalty-sheet').textContent = n.choice;
          }),
      }
    );
  }

  draw();
}
