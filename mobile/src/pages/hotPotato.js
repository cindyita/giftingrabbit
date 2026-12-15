import confetti from 'canvas-confetti';
import { html, render, $ } from '../ui.js';
import { POTATO_DURATIONS, potatoDuration, tickInterval, randomPenalty, randomCategory } from '../games/party.js';
import { unlockAudio, tick, boom, buzzLight, buzzStrong } from '../games/fx.js';

const KEY = 'gr-potato-settings';

function loadSettings() {
  try {
    return { duration: 'normal', categories: true, sound: true, ...JSON.parse(localStorage.getItem(KEY) || '{}') };
  } catch (e) {
    return { duration: 'normal', categories: true, sound: true };
  }
}

export async function hotPotatoPage(el, ctx) {
  let settings = loadSettings();
  let recentPenalties = [];
  let recentCategories = [];
  let timer = null;
  let running = false;

  const save = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(settings));
    } catch (e) {}
  };

  function stop() {
    running = false;
    clearTimeout(timer);
    timer = null;
  }
  ctx.onCleanup(stop);

  function drawSetup() {
    stop();
    ctx.setActions(html``);
    render(
      el,
      html`
        <section class="card potato-intro">
          <div class="potato-icon"><i class="fa-solid fa-bomb"></i></div>
          <h2>Papa caliente</h2>
          <p class="muted">Pásense el teléfono mientras hace tic-tac. Va a explotar en un momento al azar: ¡quien lo tenga en la mano pierde y cumple un castigo!</p>
        </section>

        <section class="card">
          <h3 class="card-title"><i class="fa-solid fa-stopwatch"></i> Duración</h3>
          <div class="segmented" id="duration">
            ${Object.entries(POTATO_DURATIONS).map(
              ([key, d]) => html`<button data-duration="${key}" class="${settings.duration === key ? 'active' : ''}">${d.label}<small>${d.min}–${d.max}s</small></button>`
            )}
          </div>
        </section>

        <section class="card">
          <label class="switch-row">
            <span>
              <strong>Decir una palabra antes de pasarlo</strong>
              <span class="muted small">Sale una categoría (ej. "Frutas"): cada quien dice una palabra que no se haya dicho y lo pasa.</span>
            </span>
            <input type="checkbox" id="opt-categories" ${settings.categories ? 'checked' : ''} />
          </label>
          <div class="divider"></div>
          <label class="switch-row">
            <span><strong>Sonido y vibración</strong></span>
            <input type="checkbox" id="opt-sound" ${settings.sound ? 'checked' : ''} />
          </label>
        </section>

        <button class="btn btn-primary btn-block btn-lg" id="start"><i class="fa-solid fa-play"></i> ¡Empezar!</button>`
    );

    el.querySelectorAll('[data-duration]').forEach((b) =>
      b.addEventListener('click', () => {
        settings.duration = b.dataset.duration;
        save();
        el.querySelectorAll('[data-duration]').forEach((x) => x.classList.toggle('active', x === b));
      })
    );
    $('#opt-categories').onchange = (e) => {
      settings.categories = e.target.checked;
      save();
    };
    $('#opt-sound').onchange = (e) => {
      settings.sound = e.target.checked;
      save();
    };
    $('#start').onclick = startRound;
  }

  function startRound() {
    if (settings.sound) unlockAudio();
    const total = potatoDuration(settings.duration);
    const started = performance.now();
    let category = null;
    if (settings.categories) {
      const r = randomCategory(recentCategories);
      category = r.choice;
      recentCategories = r.recent;
    }

    ctx.setActions(html``);
    render(
      el,
      html`
        <section class="potato-stage">
          ${category
            ? html`<div class="potato-category">
                <span class="small">Categoría</span>
                <strong>${category}</strong>
                <span class="small">Di una palabra y pásalo</span>
              </div>`
            : html`<div class="potato-category"><strong>¡Pásalo rápido!</strong></div>`}
          <div class="potato-bomb" id="bomb"><i class="fa-solid fa-bomb"></i></div>
          <button class="btn btn-ghost" id="stop"><i class="fa-solid fa-stop"></i> Detener</button>
        </section>`
    );
    $('#stop').onclick = drawSetup;

    running = true;
    let high = false;
    const loop = () => {
      if (!running) return;
      const elapsed = performance.now() - started;
      if (elapsed >= total) return explode();
      high = !high;
      if (settings.sound) {
        tick(high);
        buzzLight();
      }
      const bomb = $('#bomb');
      if (bomb) {
        bomb.classList.remove('pulse');
        void bomb.offsetWidth;
        bomb.classList.add('pulse');
      }
      timer = setTimeout(loop, Math.min(tickInterval(elapsed), total - elapsed));
    };
    loop();
  }

  function explode() {
    stop();
    if (settings.sound) {
      boom();
      buzzStrong();
    }
    const r = randomPenalty(recentPenalties);
    recentPenalties = r.recent;
    drawExploded(r.choice);
    confetti({ particleCount: 160, spread: 120, startVelocity: 45, origin: { y: 0.45 }, colors: ['#e2483d', '#FF8211', '#ffd23f'] });
  }

  function drawExploded(penalty) {
    render(
      el,
      html`
        <section class="potato-boom">
          <div class="boom-text">¡BOOM!</div>
          <p>Quien tenga el teléfono pierde 😅</p>
        </section>
        <section class="card penalty-card">
          <p class="small muted">Castigo</p>
          <h2 id="penalty">${penalty}</h2>
          <button class="btn btn-ghost btn-sm" id="other"><i class="fa-solid fa-shuffle"></i> Otro castigo</button>
        </section>
        <button class="btn btn-primary btn-block btn-lg" id="again"><i class="fa-solid fa-rotate"></i> Otra ronda</button>
        <button class="btn btn-ghost btn-block" id="settings"><i class="fa-solid fa-sliders"></i> Ajustes del juego</button>`
    );
    $('#other').onclick = () => {
      const r = randomPenalty(recentPenalties);
      recentPenalties = r.recent;
      $('#penalty').textContent = r.choice;
    };
    $('#again').onclick = startRound;
    $('#settings').onclick = drawSetup;
  }

  drawSetup();
}
