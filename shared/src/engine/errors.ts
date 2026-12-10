export type BattleErrorCode =
  | 'BATTLE_FINISHED'
  | 'NOT_YOUR_TURN'
  | 'UNKNOWN_SKILL'
  | 'INVALID_ACTION'
  | 'NOT_ENOUGH_ENERGY'
  | 'INVALID_SEAT'
  | 'UNKNOWN_CHARACTER'
  | 'INVALID_PLAYERS';

export class BattleError extends Error {
  constructor(
    readonly code: BattleErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'BattleError';
  }
}
