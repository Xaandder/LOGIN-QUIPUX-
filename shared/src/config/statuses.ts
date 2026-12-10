export const STATUS_IDS = [
  'burn',
  'poison',
  'stun',
  'paralysis',
  'attack_down',
  'defense_down',
] as const;

export type StatusId = (typeof STATUS_IDS)[number];

export interface StatusDefinition {
  id: StatusId;
  name: string;
  durationTurns: number;
  description: string;
}

export const STATUSES: Readonly<Record<StatusId, StatusDefinition>> = {
  burn: {
    id: 'burn',
    name: 'Quemadura',
    durationTurns: 3,
    description: 'Pierde el 6% de su vida máxima al inicio de cada uno de sus turnos.',
  },
  poison: {
    id: 'poison',
    name: 'Envenenamiento',
    durationTurns: 4,
    description: 'Pierde el 5% de su vida máxima al inicio de cada uno de sus turnos.',
  },
  stun: {
    id: 'stun',
    name: 'Aturdimiento',
    durationTurns: 1,
    description: 'Pierde su próximo turno. Después no puede volver a ser aturdido durante un tiempo.',
  },
  paralysis: {
    id: 'paralysis',
    name: 'Parálisis',
    durationTurns: 3,
    description: 'Velocidad reducida a la mitad y 25% de probabilidad de no poder actuar.',
  },
  attack_down: {
    id: 'attack_down',
    name: 'Reducción de ataque',
    durationTurns: 2,
    description: 'Ataque reducido un 30%.',
  },
  defense_down: {
    id: 'defense_down',
    name: 'Reducción de defensa',
    durationTurns: 2,
    description: 'Defensa reducida un 30%.',
  },
};

/** Fracción de la vida máxima que se pierde al inicio del turno. */
export const DAMAGE_OVER_TIME: Partial<Record<StatusId, number>> = {
  burn: 0.06,
  poison: 0.05,
};
