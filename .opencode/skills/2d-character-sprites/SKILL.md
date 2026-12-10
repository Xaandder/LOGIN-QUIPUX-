---
name: 2D Character Sprites
description: "Organización de retratos y sprites de los 12 personajes de One Piece: Battle Arena: rutas, lienzo, escalado, orientación, anclajes, estados visuales y recursos provisionales. Cárgala al crear o revisar arte de personajes."
---

# 2D character sprites

Usa esta skill para producir o revisar los recursos gráficos de los personajes. El objetivo es que los 12 se vean coherentes en selección, ficha y arena, sin imágenes rotas ni deformaciones.

## Inventario y convención actual

```text
frontend/public/assets/characters/
├── monkey-d-luffy.svg
├── roronoa-zoro.svg
├── sanji.svg
├── nami.svg
├── trafalgar-law.svg
├── portgas-d-ace.svg
├── crocodile.svg
├── enel.svg
├── donquixote-doflamingo.svg
├── charlotte-katakuri.svg
├── shanks.svg
└── kaido.svg
```

- Un archivo por personaje; **el nombre es el `id` exacto** de `shared/src/data/characters/`.
- Formato actual: SVG con `viewBox="0 0 480 600"`, fondo transparente, cuerpo completo.
- Generador: `frontend/scripts/generate-assets.mjs` (no se ejecuta en build; es una herramienta de autoría).
- Consumo: `character.image` en `shared/src/data/characters/<id>.ts` apunta a `assets/characters/<id>.svg`. No cambies la ruta sin actualizar el dato y el componente.

## Lienzo y anclaje

| Regla | Valor |
| --- | --- |
| Lienzo | 480 × 600 |
| Margen de seguridad | 24 px |
| Baseline de pies | 560 px (o el mismo en los 12) |
| Centro horizontal | 240 px |
| Fondo | Transparente |
| Orientación | De frente o ligeramente a la derecha |
| Silueta legible | A 96 px de ancho |

El personaje debe ocupar el lienzo de forma consistente: mismo tamaño de cabeza relativo, mismos pies, mismo aire arriba. Si un personaje es más alto (Kaido), se escala dentro del lienzo, no se cambia el lienzo.

## Retrato dentro de la tarjeta

El mismo SVG se usa en varios contextos. Para el retrato de selección, recorta con CSS en lugar de duplicar el archivo:

```css
.char-card__art {
  aspect-ratio: 4 / 5;
  overflow: hidden;
}

.char-card__art img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: 50% 12%; /* rostro arriba */
  transform: scale(1.15);
  transform-origin: 50% 18%;
}
```

Comprueba el encuadre en los 12: algunos personajes tienen sombrero, cuernos o pelo alto. Ajusta `object-position` por clase si hace falta, no por archivo.

## Arena: propio y rival

- Propio: sin espejo, apoyado en el suelo, ligeramente inclinado hacia el centro.
- Rival: `transform: scaleX(-1)` para que se mire con el propio; nunca crees un archivo espejo.
- Escala: ambos deben ocupar una altura similar en pantalla, aunque el HP sea distinto.
- Anclaje: `object-fit: contain`, `object-position: bottom center`; el contenedor define el suelo.
- No recortes la cabeza ni los pies; deja aire para el número de daño.

```css
.fighter__sprite img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
  object-position: bottom center;
  transform-origin: bottom center;
}

.fighter--rival .fighter__sprite img {
  transform: scaleX(-1);
}
```

## Estados visuales

| Estado | Técnica segura | Recurso opcional |
| --- | --- | --- |
| Reposo | SVG máster | `<id>-idle.webp` |
| Ataque | lunge con `translateX` + rotación leve | `<id>-attack.webp` |
| Impacto | sacudida, flash y número flotante | — |
| Estado alterado | aura/tinte en el panel, no en la cara | icono SVG |
| KO | caída con `rotate` + opacidad | `<id>-ko.webp` |
| Victoria | brillo/pose | `<id>-win.webp` |

No inventes un estado que el motor no emita. El arte acompaña al evento; no decide el resultado.

## Si se adoptan spritesheets

```text
frontend/public/assets/characters/
├── luffy-idle.webp
├── luffy-idle.json
├── luffy-attack.webp
└── luffy-attack.json
```

Metadatos mínimos:

```json
{
  "frameWidth": 240,
  "frameHeight": 300,
  "columns": 4,
  "frames": 4,
  "fps": 12,
  "anchor": { "x": 0.5, "y": 1 }
}
```

- Frames del mismo tamaño, cuadrícula regular, sin padding variable.
- `image-rendering: auto` para ilustración; `pixelated` solo si el estilo es pixel art.
- Respeta `prefers-reduced-motion`: muestra el frame final si se desactiva.

## Optimización

- SVG: sin filtros pesados, sin máscaras redundantes, sin imágenes embebidas; objetivo < 30 KB.
- WebP/PNG: recorta al contenido, usa fondo transparente y comprime sin halos.
- Carga diferida (`loading="lazy"`) en cuadrículas; prioridad alta solo para los dos combatientes.
- No uses URLs externas, CDNs ni hotlinks.

## Recursos provisionales

Si no hay ilustración autorizada, crea un provisional propio y regístralo en `docs/design/visual/asset-inventory.md`:

```markdown
| Personaje | Archivo | Estado | Baseline | Sustituir por |
| --- | --- | --- | --- | --- |
| Nami | `nami.svg` | Provisional | 560 px | Ilustración autorizada 480×600 |
```

No uses emojis, siluetas genéricas repetidas ni arte oficial sin licencia.

## Checklist

1. Los 12 IDs tienen archivo y ninguno está roto.
2. Todos comparten lienzo, baseline y margen.
3. Ningún personaje sale cortado en tarjeta, ficha ni arena.
4. El rival se voltea por CSS, no por archivo espejo.
5. Los retratos tienen encuadre de rostro legible.
6. No hay texto, logos ni arte oficial sin licencia.
7. Los archivos son locales y ligeros.
8. `npm --prefix frontend run build` pasa.
