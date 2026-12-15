import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../src/games/elephant.js';
import { quickRaffle } from '../src/games/quickRaffle.js';

const names = ['Ana', 'Beto', 'Caro', 'Dani'];

/** Partida con un orden fijo para poder probar casos concretos. */
function game(opts) {
  const s = E.newGame(names, opts);
  return E.start({ ...s, order: [1, 2, 3, 4] });
}

test('el primer jugador solo puede abrir', () => {
  const s = game();
  assert.equal(E.playerName(s, s.actor), 'Ana');
  assert.equal(E.stealable(s).length, 0);
  assert.ok(E.canOpen(s));
});

test('en su turno se puede robar cualquier regalo ya abierto', () => {
  let s = game();
  s = E.openGift(s, 'Taza'); // Ana
  s = E.openGift(s, 'Libro'); // Beto
  assert.deepEqual(E.stealable(s).map((g) => g.name).sort(), ['Libro', 'Taza']);
});

test('una partida guardada con la regla vieja también deja robar cualquiera', () => {
  let s = game();
  s = { ...s, onlyLastOpened: true };
  s = E.openGift(s, 'Taza');
  s = E.openGift(s, 'Libro');
  assert.equal(E.stealable(s).length, 2);
});

test('sin ronda final, el juego termina al abrir el último regalo', () => {
  let s = game({ finalRound: false });
  for (const n of ['a', 'b', 'c']) s = E.openGift(s, n);
  assert.equal(s.phase, 'turns');
  s = E.openGift(s, 'd');
  assert.equal(s.phase, 'done');
  assert.match(s.endReason, /último regalo/);
  assert.deepEqual(E.results(s).map((r) => r.gift.name), ['a', 'b', 'c', 'd']);
});

test('sin ronda final, un robo en el último turno no termina el juego hasta que se abra el último regalo', () => {
  let s = game({ finalRound: false });
  for (const n of ['a', 'b', 'c']) s = E.openGift(s, n);
  s = E.steal(s, 1); // Dani roba "a" a Ana
  assert.equal(s.phase, 'turns');
  assert.equal(E.playerName(s, s.actor), 'Ana');
  s = E.openGift(s, 'd'); // Ana abre el último
  assert.equal(s.phase, 'done');
  assert.equal(E.giftOf(s, 1).name, 'd');
});

test('las partidas guardadas antes de la opción tienen ronda final', () => {
  let s = game();
  delete s.finalRound;
  for (const n of ['a', 'b', 'c', 'd']) s = E.openGift(s, n);
  assert.equal(s.phase, 'final');
});

test('al que le roban no puede recuperar su regalo inmediatamente, pero sí robar otro', () => {
  let s = game();
  s = E.openGift(s, 'Taza'); // Ana
  s = E.openGift(s, 'Libro'); // Beto
  s = E.steal(s, 2); // Caro roba Libro a Beto
  assert.equal(E.playerName(s, s.actor), 'Beto');
  assert.deepEqual(E.stealable(s).map((g) => g.name), ['Taza']);
  assert.ok(E.canOpen(s));
  assert.throws(() => E.steal(s, 2));
  s = E.steal(s, 1); // Beto roba Taza a Ana
  assert.equal(E.playerName(s, s.actor), 'Ana');
  s = E.openGift(s, 'Bufanda'); // Ana abre otro; el turno pasa a Dani
  assert.equal(E.playerName(s, s.actor), 'Dani');
  assert.equal(E.giftOf(s, 1).name, 'Bufanda');
  assert.equal(E.giftOf(s, 2).name, 'Taza');
  assert.equal(E.giftOf(s, 3).name, 'Libro');
});

test('un regalo solo se puede robar 3 veces', () => {
  let s = E.start({ ...E.newGame(['A', 'B', 'C', 'D', 'E', 'F']), order: [1, 2, 3, 4, 5, 6] });
  s = E.openGift(s, 'Oro'); // A
  s = E.steal(s, 1); // B roba (1)
  s = E.openGift(s, 'x'); // A abre
  s = E.steal(s, 1); // C roba Oro (2)
  s = E.openGift(s, 'y'); // B abre
  s = E.steal(s, 1); // D roba Oro (3) → bloqueado
  assert.equal(s.gifts.find((g) => g.id === 1).steals, 3);
  s = E.openGift(s, 'z'); // C abre
  assert.ok(!E.stealable(s).some((g) => g.id === 1), 'Oro ya no se puede robar');
  assert.match(s.log.at(-2).text, /ya no se puede robar más/);
});

test('ronda final: el primero puede quedarse y termina', () => {
  let s = game();
  for (const n of ['a', 'b', 'c', 'd']) s = E.openGift(s, n);
  assert.equal(s.phase, 'final');
  assert.equal(E.playerName(s, s.actor), 'Ana');
  s = E.keep(s);
  assert.equal(s.phase, 'done');
  assert.equal(E.giftOf(s, 1).name, 'a');
});

test('ronda final: al cambiar, el otro recibe el regalo y decide; sigue hasta que alguien se queda', () => {
  let s = game();
  for (const n of ['a', 'b', 'c', 'd']) s = E.openGift(s, n);
  s = E.steal(s, 4); // Ana cambia "a" por "d" de Dani
  assert.equal(E.giftOf(s, 1).name, 'd');
  assert.equal(E.giftOf(s, 4).name, 'a');
  assert.equal(E.playerName(s, s.actor), 'Dani');
  assert.ok(!E.stealable(s).some((g) => g.name === 'd'), 'Dani no puede recuperar "d" de inmediato');
  s = E.steal(s, 2); // Dani cambia "a" por "b" de Beto
  assert.equal(E.playerName(s, s.actor), 'Beto');
  s = E.keep(s);
  assert.equal(s.phase, 'done');
  assert.deepEqual(E.results(s).map((r) => r.gift.name), ['d', 'a', 'c', 'b']);
});

test('deshacer regresa exactamente al estado anterior', () => {
  let s = game();
  s = E.openGift(s, 'Taza');
  const before = JSON.stringify({ ...s, undo: [] });
  s = E.openGift(s, 'Libro');
  s = E.undoLast(s);
  assert.equal(JSON.stringify({ ...s, undo: [] }), before);
});

test('miles de partidas al azar nunca rompen las reglas', () => {
  for (let run = 0; run < 3000; run++) {
    const n = 2 + (run % 9);
    const opts = { finalRound: run % 2 === 0 };
    let s = E.start(E.newGame(Array.from({ length: n }, (_, i) => `P${i}`), opts));
    let steps = 0;
    while (s.phase !== 'done') {
      assert.ok(++steps < 5000, 'la partida debe terminar');
      const options = E.stealable(s);
      const r = Math.random();
      if (s.phase === 'final') {
        s = options.length && r < 0.7 ? E.steal(s, options[Math.floor(Math.random() * options.length)].id) : E.keep(s);
      } else if (options.length && r < 0.5) {
        const pick = options[Math.floor(Math.random() * options.length)];
        assert.notEqual(pick.id, s.forbiddenGiftId);
        s = E.steal(s, pick.id);
      } else {
        assert.ok(E.canOpen(s), 'en la fase de turnos siempre debe poder abrir si no roba');
        s = E.openGift(s, `g${s.gifts.length}`);
      }
      for (const g of s.gifts) assert.ok(g.steals <= E.MAX_STEALS);
    }
    assert.equal(s.gifts.length, n, 'se abrieron todos los regalos');
    const holders = s.gifts.map((g) => g.holder).sort((a, b) => a - b);
    assert.deepEqual(holders, s.players.map((p) => p.id), 'cada jugador termina con exactamente un regalo');
  }
});

test('sorteo rápido: nadie se toca a sí mismo y no se repite nada', () => {
  const rows = ['Ana', 'Beto', 'Caro', 'Dani', 'Eli'].map((x) => ({ left: x, right: x }));
  for (let i = 0; i < 2000; i++) {
    const { results, clashes } = quickRaffle(rows);
    assert.equal(clashes, 0);
    assert.ok(results.every((r) => r.left !== r.right));
    assert.deepEqual(results.map((r) => r.right).sort(), rows.map((r) => r.right).sort());
  }
});

test('sorteo rápido: si es imposible evitar coincidencias, lo marca', () => {
  const { clashes, results } = quickRaffle([{ left: 'A', right: 'A' }]);
  assert.equal(clashes, 1);
  assert.ok(results[0].clash);
});

test('sorteo rápido: ignora mayúsculas y espacios al comparar', () => {
  for (let i = 0; i < 500; i++) {
    const { clashes } = quickRaffle([{ left: 'ana', right: ' Ana ' }, { left: 'beto', right: 'BETO' }]);
    assert.equal(clashes, 0);
  }
});

/*-------- Juegos de fiesta --------*/
import * as P from '../src/games/party.js';
import { PENALTIES, CATEGORIES, NEVER_DECKS } from '../src/games/partyContent.js';

test('las frases de Yo nunca nunca son gramaticales ("Yo nunca nunca he…/me he…")', () => {
  for (const d of NEVER_DECKS) {
    for (const c of d.cards) assert.match(c, /^(he|me he|me|he,) /i, `frase rara en ${d.id}: ${c}`);
    assert.equal(new Set(d.cards).size, d.cards.length, `frases repetidas en ${d.id}`);
  }
});

test('papa caliente: la duración cae dentro del rango y el tic se acelera', () => {
  for (const [key, d] of Object.entries(P.POTATO_DURATIONS)) {
    for (let i = 0; i < 500; i++) {
      const ms = P.potatoDuration(key);
      assert.ok(ms >= d.min * 1000 && ms <= d.max * 1000, `${key}: ${ms}`);
    }
  }
  assert.ok(P.tickInterval(0) > P.tickInterval(20000));
  assert.ok(P.tickInterval(10 ** 7) >= 140);
});

test('no se repiten castigos seguidos', () => {
  let recent = [];
  const seen = [];
  for (let i = 0; i < 200; i++) {
    const r = P.randomPenalty(recent);
    assert.ok(!recent.includes(r.choice));
    recent = r.recent;
    seen.push(r.choice);
  }
  assert.ok(new Set(seen).size > 15);
});

test('la baraja combina mazos y frases propias sin repetir', () => {
  const deck = P.buildNeverDeck(['navidad', 'oficina'], ['he bailado en la mesa', ' he bailado en la mesa ', '']);
  const expected = NEVER_DECKS.find((d) => d.id === 'navidad').cards.length + NEVER_DECKS.find((d) => d.id === 'oficina').cards.length + 1;
  assert.equal(deck.length, expected);
  assert.equal(new Set(deck).size, deck.length);
});
