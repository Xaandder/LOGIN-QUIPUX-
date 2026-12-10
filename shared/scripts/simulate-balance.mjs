#!/usr/bin/env node
/**
 * Simulador de balance con el MOTOR REAL de `shared/`.
 *
 * Usa `shared/dist/index.js` (compilar antes con `npm run build` en `shared/`).
 * No modifica datos ni motor: solo muta `BALANCE.conquerorStunChance` en memoria
 * para comparar configuraciones con las mismas semillas.
 *
 * Uso:
 *   node scripts/simulate-balance.mjs [--n=1000] [--stun=both|0.25|0.15|current] [--check]
 *
 *   --n       batallas por pareja (66 parejas no ordenadas de 12 personajes)
 *   --stun    both (por defecto): 0,25 y 0,15; o un valor concreto; current: el del archivo
 *   --check   ejecuta la misma configuracion dos veces y comprueba que las cifras coinciden
 */
import {
  BALANCE,
  applyAction,
  createBattle,
  getCharacter,
  getLegalActions,
  listCharacters,
} from '../dist/index.js';

const args = Object.fromEntries(
  process.argv.slice(2).map((arg) => {
    const [key, value = 'true'] = arg.replace(/^--/, '').split('=');
    return [key, value];
  }),
);

const N = Number(args.n ?? 1000);
if (!Number.isInteger(N) || N <= 0) {
  throw new Error(`--n debe ser un entero positivo (recibido: ${args.n})`);
}
const stunArg = args.stun ?? 'both';
const check = args.check === 'true' || args.check === '1';

const CHARACTER_IDS = listCharacters().map((character) => character.id);
const CHARACTERS = new Map(CHARACTER_IDS.map((id) => [id, getCharacter(id)]));

const PAIRS = [];
for (let i = 0; i < CHARACTER_IDS.length; i += 1) {
  for (let j = i + 1; j < CHARACTER_IDS.length; j += 1) {
    PAIRS.push([CHARACTER_IDS[i], CHARACTER_IDS[j]]);
  }
}

/** PRNG determinista (mulberry32). No se usa Math.random en ningun punto. */
function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function chooseAction(enabled, rng) {
  const ultimate = enabled.find((option) => option.action.type === 'ultimate');
  if (ultimate && rng() < 0.5) {
    return ultimate.action;
  }
  const nonUltimate = enabled.filter((option) => option.action.type !== 'ultimate');
  const pool = nonUltimate.length > 0 ? nonUltimate : enabled;
  return pool[Math.floor(rng() * pool.length)].action;
}

function skillOf(character, action) {
  if (action.type === 'basic') return character.basicAttack;
  if (action.type === 'ultimate') return character.ultimate;
  return character.skills.find((skill) => skill.id === action.skillId);
}

function simulate(stunChance) {
  BALANCE.conquerorStunChance = stunChance;

  const stats = {
    stunChance,
    readBack: BALANCE.conquerorStunChance,
    battles: 0,
    finished: 0,
    draws: 0,
    actions: 0,
    stuns: 0,
    stunsBlocked: 0,
    conquerorNonBasic: 0,
    conquerorOpportunities: 0,
    conquerorStunsLowerBound: 0,
    conquerorStunsAmbiguous: 0,
    wins: Object.fromEntries(CHARACTER_IDS.map((id) => [id, 0])),
    pairWins: {},
    battlesPerCharacter: Object.fromEntries(CHARACTER_IDS.map((id) => [id, 0])),
  };

  PAIRS.forEach((pair, pairIndex) => {
    for (let i = 0; i < N; i += 1) {
      const seed = pairIndex * 100000 + i;
      // Alterna asientos: una batalla el primer personaje en el asiento 0 y la siguiente en el 1.
      const swapped = i % 2 === 1;
      const first = swapped ? pair[1] : pair[0];
      const second = swapped ? pair[0] : pair[1];

      let state = createBattle(
        [
          { playerId: 'p0', characterId: first },
          { playerId: 'p1', characterId: second },
        ],
        seed,
      );
      const aiRng = mulberry32((seed ^ 0x9e3779b9) >>> 0);

      stats.battles += 1;
      stats.battlesPerCharacter[first] += 1;
      stats.battlesPerCharacter[second] += 1;

      let actions = 0;
      while (state.status === 'active' && actions < 200) {
        const seat = state.activeSeat;
        const enabled = getLegalActions(state, seat).filter((option) => option.enabled);
        if (enabled.length === 0) break;

        const action = chooseAction(enabled, aiRng);
        const attackerId = state.fighters[seat].characterId;
        const defenderId = state.fighters[seat === 0 ? 1 : 0].characterId;
        const attacker = CHARACTERS.get(attackerId);
        const defender = CHARACTERS.get(defenderId);
        const skill = skillOf(attacker, action);
        const logStart = state.log.length;

        state = applyAction(state, seat, action);
        actions += 1;

        const nonBasic = action.type !== 'basic';
        const attackerConqueror = attacker.haki.includes('conquistador');
        const defenderConqueror = defender.haki.includes('conquistador');
        if (nonBasic && attackerConqueror) stats.conquerorNonBasic += 1;
        const conquerorRoll = nonBasic && attackerConqueror && !defenderConqueror;
        if (conquerorRoll) stats.conquerorOpportunities += 1;

        const skillHasStun = skill.effects.some(
          (effect) => effect.status === 'stun' && effect.chance > 0,
        );
        for (const event of state.log.slice(logStart)) {
          if (event.type === 'status_applied' && event.status === 'stun') {
            stats.stuns += 1;
            if (conquerorRoll) {
              if (skillHasStun) stats.conquerorStunsAmbiguous += 1;
              else stats.conquerorStunsLowerBound += 1;
            }
          }
          if (event.type === 'status_blocked' && event.status === 'stun') {
            stats.stunsBlocked += 1;
          }
        }
      }

      stats.actions += actions;
      if (state.status === 'finished') stats.finished += 1;
      if (state.winnerSeat === null) {
        stats.draws += 1;
      } else {
        const winnerId = state.fighters[state.winnerSeat].characterId;
        const loserId = state.fighters[state.winnerSeat === 0 ? 1 : 0].characterId;
        stats.wins[winnerId] += 1;
        const key = winnerId + '|' + loserId;
        stats.pairWins[key] = (stats.pairWins[key] ?? 0) + 1;
      }
    }
  });

  const winRates = CHARACTER_IDS.map((id) => ({
    id,
    battles: stats.battlesPerCharacter[id],
    wins: stats.wins[id],
    rate: stats.battlesPerCharacter[id] === 0 ? 0 : stats.wins[id] / stats.battlesPerCharacter[id],
  }));
  const ordered = [...winRates].sort((a, b) => a.rate - b.rate);

  return {
    ...stats,
    stunsPerBattle: stats.battles === 0 ? 0 : stats.stuns / stats.battles,
    averageActions: stats.battles === 0 ? 0 : stats.actions / stats.battles,
    stunsPerOpportunity:
      stats.conquerorOpportunities === 0
        ? 0
        : (stats.conquerorStunsLowerBound + stats.conquerorStunsAmbiguous) /
          stats.conquerorOpportunities,
    winRates: winRates.map((entry) => ({ ...entry, rate: Number(entry.rate.toFixed(4)) })),
    minWinRate: ordered[0],
    maxWinRate: ordered[ordered.length - 1],
    spread: ordered[ordered.length - 1].rate - ordered[0].rate,
  };
}

function formatPercent(value) {
  return `${(value * 100).toFixed(1)} %`;
}

function printSummary(config) {
  console.log('');
  console.log(`=== conquerorStunChance = ${config.stunChance} (leido en BALANCE: ${config.readBack}) ===`);
  console.log(
    `Batallas: ${config.battles} (terminadas: ${config.finished}, empates: ${config.draws}, acciones medias: ${config.averageActions.toFixed(2)})`,
  );
  console.log(
    `Aturdimientos aplicados: ${config.stuns} (${config.stunsPerBattle.toFixed(4)} por batalla; ${config.stunsBlocked} bloqueados)`,
  );
  console.log(
    `Acciones no basicas de usuarios con Conquistador: ${config.conquerorNonBasic} (${config.conquerorOpportunities} contra rivales sin Conquistador)`,
  );
  console.log(
    `Aturdimientos de Conquistador: cota inferior ${config.conquerorStunsLowerBound} + ambiguos ${config.conquerorStunsAmbiguous} (${config.stunsPerOpportunity.toFixed(4)} por oportunidad)`,
  );
  console.log(
    `Rango de victorias: ${formatPercent(config.minWinRate.rate)} (${config.minWinRate.id}) - ${formatPercent(config.maxWinRate.rate)} (${config.maxWinRate.id}); dispersion ${(config.spread * 100).toFixed(1)} pp`,
  );
  const rates = [...config.winRates].sort((a, b) => b.rate - a.rate);
  console.log(
    `Victorias por personaje: ${rates.map((entry) => `${entry.id} ${formatPercent(entry.rate)}`).join(' - ')}`,
  );
}

function summarizeForComparison(config) {
  const { winRates, minWinRate, maxWinRate, ...rest } = config;
  void winRates;
  void minWinRate;
  void maxWinRate;
  return rest;
}

function runWithCheck(stunChance) {
  const first = simulate(stunChance);
  if (!check) return first;
  const second = simulate(stunChance);
  const same =
    JSON.stringify(summarizeForComparison(first)) ===
    JSON.stringify(summarizeForComparison(second));
  if (!same) {
    throw new Error(`El simulador NO es determinista con conquerorStunChance=${stunChance}`);
  }
  console.log(
    `DETERMINISTA: OK (conquerorStunChance=${stunChance}, N=${N}; dos ejecuciones con las mismas semillas dan las mismas cifras)`,
  );
  return first;
}

let configs;
if (stunArg === 'current') {
  configs = [runWithCheck(BALANCE.conquerorStunChance)];
} else if (stunArg === 'both') {
  configs = [runWithCheck(0.25), runWithCheck(0.15)];
} else {
  configs = [runWithCheck(Number(stunArg))];
}

if (stunArg === 'both' && N >= 100) {
  const [high, low] = configs;
  if (high.stuns === low.stuns && high.conquerorStunsLowerBound === low.conquerorStunsLowerBound) {
    throw new Error(
      'La mutacion de BALANCE.conquerorStunChance no ha tenido efecto. Ejecuta cada configuracion en un proceso separado con --stun=0.25 y --stun=0.15.',
    );
  }
}

for (const config of configs) {
  printSummary(config);
}

console.log('');
console.log(
  `RESULT_JSON ${JSON.stringify({
    n: N,
    pairs: PAIRS.length,
    configs: configs.map((config) => ({
      stunChance: config.stunChance,
      battles: config.battles,
      finished: config.finished,
      draws: config.draws,
      averageActions: Number(config.averageActions.toFixed(4)),
      stuns: config.stuns,
      stunsPerBattle: Number(config.stunsPerBattle.toFixed(4)),
      stunsBlocked: config.stunsBlocked,
      conquerorNonBasic: config.conquerorNonBasic,
      conquerorOpportunities: config.conquerorOpportunities,
      conquerorStunsLowerBound: config.conquerorStunsLowerBound,
      conquerorStunsAmbiguous: config.conquerorStunsAmbiguous,
      minWinRate: { id: config.minWinRate.id, rate: config.minWinRate.rate },
      maxWinRate: { id: config.maxWinRate.id, rate: config.maxWinRate.rate },
      spread: Number(config.spread.toFixed(4)),
      pairWins: config.pairWins,
      winRates: config.winRates,
    })),
  })}`,
);
