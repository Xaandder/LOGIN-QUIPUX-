# Inventario de assets visuales

Inventario de los recursos locales de `frontend/public/assets/`. Verificado el 7 de diciembre de 2026.

- Todos los recursos son locales y funcionan sin red.
- No hay fuentes externas, CDN, hotlinks ni arte oficial sin licencia.
- Formatos actuales: SVG para escenarios, retratos y sprites; HTML para la previsualización.
- Los tamaños son bytes reales en disco. El objetivo de escenario es < 120 KB; todos lo cumplen con amplio margen.

## 1. Escenarios

Ruta base: `frontend/public/assets/backgrounds/`.

| ID | Archivo | viewBox | Peso | Estado | Uso / sustitución |
| --- | --- | --- | --- | --- | --- |
| `marineford` | `marineford.svg` | `0 0 1600 900` | 7.7 KB | Definitivo (versión actual) | Fortaleza costera con mar agitado, murallas y patíbulo. Sustituir por ilustración autorizada 16:9 si se consigue. |
| `dressrosa` | `dressrosa.svg` | `0 0 1600 900` | 7.0 KB | Definitivo (versión actual) | Coliseo dorado, arcos y arena. Sustituir por ilustración autorizada 16:9. |
| `wano` | `wano.svg` | `0 0 1600 900` | 9.3 KB | Definitivo (versión actual) | Cerezos, faroles, castillo y montaña al atardecer. Sustituir por ilustración autorizada 16:9. |
| `gyojin` | `gyojin.svg` | `0 0 1600 900` | 7.0 KB | Definitivo (versión actual) | Arrecife, burbujas, coral y rayos de luz. Sustituir por ilustración autorizada 16:9. |
| `baratie` | `baratie.svg` | `0 0 1600 900` | 8.5 KB | Definitivo (versión actual) | Cubierta de madera y restaurante barco. Sustituir por ilustración autorizada 16:9. |
| `isla` | `isla.svg` | `0 0 1600 900` | 3.1 KB | Provisional heredado | Isla tropical al atardecer. Generado por script. |
| `arena` | `arena.svg` | `0 0 1600 900` | 2.4 KB | Provisional heredado | Desierto. Generado por script. |
| `cielo` | `cielo.svg` | `0 0 1600 900` | 2.5 KB | Provisional heredado | Islas del cielo entre nubes. Generado por script. |

Notas:

- Los cinco escenarios nuevos son dibujo propio, por capas, sin texto incrustado y con la zona central despejada.
- `battle-stage.ts` declara los ocho escenarios (`isla`, `marineford`, `dressrosa`, `wano`, `gyojin`, `baratie`, `arena`, `cielo`). La arena elige uno de forma determinista a partir del id de batalla o del código de sala.
- La previsualización está en `frontend/public/assets/_preview.html` (sección «Escenarios de combate»).
- Si se ejecuta `frontend/scripts/generate-assets.mjs`, se reescriben `isla`, `arena`, `cielo` y los 12 retratos. Los cinco escenarios nuevos no se tocan porque el script no los conoce.

## 2. Retratos y sprites de personajes

Ruta base: `frontend/public/assets/characters/`.

### 2.1 Retratos de selección y ficha (480 × 600)

Los retratos son la imagen actual de `character.image` en los datos compartidos. Se usan en tarjetas de selección, ficha de personaje, perfil y preparación de combate. La arena usa los sprites de la sección 2.2.

| Personaje | Archivo | viewBox | Peso | Estado |
| --- | --- | --- | --- | --- |
| Monkey D. Luffy | `monkey-d-luffy.svg` | `0 0 480 600` | 4.5 KB | Provisional |
| Roronoa Zoro | `roronoa-zoro.svg` | `0 0 480 600` | 5.5 KB | Provisional |
| Sanji | `sanji.svg` | `0 0 480 600` | 4.6 KB | Provisional |
| Nami | `nami.svg` | `0 0 480 600` | 4.7 KB | Provisional |
| Trafalgar Law | `trafalgar-law.svg` | `0 0 480 600` | 5.5 KB | Provisional |
| Portgas D. Ace | `portgas-d-ace.svg` | `0 0 480 600` | 5.5 KB | Provisional |
| Crocodile | `crocodile.svg` | `0 0 480 600` | 5.5 KB | Provisional |
| Enel | `enel.svg` | `0 0 480 600` | 6.1 KB | Provisional |
| Donquixote Doflamingo | `donquixote-doflamingo.svg` | `0 0 480 600` | 5.1 KB | Provisional |
| Charlotte Katakuri | `charlotte-katakuri.svg` | `0 0 480 600` | 5.5 KB | Provisional |
| Shanks | `shanks.svg` | `0 0 480 600` | 4.8 KB | Provisional |
| Kaido | `kaido.svg` | `0 0 480 600` | 5.8 KB | Provisional |

Reglas vigentes:

- Lienzo 480 × 600, fondo transparente, baseline de pies 560 px, centro horizontal 240 px.
- No crear archivos espejo: el rival se voltea por CSS (`scaleX(-1)`).
- El generador `frontend/scripts/generate-assets.mjs` reescribe estos 12 archivos si se ejecuta. No ejecutarlo después de una edición manual sin copia de seguridad.

### 2.2 Sprites de combate (360 × 640 · provisionales)

Creados por `character-artist`. Son cuerpo completo para la arena, con más detalle de pose que el retrato. **Ya están integrados** desde `frontend/src/app/core/game/character-art.ts`: la arena construye `assets/characters/<id>-battle.svg` y no cambia `character.image` de `shared`.

| Personaje | Archivo | viewBox | Peso | Estado | Integración |
| --- | --- | --- | --- | --- | --- |
| Monkey D. Luffy | `monkey-d-luffy-battle.svg` | `0 0 360 640` | 4.9 KB | Provisional | Integrado en la arena |
| Roronoa Zoro | `roronoa-zoro-battle.svg` | `0 0 360 640` | 5.3 KB | Provisional | Integrado en la arena |
| Sanji | `sanji-battle.svg` | `0 0 360 640` | 4.6 KB | Provisional | Integrado en la arena |
| Nami | `nami-battle.svg` | `0 0 360 640` | 4.6 KB | Provisional | Integrado en la arena |
| Trafalgar Law | `trafalgar-law-battle.svg` | `0 0 360 640` | 5.2 KB | Provisional | Integrado en la arena |
| Portgas D. Ace | `portgas-d-ace-battle.svg` | `0 0 360 640` | 5.5 KB | Provisional | Integrado en la arena |
| Crocodile | `crocodile-battle.svg` | `0 0 360 640` | 4.8 KB | Provisional | Integrado en la arena |
| Enel | `enel-battle.svg` | `0 0 360 640` | 6.6 KB | Provisional | Integrado en la arena |
| Donquixote Doflamingo | `donquixote-doflamingo-battle.svg` | `0 0 360 640` | 5.1 KB | Provisional | Integrado en la arena |
| Charlotte Katakuri | `charlotte-katakuri-battle.svg` | `0 0 360 640` | 4.7 KB | Provisional | Integrado en la arena |
| Shanks | `shanks-battle.svg` | `0 0 360 640` | 4.2 KB | Provisional | Integrado en la arena |
| Kaido | `kaido-battle.svg` | `0 0 360 640` | 5.1 KB | Provisional | Integrado en la arena |

Convención observada (para no romperla):

- Lienzo 360 × 640, transparente, centro x = 180, baseline de pies ≈ 620 px, margen inferior ≈ 20 px.
- Orientación frontal o ligeramente a la derecha; el rival se voltea por CSS.
- Sin texto, sin fondo, sin sombra rasterizada.
- La previsualización está en `_preview.html` (sección «Sprites de combate»).

Sustitución futura: ilustración autorizada con la misma caja y anclaje, o spritesheet WebP/JSON. Si se adopta spritesheet, documentar `frameWidth`, `frameHeight`, columnas, frames, fps y anclaje antes de integrarlo.

## 3. Documentos y previsualización

| Recurso | Ruta | Estado | Notas |
| --- | --- | --- | --- |
| Art bible | `docs/design/visual/art-bible.md` | Vigente | Tokens, componentes, composición y checklist |
| Auditoría de pantallas | `docs/design/visual/screen-audit.md` | Vigente | Estado real, problemas y prioridad |
| Inventario | `docs/design/visual/asset-inventory.md` | Vigente | Este documento |
| Previsualización de assets | `frontend/public/assets/_preview.html` | Vigente | 8 escenarios, 12 retratos y 12 sprites de combate |

## 4. Recursos que no existen y no deben inventarse

- No hay escenarios con nombre oficial de arco fuera de los cinco nuevos.
- No hay retratos alternativos, poses de victoria, KO ni efectos elementales en archivo; los VFX son CSS/SVG generados por `combat-animation`.
- No hay fuentes externas ni iconos de terceros. La marca de la cabecera debe ser un SVG local propio.
- No hay arte oficial, capturas, logotipos ni imágenes descargadas.

## 5. Cómo sustituir un recurso

1. Mantener el nombre de archivo y el `viewBox` para no tocar código.
2. Comprobar que el fondo sigue cubriendo 16:9 con `object-fit: cover` y que la zona central queda limpia.
3. Verificar el peso: escenario < 120 KB; retrato/sprites < 30 KB por SVG si es posible.
4. Abrir `_preview.html` y revisar el recurso junto a los demás.
5. Ejecutar `npm --prefix frontend run build` y una revisión a 360 px y 1280 px.
6. Actualizar este inventario con fecha, peso y estado.
