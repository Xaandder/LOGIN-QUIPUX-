---
description: "Motor de combate por turnos de One Piece: Battle Arena (estadísticas, daño, energía, habilidades, orden de turnos, estados alterados y validación de acciones). Cárgala al diseñar o implementar reglas de batalla."
---

# Turn-based combat

Usa esta skill para diseñar o implementar el motor de combate. Las reglas de diseño las define `game-designer` en `docs/design/`; la implementación la hace `backend-engineer` (y `multiplayer-engineer` cuando afecte a la red). Si estas reglas contradicen `docs/design/`, prevalece `docs/design/` y debes informar al orquestador.

## Principios

1. **El servidor es la autoridad.** Calcula todo: orden, daño, efectos, victoria. El cliente solo envía intenciones (`usar habilidad X contra objetivo Y`).
2. **Funciones puras.** Cada regla (daño, orden de turno, aplicación de estados) es una función sin efectos secundarios que recibe el estado y devuelve el nuevo estado y los eventos. Así se prueba sin red ni base de datos.
3. **Determinismo.** El azar usa un generador con semilla guardada en el combate. Con la misma semilla y las mismas acciones, el resultado es idéntico. Esto permite repetir y depurar combates.
4. **Registro de eventos.** Cada cambio produce un evento tipado (`damage`, `status_applied`, `turn_started`, `ko`). La interfaz y la reconexión se alimentan de este registro.

## Modelo de datos orientativo

Adapta los nombres al diseño vigente. Estas interfaces son referencia, no contrato cerrado:

```ts
export type ElementType = 'physical' | 'fire' | 'ice' | 'lightning' | 'darkness' | 'haki';

export interface Stats {
  maxHp: number;
  attack: number;
  defense: number;
  speed: number;
}

export interface Combatant {
  id: string;
  name: string;
  level: number;
  types: ElementType[];
  stats: Stats;
  hp: number;
  energy: number;
  maxEnergy: number;
  skills: SkillState[];
  statuses: StatusEffect[];
}

export interface SkillState {
  skillId: string;
  cooldownRemaining: number;
}

export interface StatusEffect {
  id: string;
  remainingTurns: number;
  stacks: number;
}
```

## Fases del turno

Ejecuta siempre en este orden:

1. **Inicio de turno.** Aplica efectos de inicio (daño por turno, control de estados). Emite `turn_started`.
2. **Selección.** Cada jugador envía una acción. El servidor espera a ambos o al tiempo límite (ver `socketio-multiplayer`). Las acciones no se revelan hasta resolver el turno.
3. **Resolución.** Ordena las acciones por prioridad de la habilidad y, a igual prioridad, por velocidad efectiva. Empates: desempate con la semilla. Aplica cada acción comprobando que el combatiente y el objetivo sigan vivos.
4. **Fin de turno.** Regenera energía según diseño, reduce duraciones de estados y enfriamientos, y elimina los estados que hayan expirado.
5. **Comprobación de victoria.** Si un bando no tiene combatientes vivos, termina el combate. Emite `battle_ended`.

## Validación de acciones (obligatoria en el servidor)

Rechaza la acción con un error tipado si ocurre cualquiera de estos casos:

- No es el turno de ese jugador o ya envió una acción en este turno.
- La habilidad no pertenece al combatiente o no existe.
- La habilidad está en enfriamiento (`cooldownRemaining > 0`).
- La energía es insuficiente para su coste.
- El objetivo no existe, está fuera de combate o no es válido para el tipo de habilidad.
- El combatiente que actúa está fuera de combate o controlado por un estado que le impide actuar.

Nunca confíes en valores de daño, velocidad o energía enviados por el cliente.

## Cálculo de daño (referencia)

Fórmula base de referencia, inspirada en los RPG por turnos clásicos. `game-designer` puede cambiarla:

```text
base    = ((2 × nivel / 5 + 2) × potencia × ataque / defensa) / 50 + 2
daño    = floor(base × efectividad × aleatorio)
```

- `efectividad`: 0, 0.5, 1 o 2 según la tabla de tipos de `docs/design/`.
- `aleatorio`: número entre 0.85 y 1.00, generado con la semilla del combate.
- Si la efectividad es mayor que 0, el daño mínimo es 1.
- Redondea siempre con `Math.floor` y limita el HP a 0 como mínimo.

```ts
export function calculateDamage(input: DamageInput, roll: number): number {
  const base = Math.floor(((2 * input.level) / 5 + 2) * input.power * (input.attack / input.defense) / 50) + 2;
  const raw = Math.floor(base * input.effectiveness * roll);
  return input.effectiveness > 0 ? Math.max(1, raw) : 0;
}
```

## Energía

- Cada habilidad tiene un coste de energía. El ataque básico puede ser gratis según diseño.
- La energía se regenera al final de cada turno en una cantidad fija definida en diseño.
- No permitas que la energía supere `maxEnergy` ni baje de 0.

## Estados alterados

Define cada estado con: id, duración en turnos, efecto y regla de apilamiento.

| Regla | Comportamiento |
| ----- | -------------- |
| Duplicado | Un estado del mismo tipo no se duplica: se refresca la duración y no se suma otra instancia, salvo que el diseño indique apilamiento. |
| Apilamiento | Si el diseño lo permite, cada stack aumenta la intensidad hasta un máximo. |
| Expiración | Al llegar a 0 turnos se elimina al final del turno y emite `status_removed`. |
| Inmunidad | Se comprueba antes de aplicar el estado. Emite un evento de bloqueo, no un error. |

Ejemplos de estados a validar con el diseño: daño por turno, reducción de velocidad, pérdida de turno (aturdimiento), reducción de defensa.

## Eventos del registro

```ts
export type BattleEvent =
  | { type: 'turn_started'; turn: number }
  | { type: 'action_used'; actorId: string; skillId: string; targetId: string }
  | { type: 'damage'; targetId: string; amount: number; effectiveness: number }
  | { type: 'status_applied'; targetId: string; statusId: string }
  | { type: 'status_removed'; targetId: string; statusId: string }
  | { type: 'ko'; combatantId: string }
  | { type: 'battle_ended'; winnerPlayerId: string };
```

## Pruebas mínimas del motor

Escribe pruebas (con `testing-quality`) para:

- `calculateDamage`: efectividad 0, 0.5, 1 y 2; daño mínimo de 1; límite inferior del aleatorio.
- Orden de turno: prioridad gana a velocidad; empates resueltos con la semilla de forma repetible.
- Validación: cada caso de la lista anterior devuelve error.
- Estados: no se duplican, expiran en el turno correcto y la inmunidad bloquea la aplicación.
- Reproducibilidad: dos ejecuciones con la misma semilla y acciones producen el mismo registro de eventos.

## Checklist antes de informar

1. Las reglas implementadas coinciden con `docs/design/` (cita el documento).
2. El servidor valida todas las acciones de la lista.
3. Las funciones de reglas son puras y tienen pruebas.
4. El azar pasa por la semilla del combate.
5. Se emiten eventos para cada cambio de estado visible.
