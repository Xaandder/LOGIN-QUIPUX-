---
name: 2D Combat Animation
description: "Animaciones y VFX de la arena de One Piece: Battle Arena: eventos del motor, impacto, retroceso, efectos elementales, tiempos, capas, rendimiento y accesibilidad. Cárgala al implementar animaciones de combate."
---

# 2D combat animation

Usa esta skill para animar la arena sin alterar la batalla. La fuente de verdad es el `BattleEvent[]` del motor compartido; la animación solo representa lo que ya ocurrió.

## Fuente de verdad

- Motor: `shared/src/engine/battle.ts`.
- Texto: `frontend/src/app/core/game/battle-text.ts`.
- Arena: `frontend/src/app/shared/components/battle-arena/`.
- Estado público: `PublicBattleState` (`fighters`, `activeSeat`, `turn`, `status`, `log`).

Eventos y respuesta visual:

| Evento | Animación | Datos que puedes usar |
| --- | --- | --- |
| `battle_started` | entrada desde los lados + cartel | `firstSeat` |
| `turn_started` | banner y pulso del activo | `seat`, `turn` |
| `action_used` | lunge/gesto + placa de técnica | `seat`, `actionName`, `actionId` |
| `hit` | impacto, sacudida, retroceso, número | `seat`, `targetSeat`, `damage`, `element`, `multiplier` |
| `missed` | ataque que se desvía | `seat`, `targetSeat` |
| `dodged` | esquiva lateral | `seat`, `targetSeat` |
| `status_applied` | aura/icono | `targetSeat`, `status` |
| `status_blocked` | escudo/gesto | `targetSeat`, `status`, `reason` |
| `status_expired` | desvanecido | `targetSeat`, `status` |
| `status_tick` | pulso de daño | `seat`, `damage`, `status` |
| `energy_changed` | brillo de barra | `seat`, `delta`, `total` |
| `ko` | caída | `seat` |
| `battle_ended` | cartel final | `winnerSeat`, `reason` |
| `skipped` | sin ataque; gesto de bloqueo | `seat`, `reason` |

**Nunca** animes un golpe si no hay `action_used` + `hit`, ni muestres daño distinto de `event.damage`.

## Patrón Angular recomendado

El componente ya usa señales y `seenEvents`. Extiende ese patrón:

```ts
private readonly effectsState = signal<readonly ActiveEffect[]>([]);

constructor() {
  effect(() => {
    const battle = this.battle();
    const from = untracked(this.seenEvents);
    if (from < 0) {
      this.seenEvents = battle.log.length;
      return;
    }
    const fresh = battle.log.slice(from);
    this.seenEvents = battle.log.length;
    for (const event of fresh) {
      this.enqueue(event);
    }
  });

  this.destroyRef.onDestroy(() => this.clearTimers());
}
```

Reglas:
- Encola eventos; no ejecutes dos animaciones de impacto a la vez.
- Guarda los `setTimeout` en un `Set` y límpialos en `ngOnDestroy`/`DestroyRef`.
- Si llega un estado nuevo, cancela la animación anterior del mismo asiento.
- No uses `setInterval` para animaciones; usa CSS o `requestAnimationFrame`.

## Mapeo de efectos

Separa el mapeo en una función pura y testéalo:

```ts
export type EffectId =
  | 'punch' | 'slash' | 'flame' | 'lightning'
  | 'sand' | 'room' | 'ice' | 'impact' | 'thread' | 'mochi';

const BY_CHARACTER: Record<string, EffectId> = {
  'monkey-d-luffy': 'punch',
  'roronoa-zoro': 'slash',
  sanji: 'flame',
  nami: 'lightning',
  'portgas-d-ace': 'flame',
  enel: 'lightning',
  crocodile: 'sand',
  'trafalgar-law': 'room',
  'donquixote-doflamingo': 'thread',
  'charlotte-katakuri': 'mochi',
  shanks: 'slash',
  kaido: 'impact',
};
```

El elemento (`skill.element`) puede afinar el color, pero el personaje manda en la forma. No hardcodees por nombre de técnica.

## CSS: ejemplos base

```css
@keyframes lunge-right {
  0%   { transform: translateX(0) rotate(0); }
  45%  { transform: translateX(14%) rotate(-2deg); }
  100% { transform: translateX(0) rotate(0); }
}

@keyframes shake-hit {
  0%, 100% { transform: translateX(0); }
  20% { transform: translateX(-7px); }
  40% { transform: translateX(6px); }
  60% { transform: translateX(-4px); }
  80% { transform: translateX(2px); }
}

@keyframes float-up {
  0% { opacity: 0; transform: translateY(0) scale(.8); }
  20% { opacity: 1; transform: translateY(-10px) scale(1.05); }
  100% { opacity: 0; transform: translateY(-46px) scale(1); }
}

.fighter--attacking .fighter__sprite img {
  animation: lunge-right 300ms ease-out;
}

.fighter--hit {
  animation: shake-hit 260ms ease-out;
}

.float {
  animation: float-up 700ms ease-out forwards;
}
```

Para el rival, invierte el lunge con `scaleX(-1)` en el mismo `transform` o usa una animación `lunge-left`.

## Capas y profundidad

| Capa | `z-index` | Contenido |
| --- | ---: | --- |
| Fondo | 0 | escenario |
| Suelo/sombra | 5 | base de los personajes |
| Personajes | 10 | propio y rival |
| Impacto | 20 | slash, fuego, rayo |
| Números | 30 | daño, curación |
| HUD | 40 | HP, energía, turno |
| Resultado | 50 | victoria/derrota |

No pongas efectos por encima del HUD. No tapes la barra de HP con partículas.

## Tiempos y cola

| Acción | Duración |
| --- | ---: |
| Entrada | 500 ms |
| Lunge | 300 ms |
| Impacto | 180–260 ms |
| Número | 700 ms |
| HP | 600 ms |
| Especial | 500 ms |
| Definitiva | 900 ms |
| Resultado | 400 ms |

Si un turno produce varios eventos, respeta el orden del log. El jugador debe poder leer qué pasó; no comprimas todo en 100 ms.

## Accesibilidad

```css
@media (prefers-reduced-motion: reduce) {
  .fighter--attacking .fighter__sprite img,
  .fighter--hit,
  .float,
  .effect {
    animation: none !important;
    transition: none !important;
  }
}
```

- Sin flashes rápidos ni parpadeos de alta frecuencia.
- El registro (`aria-live="polite"`) sigue siendo la fuente accesible.
- No dependas solo del color para indicar daño o estado.
- El botón de acción se deshabilita mientras se resuelve, pero no se bloquea más de lo necesario.

## Rendimiento

- Anima `transform` y `opacity`; evita layout en cada frame.
- Limita partículas (≤ 24 por impacto) y usa `will-change` solo durante la animación.
- Reutiliza nodos; no crees cientos de elementos por turno.
- Si usas Canvas: un solo contexto, `requestAnimationFrame`, pausa al ocultar la pestaña y destruye al salir.

## Verificación

1. Básico, dos especiales y definitiva de varios personajes.
2. Esquiva, fallo, estado alterado, tick, KO y empate/victoria.
3. El daño mostrado coincide con el evento.
4. No hay animación sin evento ni evento sin feedback.
5. `npm --prefix frontend test -- --watch=false`.
6. `npm --prefix frontend run build`.
7. Revisión a 360 px y con movimiento reducido.

## Prohibido

- Tocar `shared/src/engine/`, `balance.ts` o estadísticas.
- Inventar daño, curas, turnos o estados.
- Usar emojis como efectos.
- Depender de CDNs o imágenes externas.
