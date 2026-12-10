---
name: Game Art Direction
description: "Dirección artística de One Piece: Battle Arena: identidad 2D de lucha anime, paleta, tipografía, composición, coherencia entre pantallas y criterios de revisión. Cárgala antes de diseñar o aprobar cualquier pantalla."
---

# Game art direction

Usa esta skill para definir o revisar la identidad visual del juego. El objetivo es que **One Piece: Battle Arena** se lea como un videojuego de lucha 2D de anime, no como un panel de administración.

## Norte visual

- **Anime shonen + arcade de lucha**: energía, velocidad, impacto y color.
- **Composición cinematográfica**: fondo con profundidad, personajes en primer plano y HUD encima.
- **Interfaz diegética**: marcos, placas y banners que parecen parte del juego.
- **Legibilidad primero**: el jugador entiende el estado de la pelea en un vistazo.
- **Originalidad**: inspiración en el lenguaje de los juegos de lucha de anime, sin copiar capturas ni arte protegido.

## Paleta (extiende los tokens existentes)

`frontend/src/styles.css` ya define `--bg`, `--bg-soft`, `--panel`, `--panel-2`, `--text`, `--muted`, `--gold`, `--gold-soft`, `--danger`, `--ok`, `--line`, `--font-title` y `--font-body`. **No los renombres**; añade los nuevos.

| Token | Valor | Uso |
| --- | --- | --- |
| `--sea-900` | `#050d1b` | Fondo profundo, viñeta |
| `--sea-700` | `#0b1c33` | Cielo/agua lejana |
| `--sea-500` | `#163a5c` | Capa media |
| `--gold` | `#f5b82e` | Acción principal, marcos, títulos |
| `--gold-soft` | `#ffd97a` | Texto destacado, brillo |
| `--frame` | `#f5b82e` | Borde de paneles y botones |
| `--ink` | `#040a14` | Sombra dura de marcos |
| `--hp-high` | `#6fe0a1` | Vida alta |
| `--hp-mid` | `#f5c542` | Vida media |
| `--hp-low` | `#ff5d5d` | Vida baja |
| `--energy` | `#54c8ff` | Energía y Haki |
| `--flame` | `#ff7a2f` | Fuego (Ace, Sanji) |
| `--thunder` | `#ffe95c` | Rayo (Enel, Nami) |
| `--ice` | `#9fe6ff` | Hielo |
| `--sand` | `#e2b86b` | Arena (Crocodile) |
| `--room` | `#b48cff` | ROOM (Law) |
| `--danger` | `#ff5d5d` | Derrota, daño, errores |

Contraste mínimo AA: texto normal 4.5:1, texto grande y elementos de interfaz 3:1. No uses dorado sobre blanco.

## Tipografía

- Títulos: `var(--font-title)` con `font-weight: 800`, mayúsculas solo en kickers y nombres cortos.
- Cuerpo: `var(--font-body)`, 16 px mínimo en móvil.
- Números de daño y HP: peso alto, tabular si está disponible.
- Sin fuentes externas ni CDNs: el juego debe funcionar sin red.

## Lenguaje de composición

| Recurso | Uso | Implementación |
| --- | --- | --- |
| Marco dorado | Paneles, botones, tarjetas | `border: 2–3px solid var(--frame)` + `box-shadow: 5px 5px 0 var(--ink)` |
| Esquina cortada | Cabeceras y botones de acción | `clip-path: polygon(...)` |
| Banner diagonal | Turno, victoria, modo | Fondo inclinado con `transform: skewX(-8deg)` |
| Líneas de velocidad | Fondo de selección y resultado | SVG o `repeating-linear-gradient` |
| Tramado/halftone | Sombras de escenario | `radial-gradient` repetido |
| Placa de nombre | Personaje y técnica | Fondo oscuro, borde fino, texto claro |
| Viñeta | Arena | `radial-gradient` en los bordes |

Evita: tarjetas blancas, sombras difusas grandes, radios de 20 px en todo, iconos genéricos sin contexto, degradados pastel y layouts de dashboard.

## Recetas por pantalla

| Pantalla | Foco visual | Evitar |
| --- | --- | --- |
| Menú | Título y acción principal; fondo con mar y horizonte | Cuadrícula de botones iguales sin jerarquía |
| Selección | Retratos grandes y panel de detalle | Fichas de texto largas |
| Arena | Personajes completos, HP/energía, turno | Solo tarjetas y botones |
| Resultado | Cartel de victoria/derrota sobre la arena | Modal blanco genérico |
| Login | Puerta de entrada clara, explicación de Google | Formulario falso de usuario/contraseña |
| Perfil | Identidad, progreso y desbloqueos | Mezclar progreso local y online |
| Estadísticas | Números grandes, historial y tendencia | Tablas sin jerarquía |
| Salas | Código grande, jugadores y estado | Lista sin feedback de conexión |

## Coherencia

1. Un cambio de token se aplica en `frontend/src/styles.css` y se revisa en todas las pantallas.
2. Los componentes nuevos viven en `frontend/src/app/shared/components/` y no duplican los existentes.
3. Las pantallas usan las mismas clases de botón, panel, meter y badge.
4. Las animaciones comparten duración y easing; no cada pantalla inventa el suyo.
5. Los escenarios y personajes siguen el mismo tratamiento de color y contorno.

## Entregables

- `docs/design/visual/art-bible.md`: identidad, tokens, tipografía, componentes y ejemplos.
- `docs/design/visual/screen-audit.md`: estado real por pantalla y prioridad.
- `docs/design/visual/asset-inventory.md`: recurso, ruta, estado y sustitución.
- Cambios de tokens en `frontend/src/styles.css` cuando se aprueben.

## Checklist de revisión

1. ¿Parece un videojuego de lucha de anime en 2 segundos?
2. ¿La acción principal es la más prominente?
3. ¿Los personajes se ven completos y con buena escala?
4. ¿HP, energía y turno se leen sin esfuerzo?
5. ¿Los estados normal/hover/foco/deshabilitado/bloqueado son distinguibles?
6. ¿Funciona a 360 px sin scroll horizontal?
7. ¿Respeta `prefers-reduced-motion`?
8. ¿Usa solo assets locales y tokens del proyecto?
9. ¿El build del frontend pasa?
