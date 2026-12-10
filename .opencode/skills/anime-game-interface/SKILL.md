---
name: Anime Game Interface
description: "Interfaces de videojuego de anime para One Piece: Battle Arena: HUD, menús, selección de personajes, componentes reutilizables, barras, turnos, responsive y accesibilidad. Cárgala al diseñar o implementar pantallas."
---

# Anime game interface

Usa esta skill para construir pantallas que parezcan de un juego de lucha de anime, con componentes reutilizables y sin botones decorativos.

## Principios

1. **Juego, no dashboard.** Cada pantalla tiene una acción principal clara y un fondo con profundidad.
2. **HUD legible.** HP, energía, turno y estados se entienden sin leer párrafos.
3. **Un sistema.** Mismos tokens, botones, marcos y tiempos en todas las pantallas.
4. **Honestidad.** Si una función no existe, no se muestra como si existiera.
5. **Accesible.** Teclado, foco visible, contraste AA y movimiento reducido.

## Anatomía del HUD de combate

```text
┌──────────────────────────────────────────────────────┐
│ [Rival: nombre]        [Turno 3 · Tu turno]          │
│ [HP ██████████░░] [Energía ████░░] [Estados]         │
│                    (rival, espejado)                 │
│                                                      │
│   (propio)                                           │
│ [HP ████████░░░░] [Energía ██████░░] [Estados]       │
├──────────────────────────────────────────────────────┤
│ [Básico] [Especial 1] [Especial 2] [Definitiva]      │
│ Registro breve (2–4 líneas, aria-live="polite")      │
└──────────────────────────────────────────────────────┘
```

- El escenario ocupa el fondo completo; los personajes quedan a izquierda y derecha.
- El HUD se superpone con placas semitransparentes; no tapa las caras.
- El turno activo se marca con texto, borde y pulso (no solo color).
- El menú se deshabilita cuando no toca actuar y muestra por qué.

## Componentes reutilizables

Viven en `frontend/src/app/shared/components/`. Extiende los existentes; no dupliques.

| Componente | API mínima |
| --- | --- |
| `game-panel` | `title`, `tone`, `dense`, contenido |
| `game-button` | `variant: primary/secondary/danger/ghost`, `disabled`, `loading` |
| `stat-meter` | `label`, `value`, `max`, `tone: hp/energy`, `text` |
| `portrait-card` | `character`, `selected`, `locked`, `requiredWins` |
| `turn-banner` | `turn`, `name`, `mine` |
| `result-overlay` | `tone: win/loss/draw`, `title`, `detail`, acciones |
| `modal-sheet` | `title`, `open`, cierre, contenido |

Los componentes de la arena ya existen: `battle-arena`, `fighter-panel`, `action-menu`, `battle-log`. Reutilízalos o extiéndelos.

## Botones

```css
.btn {
  min-height: 44px;
  padding: 0.65rem 1rem;
  border: 2px solid var(--gold);
  border-radius: 10px;
  background: linear-gradient(180deg, #f5b82e, #d99a16);
  color: #1a1204;
  font-weight: 800;
  box-shadow: 4px 4px 0 var(--ink);
  transition: transform 120ms ease, box-shadow 120ms ease;
}

.btn:hover:not(:disabled) {
  transform: translate(-1px, -1px);
  box-shadow: 5px 5px 0 var(--ink);
}

.btn:active:not(:disabled) {
  transform: translate(2px, 2px);
  box-shadow: 2px 2px 0 var(--ink);
}

.btn--ghost {
  background: rgba(7, 16, 32, 0.7);
  color: var(--text);
  border-color: var(--line);
}

.btn:disabled {
  filter: grayscale(0.6);
  opacity: 0.6;
  cursor: not-allowed;
}
```

Nunca elimines el foco visible: `:focus-visible` usa el token global.

## Barras de HP y energía

```html
<div
  class="meter"
  role="meter"
  [attr.aria-valuemin]="0"
  [attr.aria-valuemax]="max"
  [attr.aria-valuenow]="value"
  [attr.aria-valuetext]="value + ' de ' + max"
>
  <span class="meter__fill" [style.width.%]="percent"></span>
</div>
```

```css
.meter {
  height: 14px;
  border: 2px solid var(--ink);
  border-radius: 999px;
  background: #0a1628;
  overflow: hidden;
}

.meter__fill {
  display: block;
  height: 100%;
  background: linear-gradient(90deg, var(--hp-low), var(--hp-mid), var(--hp-high));
  transition: width 600ms ease;
}
```

Añade un umbral de color (`hp-high`, `hp-mid`, `hp-low`) y un texto numérico; el color no es la única señal.

## Patrones de pantalla

### Menú principal
- Fondo con mar/horizonte y viñeta.
- Título con subtítulo dorado; una acción principal grande.
- Online destacado; sin sesión, lleva a login con explicación.
- Opciones secundarias en columna o cuadrícula, con texto e icono/letra.

### Selección de personajes
- Cuadrícula de retratos 2–4 columnas según ancho.
- Seleccionado con borde dorado, escala y placa de nombre.
- Detalle: stats, fruta, Haki, arquetipo y motivo de bloqueo.
- Bloqueado: candado + “Gana N batallas”, no solo opacidad.

### Arena
- Escenario a sangre, personajes completos, HUD en placas.
- Menú de acciones con coste de energía visible y deshabilitado si no alcanza.
- Registro breve; el historial completo puede estar en un panel secundario.
- Resultado superpuesto con acción siguiente real.

### Login
- Explica Google OAuth y que no se guardan contraseñas.
- Estado `503 GOOGLE_NOT_CONFIGURED`: mensaje claro con qué configurar.
- No simules login ni muestres un formulario de usuario/contraseña.

### Perfil y estadísticas
- Identidad (nombre, avatar) y progreso separado local/online.
- Victorias, derrotas, empates, historial y desbloqueos con datos reales.
- Estados vacíos honestos.

### Salas
- Código grande, copiable y legible.
- Lista de jugadores con personaje, estado “listo” y conexión.
- Crear/unirse/cancelar con feedback inmediato.

## Responsive

| Ancho | Comportamiento |
| --- | --- |
| < 600 px | Una columna; HUD compacto; menú a ancho completo; 16 px base |
| 600–900 px | Dos columnas si la altura lo permite; HUD medio |
| > 900 px | Arena centrada, ancho máximo 1200–1280 px |

- Usa `clamp()` para tipografía y espaciado.
- Comprueba 360 px y 1280 px.
- Sin scroll horizontal; la arena se adapta a la altura disponible.

## Accesibilidad

- Contraste AA; foco visible; navegación completa por teclado.
- `role="meter"` con `aria-valuenow`, `aria-valuemin`, `aria-valuemax` y `aria-valuetext`.
- Registro con `aria-live="polite"`.
- Diálogos con `role="dialog"`, `aria-modal="true"` y foco atrapado.
- `prefers-reduced-motion` para animaciones.
- Nada de información solo por color.

## Checklist

1. Acción principal evidente.
2. Botones visibles con acción real o deshabilitados con motivo.
3. HP/energía/turno legibles.
4. Estados hover/foco/deshabilitado/bloqueado distinguibles.
5. Responsive a 360 px y escritorio.
6. Teclado y lector de pantalla razonables.
7. Sin SCSS, `*ngIf`, `*ngFor`, `any` ni `console.log`.
8. `npm --prefix frontend test -- --watch=false` y `npm --prefix frontend run build` pasan.
