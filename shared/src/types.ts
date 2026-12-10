import type { Element } from './config/elements.js';
import type { StatusId } from './config/statuses.js';

export const HAKI_TYPES = ['observacion', 'armamento', 'conquistador'] as const;
export type HakiType = (typeof HAKI_TYPES)[number];

export type FruitCategory = 'paramecia' | 'zoan' | 'logia';

export interface FruitDefinition {
  id: string;
  name: string;
  category: FruitCategory;
  zoanKind?: 'antiguo' | 'mitico';
  description: string;
}

export type SkillKind = 'basico' | 'especial' | 'definitiva';

export interface SkillEffect {
  status: StatusId;
  /** Probabilidad en porcentaje (0-100) de aplicar el estado al rival. */
  chance: number;
}

export interface SkillDefinition {
  id: string;
  name: string;
  kind: SkillKind;
  element: Element;
  power: number;
  energyCost: number;
  /** Precisión en porcentaje (0-100). */
  accuracy: number;
  description: string;
  effects: SkillEffect[];
}

export type Archetype = 'espadachin' | 'luchador' | 'estratega' | 'tirador';

export interface CharacterStats {
  maxHp: number;
  attack: number;
  defense: number;
  speed: number;
}

export interface CharacterDefinition {
  id: string;
  name: string;
  description: string;
  archetype: Archetype;
  /** Ruta relativa a la carpeta pública del frontend. */
  image: string;
  affinity: Element;
  weaknesses: Element[];
  resistances: Element[];
  stats: CharacterStats;
  maxEnergy: number;
  fruitId: string | null;
  haki: HakiType[];
  basicAttack: SkillDefinition;
  skills: [SkillDefinition, SkillDefinition];
  ultimate: SkillDefinition;
  theme: { primary: string; secondary: string };
  canon: { verified: boolean; sources: string[]; notes: string };
}

export type Seat = 0 | 1;

export type BattleAction =
  | { type: 'basic' }
  | { type: 'skill'; skillId: string }
  | { type: 'ultimate' };

export interface ActiveStatus {
  id: StatusId;
  remainingTurns: number;
}

export interface FighterState {
  seat: Seat;
  playerId: string;
  characterId: string;
  hp: number;
  maxHp: number;
  energy: number;
  maxEnergy: number;
  statuses: ActiveStatus[];
  stunImmuneTurns: number;
}

export type BattleEvent =
  | { type: 'battle_started'; firstSeat: Seat }
  | { type: 'turn_started'; seat: Seat; turn: number }
  | { type: 'action_used'; seat: Seat; actionId: string; actionName: string }
  | { type: 'skipped'; seat: Seat; reason: 'stunned' | 'paralyzed' }
  | { type: 'missed'; seat: Seat; targetSeat: Seat }
  | { type: 'dodged'; seat: Seat; targetSeat: Seat }
  | { type: 'hit'; seat: Seat; targetSeat: Seat; damage: number; element: Element; multiplier: number }
  | { type: 'status_applied'; targetSeat: Seat; status: StatusId }
  | { type: 'status_blocked'; targetSeat: Seat; status: StatusId; reason: 'max_statuses' | 'immunity' | 'already_stunned' }
  | { type: 'status_expired'; targetSeat: Seat; status: StatusId }
  | { type: 'status_tick'; seat: Seat; status: StatusId; damage: number }
  | { type: 'energy_changed'; seat: Seat; delta: number; total: number }
  | { type: 'ko'; seat: Seat }
  | { type: 'battle_ended'; winnerSeat: Seat | null; reason: 'ko' | 'timeout' | 'surrender' | 'disconnect' };

export interface BattleState {
  turn: number;
  activeSeat: Seat;
  fighters: [FighterState, FighterState];
  status: 'active' | 'finished';
  winnerSeat: Seat | null;
  log: BattleEvent[];
  rngState: number;
}

/** Estado que puede enviarse a los clientes: sin la semilla del generador aleatorio. */
export type PublicBattleState = Omit<BattleState, 'rngState'>;
