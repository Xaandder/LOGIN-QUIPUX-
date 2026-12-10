---
name: Game Backgrounds and VFX
description: "Escenarios 2D y efectos visuales de One Piece: Battle Arena: fondos, capas, profundidad, fuego, electricidad, arena, cortes, ROOM, optimización y recursos provisionales. Cárgala al crear escenarios o VFX."
---

# Game backgrounds and VFX

Usa esta skill para crear escenarios de combate y efectos visuales locales, coherentes y ligeros. Nada de CDNs ni imágenes externas inestables.

## Inventario actual (verificado)

```text
frontend/public/assets/backgrounds/
├── arena.svg    # Desierto (1600 × 900)
├── cielo.svg    # Islas del cielo entre nubes
└── isla.svg     # Isla tropical al atardecer
```

- Los tres se generan con `frontend/scripts/generate-assets.mjs`.
- `frontend/src/app/core/game/battle-stage.ts` define `STAGE_IDS = ['isla', 'arena', 'cielo']`, sus etiquetas y `pickStage(key)`.
- La arena los pinta con `<img class="stage__bg" [src]="stageSrc()">`; el escenario es determinista por batalla o código de sala.

## Añadir un escenario

1. Crea `frontend/public/assets/backgrounds/<id>.svg` con `viewBox="0 0 1600 900"`.
2. Añade el id a `STAGE_IDS`, la etiqueta a `STAGE_LABELS` y el archivo a `stageImage`.
3. Si el escenario debe elegirse por código, actualiza `pickStage`.
4. Verifica que el hash reparte los escenarios y que no rompe pruebas.
5. Documenta el recurso y su estado.

Ese cambio de código lo hace `frontend-angular` o el orquestador; el artista entrega el SVG y la especificación.

## Escenarios objetivo (inspiración, no copia)

| Escenario | Paleta | Elementos originales |
| --- | --- | --- |
| Marineford | Azul marino, blanco, gris piedra | Muralla, horca, banderas, mar agitado |
| Dressrosa | Dorado, terracota, verde | Coliseo, gradas, sol, polvo |
| Wano | Rojo, negro, rosa | Cerezos, faroles, montaña, tela |
| Isla Gyojin | Azul profundo, cian, coral | Burbujas, coral, luz submarina |
| Baratie | Azul, madera, blanco | Restaurante barco, olas, cielo |

No copies una captura concreta. Usa composición y motivos del universo con dibujo propio.

## Composición por capas

```text
capa 0  cielo / mar / gradiente
capa 1  silueta lejana (montañas, islas, barcos)
capa 2  arquitectura media (murallas, coliseo, coral)
capa 3  suelo / arena / agua
capa 4  primer plano (rocas, hierba, cuerdas)
capa 5  partículas y VFX
capa 6  personajes
capa 7  HUD
```

El fondo no debe competir con los personajes: baja saturación y contraste en las capas medias, sube detalle en los bordes.

## Reglas de fondo

- `1600 × 900` (16:9) para cubrir escritorio y móvil con `object-fit: cover`.
- Deja la zona central relativamente limpia: ahí van los personajes y el HUD.
- Sin texto incrustado; las etiquetas las pone la interfaz.
- Sin elementos que parezcan botones.
- Respeta el punto de fuga; los personajes se apoyan en el suelo.
- Peso objetivo < 120 KB por SVG; usa gradientes y formas, no filtros costosos.
- Funciona sin conexión: todos los recursos son locales.

## Catálogo de VFX

| Efecto | Forma | Color | Uso |
| --- | --- | --- | --- |
| Puñetazo | impacto radial + líneas | blanco/amarillo | Luffy, básicos |
| Corte | 2–3 diagonales finas | blanco/cian | Zoro, Shanks |
| Llama | lenguas y ascuas | naranja/rojo | Ace, Sanji |
| Rayo | rama vertical + chispas | amarillo/blanco | Enel, Nami |
| Arena | polvo y duna | beige/marrón | Crocodile |
| ROOM | círculo y distorsión | violeta | Law |
| Hielo | cristales y niebla | cian | Estados/defensas |
| Hilos | líneas rosas | rosa | Doflamingo |
| Mochi | masa elástica | crema/rosa | Katakuri |
| Impacto sísmico | onda + polvo | marrón/rojo | Kaido |

Cada efecto debe ser reconocible por forma y color, no solo por color.

## Implementación CSS

```css
.effect {
  position: absolute;
  pointer-events: none;
  mix-blend-mode: screen;
  will-change: transform, opacity;
}

@keyframes slash {
  0%   { opacity: 0; transform: scaleX(0.2) rotate(-18deg); }
  25%  { opacity: 1; transform: scaleX(1) rotate(-18deg); }
  100% { opacity: 0; transform: scaleX(1.1) rotate(-18deg); }
}

@keyframes ember {
  0%   { opacity: 0; transform: translateY(0) scale(0.6); }
  30%  { opacity: 1; }
  100% { opacity: 0; transform: translateY(-40px) scale(1.1); }
}
```

- Usa `transform`/`opacity`; evita animar `width`, `top` o `filter` en bucles.
- Limita partículas (≤ 24 por impacto) y reutiliza nodos.
- `prefers-reduced-motion`: deja solo el cambio de estado, sin partículas.
- No tapes el HUD ni las caras.

## Fondos animados (opcional)

- Capas lentas con `background-position` o `translate3d` y `animation-duration` de 12–30 s.
- Nunca más de 2 capas animadas a la vez.
- Pausa la animación cuando la pestaña está oculta (`document.visibilityState`).
- Respeta movimiento reducido.

## Optimización

- SVG: agrupa formas, evita filtros y máscaras innecesarias, usa `path` simples.
- Raster: WebP/AVIF, recorta al contenido, 1× y 2× si hace falta.
- Precarga solo el escenario de la batalla actual; el resto, bajo demanda.
- Sin `url()` externas, sin Google Fonts, sin GIF pesados.
- Comprueba en DevTools que el fondo no provoca repintados por frame.

## Recursos provisionales

Registra en `docs/design/visual/asset-inventory.md`:

```markdown
| Escenario | Archivo | Estado | Tamaño | Sustituir por |
| --- | --- | --- | --- | --- |
| Desierto | `backgrounds/arena.svg` | Provisional | 1600×900 | Ilustración de Dressrosa autorizada |
```

No borres un escenario existente hasta que el sustituto esté integrado y probado.

## Checklist

1. El fondo mide 1600 × 900 y cubre sin deformarse.
2. La zona central está limpia para personajes y HUD.
3. El suelo coincide con el anclaje de los personajes.
4. El efecto se reconoce por forma y color.
5. No hay recursos externos ni texto incrustado.
6. El peso es razonable y no hay repintados costosos.
7. `prefers-reduced-motion` funciona.
8. `npm --prefix frontend run build` pasa.
