import { shuffle } from './random.js';

const norm = (s) => String(s ?? '').trim().toLowerCase();

/**
 * Sorteo rápido (misma idea que en la web): cada elemento de la izquierda recibe uno de la derecha,
 * sin repetir, y se evita que alguien quede con su mismo texto (p. ej. "Ana" → "Ana").
 *
 * A diferencia de la versión web, reintenta hasta encontrar una combinación sin coincidencias.
 * Si es imposible (p. ej. todos los textos iguales), devuelve la que tenga menos y las marca.
 *
 * @param {{left: string, right: string}[]} rows
 * @returns {{ results: {left: string, right: string, clash: boolean}[], clashes: number }}
 */
export function quickRaffle(rows) {
  const lefts = rows.map((r) => r.left.trim());
  const rights = rows.map((r) => r.right.trim());

  let best = null;
  let bestClashes = Infinity;

  for (let attempt = 0; attempt < 500 && bestClashes > 0; attempt++) {
    const candidate = shuffle(rights);
    const clashes = candidate.reduce((n, r, i) => n + (norm(r) === norm(lefts[i]) ? 1 : 0), 0);
    if (clashes < bestClashes) {
      best = candidate;
      bestClashes = clashes;
    }
  }

  return {
    results: lefts.map((left, i) => ({ left, right: best[i], clash: norm(left) === norm(best[i]) })),
    clashes: bestClashes,
  };
}
