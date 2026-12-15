import { randomInt, shuffle } from './random.js';
import { PENALTIES, CATEGORIES, NEVER_DECKS } from './partyContent.js';

/*-------- Papa caliente --------*/

/** Duraciones en segundos: la explosión cae en un momento al azar dentro del rango. */
export const POTATO_DURATIONS = {
  short: { label: 'Corta', min: 10, max: 25 },
  normal: { label: 'Normal', min: 20, max: 45 },
  long: { label: 'Larga', min: 35, max: 75 },
};

export function potatoDuration(key = 'normal') {
  const d = POTATO_DURATIONS[key] || POTATO_DURATIONS.normal;
  return (d.min + randomInt((d.max - d.min) * 10 + 1) / 10) * 1000;
}

/**
 * Intervalo entre "tics" en ms. Se acelera con el tiempo transcurrido (no con el tiempo que falta),
 * así el sonido no revela cuándo va a explotar.
 */
export function tickInterval(elapsedMs) {
  return Math.max(140, 700 - elapsedMs / 60);
}

/** Toma un elemento al azar evitando repetir los últimos usados. */
export function pickFresh(list, recent = [], memory = 6) {
  const pool = list.filter((x) => !recent.includes(x));
  const choice = (pool.length ? pool : list)[randomInt((pool.length ? pool : list).length)];
  return { choice, recent: [...recent, choice].slice(-Math.min(memory, list.length - 1)) };
}

export const randomPenalty = (recent) => pickFresh(PENALTIES, recent);
export const randomCategory = (recent) => pickFresh(CATEGORIES, recent);

/*-------- Yo nunca nunca --------*/

/** Arma una baraja revuelta con los mazos elegidos y las frases propias. */
export function buildNeverDeck(deckIds, customCards = []) {
  const cards = NEVER_DECKS.filter((d) => deckIds.includes(d.id)).flatMap((d) => d.cards);
  const custom = customCards.map((c) => c.trim()).filter(Boolean);
  return shuffle([...new Set([...cards, ...custom])]);
}

export const START_FINGERS = 5;
