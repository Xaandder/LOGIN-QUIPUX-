import type { HakiType } from '../types.js';

export interface HakiDefinition {
  id: HakiType;
  name: string;
  japaneseName: string;
  description: string;
  mechanic: string;
}

export const HAKI: Readonly<Record<HakiType, HakiDefinition>> = {
  observacion: {
    id: 'observacion',
    name: 'Observación',
    japaneseName: 'Kenbunshoku',
    description: 'Percibe presencias y anticipa movimientos.',
    mechanic: 'Probabilidad adicional de esquivar ataques.',
  },
  armamento: {
    id: 'armamento',
    name: 'Armamento',
    japaneseName: 'Busoshoku',
    description: 'Endurece el cuerpo y las armas.',
    mechanic: 'Aumenta el ataque y permite dañar a usuarios de Logia sin reducción.',
  },
  conquistador: {
    id: 'conquistador',
    name: 'Conquistador',
    japaneseName: 'Haoshoku',
    description: 'Presión de voluntad que doblega a los débiles.',
    mechanic: 'Las habilidades especiales y definitivas pueden aturdir a rivales sin Conquistador.',
  },
};
