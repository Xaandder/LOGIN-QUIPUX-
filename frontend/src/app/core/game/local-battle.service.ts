import { Injectable, computed, signal } from '@angular/core';
import {
  BattleError,
  applyAction,
  chooseCpuAction,
  createBattle,
  forfeit as forfeitBattle,
  getLegalActions,
  toPublicState,
  type BattleAction,
  type BattleErrorCode,
  type BattleState,
  type CpuDifficulty,
  type LegalAction,
  type PlayerSetup,
  type PublicBattleState,
  type Seat,
} from '@obp/shared';
import type { StageId } from './battle-stage';

export interface LocalBattleOptions {
  /** Semilla del generador. Si no se indica, se elige al azar. Las pruebas deben fijarla. */
  seed?: number;
  /** Identificador de la batalla, usado para no contar dos veces la misma victoria. */
  battleId?: string;
  /** Nombres del jugador y de la CPU para la interfaz. */
  names?: readonly [string, string];
  /** Dificultad de la IA. No modifica estadísticas ni daño, solo sus decisiones. */
  difficulty?: CpuDifficulty;
  /** Escenario elegido. Cada StageId tiene su propio fondo local. */
  stage?: StageId;
}

export type LocalBattleResult =
  | { ok: true }
  | { ok: false; code: BattleErrorCode | 'BATTLE_NOT_STARTED'; message: string };

const NOT_STARTED: LocalBattleResult = {
  ok: false,
  code: 'BATTLE_NOT_STARTED',
  message: 'No hay ningún combate en curso.',
};

/** Envuelve el motor de @obp/shared para el modo de dos jugadores en el mismo dispositivo. */
@Injectable({ providedIn: 'root' })
export class LocalBattleService {
  private readonly battleState = signal<BattleState | null>(null);
  private readonly idState = signal<string | null>(null);
  private readonly namesState = signal<readonly [string, string]>(['Jugador', 'CPU']);
  private readonly difficultyState = signal<CpuDifficulty>('normal');
  private readonly stageState = signal<StageId | null>(null);

  readonly battleId = this.idState.asReadonly();
  readonly names = this.namesState.asReadonly();
  readonly difficulty = this.difficultyState.asReadonly();
  readonly stage = this.stageState.asReadonly();
  /** Vista pública del combate (sin semilla). */
  readonly state = computed<PublicBattleState | null>(() => {
    const current = this.battleState();
    return current ? toPublicState(current) : null;
  });
  readonly activeSeat = computed<Seat | null>(() => this.battleState()?.activeSeat ?? null);
  readonly finished = computed(() => this.battleState()?.status === 'finished');
  readonly winnerSeat = computed<Seat | null>(() => this.battleState()?.winnerSeat ?? null);

  start(players: readonly [PlayerSetup, PlayerSetup], options: LocalBattleOptions = {}): LocalBattleResult {
    try {
      const seed = options.seed ?? randomSeed();
      this.battleState.set(createBattle(players, seed));
      this.idState.set(options.battleId ?? createBattleId());
      this.namesState.set(options.names ?? ['Jugador', 'CPU']);
      this.difficultyState.set(options.difficulty ?? 'normal');
      this.stageState.set(options.stage ?? null);
      return { ok: true };
    } catch (error) {
      this.battleState.set(null);
      this.idState.set(null);
      return toResult(error);
    }
  }

  legalActions(seat: Seat): LegalAction[] {
    const current = this.battleState();
    return current ? getLegalActions(current, seat) : [];
  }

  /** Aplica una acción del jugador indicado. Rechaza cualquier acción fuera de su turno. */
  act(seat: Seat, action: BattleAction): LocalBattleResult {
    const current = this.battleState();
    if (!current) {
      return NOT_STARTED;
    }
    if (seat !== current.activeSeat) {
      return { ok: false, code: 'NOT_YOUR_TURN', message: 'No es tu turno.' };
    }
    try {
      this.battleState.set(applyAction(current, seat, action));
      return { ok: true };
    } catch (error) {
      return toResult(error);
    }
  }

  /** El jugador indicado abandona: gana el rival. */
  forfeit(seat: Seat): LocalBattleResult {
    const current = this.battleState();
    if (!current) {
      return NOT_STARTED;
    }
    try {
      this.battleState.set(forfeitBattle(current, seat, 'surrender'));
      return { ok: true };
    } catch (error) {
      return toResult(error);
    }
  }

  /** Decisión de la CPU con el mismo motor y las mismas acciones legales que el jugador. */
  cpuAction(seat: Seat, random?: () => number): BattleAction | null {
    const current = this.battleState();
    if (!current) {
      return null;
    }
    return chooseCpuAction(current, seat, {
      difficulty: this.difficultyState(),
      ...(random ? { random } : {}),
    });
  }

  reset(): void {
    this.battleState.set(null);
    this.idState.set(null);
    this.namesState.set(['Jugador', 'CPU']);
    this.difficultyState.set('normal');
    this.stageState.set(null);
  }
}

function toResult(error: unknown): LocalBattleResult {
  if (error instanceof BattleError) {
    return { ok: false, code: error.code, message: error.message };
  }
  throw error;
}

function randomSeed(): number {
  return Math.floor(Math.random() * 2147483647);
}

function createBattleId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `local-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e9).toString(36)}`;
}
