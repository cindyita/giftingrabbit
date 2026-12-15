import confetti from 'canvas-confetti';
import { html, render, $, $$, toast, sheet, confirmDialog, actionSheet } from '../ui.js';
import * as E from '../games/elephant.js';
import { shareText } from '../native.js';

const KEY = 'gr-elephant';
const NAMES_KEY = 'gr-elephant-names';

const party = (opts = {}) => confetti({ particleCount: 120, spread: 70, origin: { y: 0.4 }, colors: ['#FF8211', '#64F8A9', '#ffffff'], ...opts });

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && s.version === 1) return s;
  } catch (e) {}
  return null;
}

function save(state) {
  try {
    if (state) localStorage.setItem(KEY, JSON.stringify(state));
    else localStorage.removeItem(KEY);
  } catch (e) {}
}

function savedNames() {
  try {
    const n = JSON.parse(localStorage.getItem(NAMES_KEY));
    if (Array.isArray(n)) return n;
  } catch (e) {}
  return [];
}

const stealDots = (g) =>
  html`<span class="steal-dots" title="Robado ${g.steals} de ${E.MAX_STEALS} veces">${[0, 1, 2].map(
    (i) => html`<i class="${i < g.steals ? 'on' : ''}"></i>`
  )}</span>`;

const rulesHtml = (finalRound = true) => html`
  <ol class="rules small">
    <li>Cada quien lleva un regalo envuelto a la mesa y se sortean los turnos.</li>
    <li>En su turno, cada jugador <strong>abre un regalo</strong> de la mesa (y escribe en la app qué salió) o <strong>roba</strong> cualquier regalo que ya se haya abierto.</li>
    <li>Al que le roban puede abrir otro regalo o robarle a otra persona, pero <strong>no puede recuperar de inmediato</strong> el que le quitaron.</li>
    <li>Un regalo solo se puede robar <strong>3 veces</strong>; después se queda con quien lo tenga.</li>
    ${finalRound
      ? html`<li>Ronda final: el primer jugador decide si <strong>se queda</strong> con su regalo o lo <strong>cambia</strong> por el de alguien. Al que le cambian decide lo mismo, y así hasta que alguien se queda con el suyo.</li>`
      : html`<li>El juego termina cuando se abre el último regalo.</li>`}
  </ol>`;

export async function elephantPage(el, ctx) {
  let state = load();
  let names = state ? state.players.map((p) => p.name) : savedNames();
  let finalRound = state ? E.hasFinalRound(state) : true;

  function setState(next) {
    state = next;
    save(state);
    draw();
  }

  function headerActions() {
    const playing = state && state.phase !== 'setup';
    ctx.setActions(
      playing
        ? html`
            <button class="icon-btn" id="undo-btn" aria-label="Deshacer" ${state.undo?.length ? '' : 'disabled'}><i class="fa-solid fa-rotate-left"></i></button>
            <button class="icon-btn" id="menu-btn" aria-label="Opciones"><i class="fa-solid fa-ellipsis-vertical"></i></button>`
        : html``
    );
    $('#undo-btn')?.addEventListener('click', () => {
      setState(E.undoLast(state));
      toast('Se deshizo el último movimiento', 'info');
    });
    $('#menu-btn')?.addEventListener('click', async () => {
      const choice = await actionSheet('Elefante blanco', [
        { label: 'Ver reglas', icon: 'fa-book', value: 'rules' },
        { label: 'Nueva partida (mismos jugadores)', icon: 'fa-rotate', value: 'restart' },
        { label: 'Cambiar jugadores', icon: 'fa-users', value: 'players', danger: true },
      ]);
      if (choice === 'rules') sheet(rulesHtml(E.hasFinalRound(state)), { title: '¿Cómo se juega?' });
      if (choice === 'restart' && (await confirmDialog({ title: '¿Empezar una partida nueva?', text: 'Se pierde la partida actual.', okText: 'Empezar de nuevo', danger: true }))) {
        setState(E.newGame(names, { finalRound }));
      }
      if (choice === 'players' && (await confirmDialog({ title: '¿Cambiar jugadores?', text: 'Se pierde la partida actual.', okText: 'Cambiar', danger: true }))) {
        save(null);
        state = null;
        draw();
      }
    });
  }

  function draw() {
    headerActions();
    if (!state || state.phase === 'setup') {
      if (state && state.order.length) return drawOrder();
      return drawSetup();
    }
    if (state.phase === 'done') return drawDone();
    return drawGame();
  }

  /*-------- 1. Jugadores --------*/

  function drawSetup() {
    render(
      el,
      html`
        <details class="card info">
          <summary><i class="fa-solid fa-circle-question"></i> ¿Cómo se juega?</summary>
          ${rulesHtml(finalRound)}
        </details>

        <section class="card">
          <h3 class="card-title"><i class="fa-solid fa-users"></i> Jugadores <span class="badge">${names.length}</span></h3>
          <form class="add-row" id="add-form">
            <input name="name" placeholder="Nombre del jugador" autocomplete="off" enterkeyhint="done" maxlength="40" />
            <button class="btn btn-primary" type="submit" aria-label="Agregar"><i class="fa-solid fa-plus"></i></button>
          </form>
          <div class="name-list">
            ${names.length
              ? names.map(
                  (n, i) => html`<div class="name-item">
                    <span class="avatar-letter">${n.slice(0, 1).toUpperCase()}</span>
                    <span>${n}</span>
                    <button class="icon-btn small" data-remove="${i}" aria-label="Quitar"><i class="fa-solid fa-xmark"></i></button>
                  </div>`
                )
              : html`<p class="muted small center">Agrega a todas las personas que llevaron regalo.</p>`}
          </div>
        </section>

        <section class="card">
          <label class="switch-row">
            <span>
              <strong>Ronda final</strong>
              <span class="muted small">Cuando todos abran su regalo, el primer jugador puede cambiar el suyo y se sigue hasta que alguien se quede con el que tiene. Desactívala para terminar al abrir el último regalo.</span>
            </span>
            <input type="checkbox" id="final-round" ${finalRound ? 'checked' : ''} />
          </label>
        </section>

        <button class="btn btn-primary btn-block btn-lg" id="draw-btn" ${names.length < 2 ? 'disabled' : ''}>
          <i class="fa-solid fa-shuffle"></i> Sortear turnos
        </button>`
    );

    const form = $('#add-form');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = form.elements.name.value.trim();
      if (!name) return;
      if (names.some((n) => n.toLowerCase() === name.toLowerCase())) return toast('Ese nombre ya está en la lista', 'error');
      names.push(name);
      localStorage.setItem(NAMES_KEY, JSON.stringify(names));
      draw();
      $('#add-form input').focus();
    });
    $$('[data-remove]', el).forEach((b) =>
      b.addEventListener('click', () => {
        names.splice(Number(b.dataset.remove), 1);
        localStorage.setItem(NAMES_KEY, JSON.stringify(names));
        draw();
      })
    );
    $('#final-round').addEventListener('change', (e) => (finalRound = e.target.checked));
    $('#draw-btn').addEventListener('click', () => {
      setState(E.drawOrder(E.newGame(names, { finalRound })));
      party();
    });
  }

  /*-------- 2. Orden de turnos --------*/

  function drawOrder() {
    render(
      el,
      html`
        <section class="card">
          <h3 class="card-title"><i class="fa-solid fa-list-ol"></i> Orden de turnos</h3>
          <ol class="turn-order">
            ${state.order.map((id) => html`<li><span>${E.playerName(state, id)}</span></li>`)}
          </ol>
          <p class="muted small">Pon todos los regalos en la mesa.${E.hasFinalRound(state) ? ` Al final, ${E.playerName(state, state.order[0])} podrá cambiar su regalo.` : ' El juego termina al abrir el último regalo.'}</p>
        </section>
        <button class="btn btn-primary btn-block btn-lg" id="start-btn"><i class="fa-solid fa-play"></i> ¡Empezar!</button>
        <div class="btn-row">
          <button class="btn btn-secondary" id="redraw"><i class="fa-solid fa-shuffle"></i> Volver a sortear</button>
          <button class="btn btn-ghost" id="back-players"><i class="fa-solid fa-users"></i> Jugadores</button>
        </div>`
    );
    $('#start-btn').onclick = () => setState(E.start(state));
    $('#redraw').onclick = () => {
      setState(E.drawOrder(state));
      party({ particleCount: 60 });
    };
    $('#back-players').onclick = () => {
      state = null;
      save(null);
      draw();
    };
  }

  /*-------- 3. Partida --------*/

  function drawGame() {
    const final = state.phase === 'final';
    const actorName = E.playerName(state, state.actor);
    const options = E.stealable(state);
    const myGift = E.giftOf(state, state.actor);
    const justLost = state.forbiddenGiftId ? state.gifts.find((g) => g.id === state.forbiddenGiftId) : null;

    let headline, hint;
    if (final && !justLost) {
      headline = html`Ronda final: <strong>${actorName}</strong>`;
      hint = html`¿Se queda con <strong>${myGift?.name}</strong> o lo cambia por otro regalo?`;
    } else if (final) {
      headline = html`<strong>${actorName}</strong> recibió <strong>${myGift?.name}</strong>`;
      hint = html`Le quitaron <strong>${justLost.name}</strong>. ¿Se queda con lo que recibió o lo cambia?`;
    } else if (justLost) {
      headline = html`¡A <strong>${actorName}</strong> le robaron!`;
      hint = html`Le quitaron <strong>${justLost.name}</strong>. Puede abrir otro regalo o robarle a alguien más.`;
    } else {
      headline = html`Le toca a <strong>${actorName}</strong>`;
      hint = options.length ? html`Puede abrir un regalo de la mesa o robar.` : html`Abre un regalo de la mesa.`;
    }

    render(
      el,
      html`
        <section class="card turn-card ${justLost ? 'stolen' : ''}">
          <p class="turn-meta small">
            ${final ? 'Ronda final' : html`Turno ${state.turnIndex + 1} de ${state.order.length}`}
            · <i class="fa-solid fa-gift"></i> ${E.unopenedCount(state)} en la mesa
          </p>
          <h2 class="turn-headline">${headline}</h2>
          <p class="muted">${hint}</p>

          ${E.canOpen(state)
            ? html`<button class="btn btn-primary btn-block btn-lg" id="open-btn"><i class="fa-solid fa-gift"></i> Abrir regalo nuevo</button>`
            : ''}
          ${E.canKeep(state)
            ? html`<button class="btn btn-secondary btn-block btn-lg" id="keep-btn"><i class="fa-solid fa-hand-holding-heart"></i> Quedarse con ${myGift?.name}</button>`
            : ''}

          ${options.length
            ? html`<p class="small steal-title"><strong>${final ? 'Cambiar por:' : 'Robar:'}</strong></p>
                <div class="steal-list">
                  ${options.map(
                    (g) => html`<button class="steal-item" data-steal="${g.id}">
                      <span class="steal-gift"><i class="fa-solid fa-gift"></i> ${g.name}</span>
                      <span class="muted small">de ${E.playerName(state, g.holder)}</span>
                      ${stealDots(g)}
                    </button>`
                  )}
                </div>`
            : state.gifts.length && !final
              ? html`<p class="muted small"><i class="fa-solid fa-circle-info"></i> No hay regalos que se puedan robar ahora.</p>`
              : ''}
        </section>

        <section class="card pb-1">
          <h3 class="card-title"><i class="fa-solid fa-users"></i> Jugadores</h3>
          <div class="board">
            ${state.order.map((id, i) => {
              const g = E.giftOf(state, id);
              return html`<div class="board-row ${id === state.actor ? 'active' : ''}">
                <span class="board-num">${i + 1}</span>
                <span class="board-name">${E.playerName(state, id)}</span>
                <span class="board-gift">
                  ${g
                    ? html`${g.steals >= E.MAX_STEALS ? html`<i class="fa-solid fa-lock" title="Ya no se puede robar"></i>` : ''} ${g.name} ${stealDots(g)}`
                    : html`<span class="muted">—</span>`}
                </span>
              </div>`;
            })}
          </div>
        </section>

        ${historyHtml()}`
    );

    $('#open-btn')?.addEventListener('click', openDialog);
    $('#keep-btn')?.addEventListener('click', async () => {
      if (!(await confirmDialog({ title: `¿${actorName} se queda con ${myGift?.name}?`, text: 'Con esto termina el juego.', okText: 'Sí, terminar' }))) return;
      setState(E.keep(state));
      party({ particleCount: 200, spread: 100 });
    });
    $$('[data-steal]', el).forEach((b) =>
      b.addEventListener('click', async () => {
        const g = state.gifts.find((x) => x.id === Number(b.dataset.steal));
        const victim = E.playerName(state, g.holder);
        const ok = await confirmDialog({
          title: final ? `¿Cambiar por "${g.name}"?` : `¿Robar "${g.name}"?`,
          text: final
            ? `${actorName} le da ${myGift?.name} a ${victim} y se queda con ${g.name}.`
            : `${actorName} le quita ${g.name} a ${victim}.${g.steals + 1 >= E.MAX_STEALS ? ' Será su último robo: después ya nadie lo podrá robar.' : ''}`,
          okText: final ? 'Cambiar' : 'Robar',
        });
        if (!ok) return;
        setState(E.steal(state, g.id));
        if (state.phase === 'done') party({ particleCount: 200, spread: 100 });
      })
    );
  }

  function openDialog() {
    const actorName = E.playerName(state, state.actor);
    return sheet(
      html`<form class="form" id="open-form">
        <label>¿Qué regalo le salió a ${actorName}?
          <input name="gift" required maxlength="60" placeholder="Ej. Taza de unicornio" autocomplete="off" enterkeyhint="done" />
        </label>
        <button class="btn btn-primary btn-block" type="submit"><i class="fa-solid fa-check"></i> Listo</button>
      </form>`,
      {
        title: `${actorName} abre un regalo`,
        onMount: (root, close) => {
          const input = root.querySelector('input');
          setTimeout(() => input.focus(), 250);
          root.querySelector('#open-form').addEventListener('submit', (e) => {
            e.preventDefault();
            const name = input.value.trim();
            if (!name) return;
            close();
            setState(E.openGift(state, name));
            party({ particleCount: 50, spread: 50 });
            if (state.phase === 'final') toast('¡Todos tuvieron su turno! Empieza la ronda final', 'info');
          });
        },
      }
    );
  }

  function historyHtml() {
    if (!state.log.length) return '';
    const icons = { open: 'fa-gift', steal: 'fa-hand', phase: 'fa-flag', end: 'fa-trophy' };
    return html`<details class="card history">
      <summary><i class="fa-solid fa-clock-rotate-left"></i> Historial (${state.log.length})</summary>
      <ul>
        ${[...state.log].reverse().map((l) => html`<li class="log-${l.type}"><i class="fa-solid ${icons[l.type] || 'fa-circle'}"></i> ${l.text}</li>`)}
      </ul>
    </details>`;
  }

  /*-------- 4. Final --------*/

  function drawDone() {
    const res = E.results(state);
    render(
      el,
      html`
        <section class="card done-card">
          <img src="img/gift_green.webp" alt="" class="state-img" />
          <h2>¡Fin del elefante blanco!</h2>
          <p class="muted small">${state.endReason}</p>
        </section>
        <section class="card">
          <h3 class="card-title"><i class="fa-solid fa-trophy"></i> Así quedaron los regalos</h3>
          <div class="qr-results">
            ${res.map(
              (r) => html`<div class="qr-result"><span>${r.player}</span><i class="fa-solid fa-chevron-right"></i><strong>${r.gift?.name || '—'}</strong></div>`
            )}
          </div>
        </section>
        <button class="btn btn-primary btn-block" id="share"><i class="fa-solid fa-share-nodes"></i> Compartir resultado</button>
        <div class="btn-row">
          <button class="btn btn-secondary" id="again"><i class="fa-solid fa-rotate"></i> Jugar otra vez</button>
          <button class="btn btn-ghost" id="undo-end"><i class="fa-solid fa-rotate-left"></i> Deshacer</button>
        </div>
        ${historyHtml()}`
    );
    $('#share').onclick = () =>
      shareText('Elefante blanco', `🐘🎁 Elefante blanco - Gifting Rabbit\n\n${res.map((r) => `${r.player}: ${r.gift?.name || '—'}`).join('\n')}`);
    $('#again').onclick = () => setState(E.newGame(names, { finalRound }));
    $('#undo-end').onclick = () => setState(E.undoLast(state));
  }

  draw();
}
