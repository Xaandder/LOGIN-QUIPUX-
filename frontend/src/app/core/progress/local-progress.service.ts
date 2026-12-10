import { Injectable, computed, signal } from '@angular/core';
import { getUnlockedCharacterIds } from '@obp/shared';

/**
 * Clave de localStorage del progreso local. Conserva el sufijo histórico `v1` para no perder
 * datos existentes; la versión real del formato vive en el campo `version` del JSON.
 */
export const LOCAL_PROGRESS_KEY = 'obp.localProgress.v1';

/** Versión actual del formato guardado en localStorage. */
export const LOCAL_PROGRESS_VERSION = 2;

const MAX_RECORDED_BATTLES = 500;
const MAX_HISTORY = 100;
const MAX_BATTLE_ID_LENGTH = 64;

/** Resultado de una partida desde la perspectiva del Jugador 1 (asiento 0). */
export type LocalMatchOutcome = 'win' | 'loss' | 'draw';

export interface LocalMatchRecord {
  battleId: string;
  /** Resultado para el Jugador 1. */
  outcome: LocalMatchOutcome;
  /** Personaje del Jugador 1. */
  characterId: string | null;
  /** Personaje del Jugador 2. */
  opponentCharacterId: string | null;
  recordedAt: string;
}

/** Progreso del navegador interpretado desde la perspectiva del Jugador 1. */
export interface LocalProgress {
  version: 2;
  wins: number;
  losses: number;
  draws: number;
  /** Ids de batalla ya contados. Evita contar dos veces la misma batalla. */
  recordedBattleIds: string[];
  matches: LocalMatchRecord[];
}

/** Formato anterior: solo victorias. Se acepta al leer y se migra a la versión 2. */
interface LocalProgressV1 {
  version: 1;
  wins: number;
  recordedBattleIds: string[];
  victories: { battleId: string; characterId: string | null; recordedAt: string }[];
}

const OUTCOMES: readonly LocalMatchOutcome[] = ['win', 'loss', 'draw'];

function emptyProgress(): LocalProgress {
  return { version: LOCAL_PROGRESS_VERSION, wins: 0, losses: 0, draws: 0, recordedBattleIds: [], matches: [] };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isCounter(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

function isValidBattleId(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= MAX_BATTLE_ID_LENGTH;
}

function isMatchOutcome(value: unknown): value is LocalMatchOutcome {
  return OUTCOMES.includes(value as LocalMatchOutcome);
}

function isCharacterId(value: unknown): value is string | null {
  return typeof value === 'string' || value === null;
}

function isLocalMatchRecord(value: unknown): value is LocalMatchRecord {
  if (!isRecord(value)) {
    return false;
  }
  return (
    isValidBattleId(value['battleId']) &&
    isMatchOutcome(value['outcome']) &&
    isCharacterId(value['characterId']) &&
    isCharacterId(value['opponentCharacterId']) &&
    typeof value['recordedAt'] === 'string'
  );
}

function isLocalVictory(value: unknown): value is LocalProgressV1['victories'][number] {
  if (!isRecord(value)) {
    return false;
  }
  return (
    isValidBattleId(value['battleId']) &&
    isCharacterId(value['characterId']) &&
    typeof value['recordedAt'] === 'string'
  );
}

function parseRecordedBattleIds(value: unknown): string[] {
  return Array.isArray(value) ? value.filter(isValidBattleId).slice(-MAX_RECORDED_BATTLES) : [];
}

function migrateFromV1(value: Record<string, unknown>): LocalProgress {
  if (!isCounter(value['wins'])) {
    return emptyProgress();
  }
  const victories = Array.isArray(value['victories']) ? value['victories'].filter(isLocalVictory) : [];
  const matches = victories.slice(-MAX_HISTORY).map<LocalMatchRecord>((victory) => ({
    battleId: victory.battleId,
    outcome: 'win',
    characterId: victory.characterId,
    opponentCharacterId: null,
    recordedAt: victory.recordedAt,
  }));
  return {
    version: LOCAL_PROGRESS_VERSION,
    wins: value['wins'],
    losses: 0,
    draws: 0,
    recordedBattleIds: parseRecordedBattleIds(value['recordedBattleIds']),
    matches,
  };
}

function parseV2(value: Record<string, unknown>): LocalProgress {
  if (!isCounter(value['wins']) || !isCounter(value['losses']) || !isCounter(value['draws'])) {
    return emptyProgress();
  }
  const matchesRaw = value['matches'];
  const matches = Array.isArray(matchesRaw) ? matchesRaw.filter(isLocalMatchRecord).slice(-MAX_HISTORY) : [];
  return {
    version: LOCAL_PROGRESS_VERSION,
    wins: value['wins'],
    losses: value['losses'],
    draws: value['draws'],
    recordedBattleIds: parseRecordedBattleIds(value['recordedBattleIds']),
    matches,
  };
}

/** Valida el contenido de localStorage. Cualquier dato no válido devuelve un progreso vacío. */
export function parseLocalProgress(raw: string | null): LocalProgress {
  if (!raw) {
    return emptyProgress();
  }
  try {
    const value: unknown = JSON.parse(raw);
    if (!isRecord(value)) {
      return emptyProgress();
    }
    if (value['version'] === 1) {
      return migrateFromV1(value);
    }
    if (value['version'] === LOCAL_PROGRESS_VERSION) {
      return parseV2(value);
    }
    return emptyProgress();
  } catch {
    return emptyProgress();
  }
}

function readStorage(): LocalProgress {
  try {
    return parseLocalProgress(globalThis.localStorage.getItem(LOCAL_PROGRESS_KEY));
  } catch {
    return emptyProgress();
  }
}

function writeStorage(progress: LocalProgress): void {
  try {
    globalThis.localStorage.setItem(LOCAL_PROGRESS_KEY, JSON.stringify(progress));
  } catch {
    // Sin almacenamiento disponible el progreso dura solo mientras la página esté abierta.
  }
}

/**
 * Progreso del navegador (sin cuenta). Registra victorias, derrotas y empates del combate local
 * desde la perspectiva del Jugador 1. Los desbloqueos dependen solo de sus victorias.
 */
@Injectable({ providedIn: 'root' })
export class LocalProgressService {
  private readonly progressState = signal<LocalProgress>(readStorage());

  readonly progress = this.progressState.asReadonly();
  readonly wins = computed(() => this.progressState().wins);
  readonly losses = computed(() => this.progressState().losses);
  readonly draws = computed(() => this.progressState().draws);
  readonly matchesPlayed = computed(() => this.wins() + this.losses() + this.draws());
  readonly matches = computed(() => this.progressState().matches);
  readonly unlockedCharacterIds = computed(() => getUnlockedCharacterIds(this.wins()));

  isUnlocked(characterId: string): boolean {
    return this.unlockedCharacterIds().includes(characterId);
  }

  /**
   * Registra el resultado de una batalla desde la perspectiva del Jugador 1.
   * `winnerSeat` 0 = victoria, 1 = derrota, null = empate. Cada battleId cuenta una sola vez.
   * Devuelve el resultado guardado o null si la batalla no se registró.
   */
  recordBattle(
    battleId: string,
    winnerSeat: 0 | 1 | null,
    characters: readonly [string | null, string | null],
  ): LocalMatchOutcome | null {
    if (!isValidBattleId(battleId)) {
      return null;
    }
    const ownCharacter = characters[0];
    if (typeof ownCharacter !== 'string' || ownCharacter.length === 0) {
      return null;
    }
    const current = this.progressState();
    if (current.recordedBattleIds.includes(battleId)) {
      return null;
    }
    const outcome: LocalMatchOutcome = winnerSeat === 0 ? 'win' : winnerSeat === 1 ? 'loss' : 'draw';
    const record: LocalMatchRecord = {
      battleId,
      outcome,
      characterId: ownCharacter,
      opponentCharacterId: characters[1],
      recordedAt: new Date().toISOString(),
    };
    const next: LocalProgress = {
      version: LOCAL_PROGRESS_VERSION,
      wins: current.wins + (outcome === 'win' ? 1 : 0),
      losses: current.losses + (outcome === 'loss' ? 1 : 0),
      draws: current.draws + (outcome === 'draw' ? 1 : 0),
      recordedBattleIds: [...current.recordedBattleIds, battleId].slice(-MAX_RECORDED_BATTLES),
      matches: [...current.matches, record].slice(-MAX_HISTORY),
    };
    this.progressState.set(next);
    writeStorage(next);
    return outcome;
  }
}
