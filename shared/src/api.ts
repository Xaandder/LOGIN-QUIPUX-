/** Contratos de la API REST compartidos entre backend y frontend. */
import type { CharacterDefinition } from './types.js';

export interface CharacterCatalogEntry {
  character: CharacterDefinition;
  requiredWins: number;
}

export interface CharactersResponse {
  characters: CharacterCatalogEntry[];
}

export interface UserDto {
  id: string;
  displayName: string;
  email: string;
  avatarUrl: string | null;
}

export interface PlayerStatsDto {
  wins: number;
  losses: number;
  draws: number;
  matchesPlayed: number;
}

export interface MeResponse {
  user: UserDto;
  stats: PlayerStatsDto;
  unlockedCharacterIds: string[];
}

export type MatchResultDto = 'win' | 'loss' | 'draw' | 'abandoned';

export interface MatchHistoryItem {
  id: string;
  finishedAt: string;
  result: MatchResultDto;
  characterId: string;
  opponentCharacterId: string | null;
}

export interface MatchHistoryResponse {
  matches: MatchHistoryItem[];
}

export interface HealthResponse {
  status: 'ok';
  service: string;
  timestamp: string;
}

export interface ApiError {
  error: string;
  message: string;
}
