import { html, render } from '../ui.js';

/** Lista de juegos. Para agregar uno nuevo: una entrada aquí + su ruta en main.js. */
const GAMES = [
  {
    path: '/games/quick',
    icon: 'fa-dice',
    title: 'Sorteo rápido',
    text: 'Revuelve nombres para un intercambio sencillo, sortear turnos o decidir quién trae la botana.',
  },
  {
    path: '/games/elephant',
    icon: 'fa-gift',
    title: 'Elefante blanco',
    text: 'Se sortean turnos, cada quien abre un regalo de la mesa o le roba el suyo a alguien más.',
  },
  {
    path: '/games/potato',
    icon: 'fa-bomb',
    title: 'Papa caliente',
    text: 'Pásense el teléfono mientras hace tic-tac. ¡A quien le explote, cumple un castigo!',
  },
  {
    path: '/games/never',
    icon: 'fa-hand',
    title: 'Yo nunca nunca',
    text: 'Frases de Navidad, regalos, oficina y más. Quien sí lo ha hecho baja un dedo.',
  },
];

export async function gamesPage(el) {
  render(
    el,
    html`
      <p class="card muted small">Juegos rápidos para tus reuniones. Funcionan sin internet y no necesitan crear un intercambio.</p>
      <div class="game-list">
        ${GAMES.map(
          (g) => html`<a class="card game-card" href="#${g.path}">
            <span class="game-icon"><i class="fa-solid ${g.icon}"></i></span>
            <span class="game-text">
              <strong>${g.title}</strong>
              <span class="muted small">${g.text}</span>
            </span>
            <i class="fa-solid fa-chevron-right muted"></i>
          </a>`
        )}
        <div class="card game-card soon">
          <span class="game-icon"><i class="fa-solid fa-wand-magic-sparkles"></i></span>
          <span class="game-text">
            <strong>Más juegos pronto</strong>
            <span class="muted small">Estamos preparando más dinámicas para tus intercambios.</span>
          </span>
        </div>
      </div>`
  );
}
