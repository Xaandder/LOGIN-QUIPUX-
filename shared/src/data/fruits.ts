import type { FruitDefinition } from '../types.js';

export const FRUITS: readonly FruitDefinition[] = [
  {
    id: 'gomu-gomu',
    name: 'Gomu Gomu no Mi',
    category: 'paramecia',
    description: 'Cuerpo de goma. Quien la come no puede nadar.',
  },
  {
    id: 'ope-ope',
    name: 'Ope Ope no Mi',
    category: 'paramecia',
    description: 'Permite crear un espacio en el que el usuario controla los objetos.',
  },
  {
    id: 'ito-ito',
    name: 'Ito Ito no Mi',
    category: 'paramecia',
    description: 'Permite manipular hilos que se unen a personas y objetos.',
  },
  {
    id: 'mochi-mochi',
    name: 'Mochi Mochi no Mi',
    category: 'paramecia',
    description: 'Permite crear y controlar mochi a partir del cuerpo del usuario.',
  },
  {
    id: 'mera-mera',
    name: 'Mera Mera no Mi',
    category: 'logia',
    description: 'Logia del fuego. El cuerpo se convierte en fuego.',
  },
  {
    id: 'suna-suna',
    name: 'Suna Suna no Mi',
    category: 'logia',
    description: 'Logia de la arena. El cuerpo se convierte en arena.',
  },
  {
    id: 'goro-goro',
    name: 'Goro Goro no Mi',
    category: 'logia',
    description: 'Logia del rayo. El cuerpo se convierte en electricidad.',
  },
  {
    id: 'uo-uo-seiryu',
    name: 'Uo Uo no Mi, Modelo: Seiryu',
    category: 'zoan',
    zoanKind: 'mitico',
    description: 'Zoan mítico con forma de dragón oriental.',
  },
];

export function getFruit(id: string): FruitDefinition | undefined {
  return FRUITS.find((fruit) => fruit.id === id);
}
