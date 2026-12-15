import { shuffle } from './random.js';

/**
 * Juego del elefante blanco. Lógica pura (sin interfaz) para poder probarla.
 *
 * Reglas:
 * 1. Se sortean los turnos. Hay un regalo en la mesa por cada jugador.
 * 2. En su turno, el jugador abre un regalo nuevo (y escribe qué era) o roba cualquier regalo ya abierto.
 * 3. Al que le roban puede abrir uno nuevo o robarle a otra persona, pero no puede recuperar
 *    de inmediato el regalo que le acaban de quitar.
 * 4. Un regalo solo se puede robar 3 veces; después queda fijo con quien lo tenga.
 * 5. Ronda final (opcional; si se desactiva, el juego termina al abrir el último regalo).
 *    Cuando todos tuvieron turno, el primer jugador puede quedarse con su regalo (fin) o cambiarlo
 *    por el de otra persona. Al que le quitan el regalo recibe el del otro y decide igual:
 *    quedarse (fin) o cambiar. Se juega hasta que alguien decide quedarse.
 */

export const MAX_STEALS = 3;

export function newGame(names, { finalRound = true } = {}) {
  const players = names.map((name, i) => ({ id: i + 1, name: name.trim() }));
  return {
    version: 1,
    players,
    order: [],
    gifts: [],
    finalRound,
    phase: 'setup', // setup → turns → final → done
    turnIndex: 0,
    actor: null,
    forbiddenGiftId: null,
    turnStart: true,
    lastOpenedGiftId: null,
    endReason: null,
    log: [],
    undo: [],
  };
}

export function drawOrder(state) {
  return { ...state, order: shuffle(state.players.map((p) => p.id)) };
}

export function start(state) {
  if (state.players.length < 2) throw new Error('Se necesitan al menos 2 jugadores');
  const s = state.order.length ? state : drawOrder(state);
  return { ...s, phase: 'turns', turnIndex: 0, actor: s.order[0], turnStart: true, forbiddenGiftId: null, log: [], undo: [] };
}

export const playerName = (state, id) => state.players.find((p) => p.id === id)?.name ?? '?';
export const giftOf = (state, playerId) => state.gifts.find((g) => g.holder === playerId) || null;
export const unopenedCount = (state) => state.players.length - state.gifts.length;

/** Regalos que el jugador en turno puede robar ahora mismo. */
export function stealable(state) {
  if (state.phase !== 'turns' && state.phase !== 'final') return [];
  return state.gifts.filter((g) => {
    if (g.holder === state.actor) return false;
    if (g.steals >= MAX_STEALS) return false;
    if (g.id === state.forbiddenGiftId) return false;
    return true;
  });
}

/** Partidas guardadas antes de esta opción siempre tenían ronda final. */
export const hasFinalRound = (state) => state.finalRound !== false;

export const canOpen = (state) => state.phase === 'turns' && unopenedCount(state) > 0;
export const canKeep = (state) => state.phase === 'final';

function snapshot(state) {
  const { undo, ...rest } = state;
  return JSON.parse(JSON.stringify(rest));
}

function withUndo(state) {
  return { ...state, undo: [...state.undo, snapshot(state)].slice(-100) };
}

function addLog(state, text, type) {
  return { ...state, log: [...state.log, { text, type }] };
}

function nextTurn(state) {
  const turnIndex = state.turnIndex + 1;
  if (turnIndex >= state.order.length && !hasFinalRound(state)) {
    return finish({ ...state, turnIndex }, 'Se abrió el último regalo.');
  }
  if (turnIndex >= state.order.length) {
    return addLog(
      { ...state, phase: 'final', turnIndex, actor: state.order[0], forbiddenGiftId: null, turnStart: true },
      `Todos tuvieron su turno. ${playerName(state, state.order[0])} decide si se queda con su regalo o lo cambia.`,
      'phase'
    );
  }
  return { ...state, turnIndex, actor: state.order[turnIndex], forbiddenGiftId: null, turnStart: true };
}

/** El jugador en turno abre un regalo nuevo de la mesa. */
export function openGift(state, description) {
  if (!canOpen(state)) throw new Error('No se puede abrir un regalo ahora');
  const name = String(description || '').trim() || `Regalo ${state.gifts.length + 1}`;
  let s = withUndo(state);
  const gift = { id: s.gifts.length + 1, name, holder: s.actor, steals: 0, openedBy: s.actor };
  s = { ...s, gifts: [...s.gifts, gift], lastOpenedGiftId: gift.id };
  s = addLog(s, `${playerName(s, s.actor)} abrió: ${name}`, 'open');
  return nextTurn(s);
}

/** El jugador en turno roba (o, en la ronda final, intercambia) un regalo. */
export function steal(state, giftId) {
  const target = stealable(state).find((g) => g.id === giftId);
  if (!target) throw new Error('Ese regalo no se puede robar');

  let s = withUndo(state);
  const thief = s.actor;
  const victim = target.holder;
  const thiefGift = s.phase === 'final' ? giftOf(s, thief) : null;

  const gifts = s.gifts.map((g) => {
    if (g.id === target.id) return { ...g, holder: thief, steals: g.steals + 1 };
    if (thiefGift && g.id === thiefGift.id) return { ...g, holder: victim };
    return g;
  });
  const stolen = gifts.find((g) => g.id === target.id);
  s = { ...s, gifts };

  const lockNote = stolen.steals >= MAX_STEALS ? ' (ya no se puede robar más)' : '';
  s = addLog(
    s,
    s.phase === 'final'
      ? `${playerName(s, thief)} cambió su regalo por "${stolen.name}" de ${playerName(s, victim)}${lockNote}`
      : `${playerName(s, thief)} le robó "${stolen.name}" a ${playerName(s, victim)}${lockNote}`,
    'steal'
  );

  s = { ...s, actor: victim, forbiddenGiftId: target.id, turnStart: false };

  // En la ronda final, si el afectado ya no tiene a quién cambiarle, el juego termina
  if (s.phase === 'final' && stealable(s).length === 0) {
    return finish(s, `${playerName(s, victim)} ya no tiene regalos disponibles para cambiar.`);
  }
  return s;
}

/** Ronda final: el jugador en turno se queda con su regalo y el juego termina. */
export function keep(state) {
  if (!canKeep(state)) throw new Error('Solo en la ronda final');
  const s = withUndo(state);
  return finish(s, `${playerName(s, s.actor)} se quedó con su regalo.`);
}

function finish(state, reason) {
  return addLog({ ...state, phase: 'done', actor: null, forbiddenGiftId: null, endReason: reason }, `${reason} ¡Fin del juego!`, 'end');
}

export function undoLast(state) {
  if (!state.undo.length) return state;
  const prev = state.undo[state.undo.length - 1];
  return { ...prev, undo: state.undo.slice(0, -1) };
}

/** Resultado final: cada jugador con su regalo. */
export function results(state) {
  return state.order.map((id) => ({ player: playerName(state, id), gift: giftOf(state, id) }));
}
