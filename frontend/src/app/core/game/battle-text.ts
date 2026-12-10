import { getCharacter, type BattleEvent, type PublicBattleState, type Seat } from '@obp/shared';
import { endReasonLabel, statusName } from './game-labels';

/** Nombre del personaje que controla un asiento. */
export function characterNameOf(state: PublicBattleState, seat: Seat): string {
  const characterId = state.fighters[seat].characterId;
  return getCharacter(characterId)?.name ?? characterId;
}

const BLOCKED_REASON: Readonly<Record<'max_statuses' | 'immunity' | 'already_stunned', string>> = {
  max_statuses: 'ya tiene demasiados estados',
  immunity: 'es inmune por ahora',
  already_stunned: 'ya está aturdido',
};

function effectivenessText(multiplier: number): string {
  if (multiplier > 1) {
    return ' ¡Muy eficaz!';
  }
  if (multiplier < 1) {
    return ' Poco eficaz.';
  }
  return '';
}

/**
 * Texto en español de un evento del motor. Devuelve null para eventos que no se muestran
 * en el registro (por ejemplo, cambios de energía, que ya se ven en la barra).
 */
export function describeEvent(event: BattleEvent, nameOf: (seat: Seat) => string): string | null {
  switch (event.type) {
    case 'battle_started':
      return `Comienza el combate. Empieza ${nameOf(event.firstSeat)}.`;
    case 'turn_started':
      return `Turno ${event.turn}: juega ${nameOf(event.seat)}.`;
    case 'action_used':
      return `${nameOf(event.seat)} usa ${event.actionName}.`;
    case 'skipped':
      return event.reason === 'stunned'
        ? `${nameOf(event.seat)} está aturdido y pierde el turno.`
        : `${nameOf(event.seat)} está paralizado y no puede actuar.`;
    case 'missed':
      return `El ataque de ${nameOf(event.seat)} falla.`;
    case 'dodged':
      return `${nameOf(event.seat)} esquiva el ataque de ${nameOf(event.targetSeat)}.`;
    case 'hit':
      return `${nameOf(event.seat)} inflige ${event.damage} de daño a ${nameOf(event.targetSeat)}.${effectivenessText(event.multiplier)}`;
    case 'status_applied':
      return `${nameOf(event.targetSeat)} sufre ${statusName(event.status)}.`;
    case 'status_blocked':
      return `${statusName(event.status)} no afecta a ${nameOf(event.targetSeat)}: ${BLOCKED_REASON[event.reason]}.`;
    case 'status_expired':
      return `${statusName(event.status)} termina para ${nameOf(event.targetSeat)}.`;
    case 'status_tick':
      return `${nameOf(event.seat)} pierde ${event.damage} de vida por ${statusName(event.status)}.`;
    case 'energy_changed':
      return null;
    case 'ko':
      return `${nameOf(event.seat)} queda fuera de combate.`;
    case 'battle_ended':
      return event.winnerSeat === null
        ? `Empate. ${endReasonLabel(event.reason)}`
        : `Fin del combate: gana ${nameOf(event.winnerSeat)}. ${endReasonLabel(event.reason)}`;
    default:
      return null;
  }
}
