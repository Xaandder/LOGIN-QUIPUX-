---
description: "Diseño de interfaces de juego RPG para One Piece: Battle Arena (menús, escenarios, combate estilo Pokémon, estética One Piece, responsive, accesibilidad y animaciones). Cárgala al diseñar o implementar pantallas del juego."
---

# UI game design

Usa esta skill cuando diseñes o implementes pantallas del juego. Combínala con `angular-development` para el código.

## Principios

1. **Claridad antes que decoración.** El jugador debe entender en un segundo qué puede hacer y qué está pasando.
2. **Estilo RPG por turnos.** Paneles con bordes marcados, texto por bloques, menús en cuadrícula y retroalimentación visual de cada acción.
3. **Accesible por defecto.** Contraste suficiente, foco visible, no depender solo del color y soporte de movimiento reducido.
4. **Responsive y táctil.** Diseño móvil primero; los botones y elementos interactivos miden al menos 44 × 44 px.
5. **Sin arte oficial.** No uses imágenes, logotipos ni personajes de la serie sin licencia. Usa placeholders propios hasta que el usuario proporcione assets autorizados.

## Pantallas previstas

| Pantalla | Contenido |
| -------- | --------- |
| Inicio | Título, botones de acción (Jugar, Opciones) |
| Selección de equipo | Cuadrícula de personajes, detalle del seleccionado, botón de confirmación |
| Arena de combate | Escenario, paneles de combatientes, cuadro de texto, menú de acciones, registro |
| Resultado | Ganador, resumen de turnos, volver al inicio |

No crees una pantalla que no esté en la tarea actual.

## Layout del combate (estilo Pokémon)

```text
┌──────────────────────────────────────────┐
│ [Rival: nombre, nivel, barra HP, tipo]   │  Escenario superior
│                         (sprite rival)   │
│  (sprite propio)                         │  Escenario inferior
│ [Propio: nombre, nivel, HP, energía]     │
├──────────────────────────────────────────┤
│ Cuadro de texto (registro del turno)     │  Panel inferior
│ [Ataque] [Habilidad]  [Haki] [Cambiar]   │  Menú 2×2
└──────────────────────────────────────────┘
```

- En móvil el escenario ocupa la mitad superior y el panel inferior se apila debajo, con el menú a ancho completo.
- Las barras de HP y energía son elementos `<meter>` o `div` con `role="meter"`, `aria-valuenow`, `aria-valuemin` y `aria-valuemax`.
- El cuadro de texto muestra dos líneas como máximo por mensaje. El avance es con clic o tecla Enter.
- Cada acción del menú muestra su tipo con icono o letra además del color.

## Estética One Piece

- Paleta propuesta: océanos profundos (`#0b1426`, `#142038`), oro de la Grand Line (`#f5b82e`), blanco cálido para el texto (`#e8edf7`). Ajusta solo con justificación.
- Paneles tipo pergamino o cómic: borde de 2–3 px, esquinas redondeadas y sombra desplazada.
- Fondos de olas o cielo con gradientes CSS y formas SVG, sin imágenes externas.
- Tipografía con peso alto para nombres y títulos (`font-weight: 800`).
- Iconos de tipos como SVG propios o letras, nunca copias de arte oficial.

## Animaciones

- Duración: transiciones de 150–400 ms; golpes de 300 ms; reducción de barras de HP en 600 ms.
- Daño: sacudida del objetivo y número flotante que sube y se desvanece.
- Mientras se resuelve un turno, bloquea el menú de acciones para evitar doble envío.
- Todas las animaciones se desactivan o reducen con `@media (prefers-reduced-motion: reduce)`.

```css
@media (prefers-reduced-motion: reduce) {
  .hp-bar__fill,
  .shake {
    transition: none;
    animation: none;
  }
}
```

## Accesibilidad

- Contraste mínimo 4.5:1 para texto normal y 3:1 para texto grande y elementos de interfaz (WCAG AA).
- Foco visible en todos los elementos interactivos: no elimines `outline` sin reemplazarlo.
- El registro de combate usa `aria-live="polite"` para que los lectores de pantalla anuncien cada acción.
- Botones con texto visible o `aria-label`. Nada de iconos sin nombre accesible.
- Estructura semántica: `<main>`, `<section>` con `aria-labelledby`, `<h1>` único por pantalla.

## Responsive

| Ancho | Comportamiento |
| ----- | -------------- |
| < 600 px | Una columna, menú a ancho completo, texto base 16 px |
| 600–900 px | Escenario y panel en columnas o apilados según altura |
| > 900 px | Contenido centrado con ancho máximo (por ejemplo 1100 px) |

Usa `clamp()` para tamaños de fuente y espaciado. Comprueba la pantalla a 360 px de ancho y a 1280 px.

## Checklist antes de dar una pantalla por terminada

1. Estructura semántica y encabezados correctos.
2. Navegación completa con teclado.
3. Contraste revisado en estados normales, deshabilitados y de foco.
4. Comportamiento correcto a 360 px y a escritorio.
5. Animaciones con `prefers-reduced-motion`.
6. Sin assets de la serie sin autorización.
7. `npm run build` en `frontend/` sin errores.
