# Auditoría de pantallas · estado real

Revisión de las pantallas implementadas en `frontend/src/app/` el 7 de diciembre de 2026. El estado se ha comprobado leyendo el marcado, los estilos y los componentes; los escenarios nuevos se han renderizado con Chrome headless. **Ninguna pantalla se declara rediseñada**: este documento fija problemas y prioridades para que `game-ui-designer` y `frontend-angular` los ejecuten.

## Escala de prioridad

- **P0:** bloquea la lectura del estado o el uso; se corrige antes de aprobar.
- **P1:** rompe la identidad de juego o la jerarquía; se corrige en la siguiente iteración visual.
- **P2:** pulido, coherencia o rendimiento; se corrige cuando la pantalla ya funciona.

## Resumen

| Pantalla | Ruta | Estado funcional | Identidad visual | Prioridad global | Responsable |
| --- | --- | --- | --- | --- | --- |
| Menú | `/` | Completa | Baja: panel de estado antes de la acción | P1 | `game-ui-designer` + `frontend-angular` |
| Jugar | `/play` | Completa | Media: 3 tarjetas iguales | P1 | `game-ui-designer` |
| Personajes | `/characters` | Completa | Media: tarjetas y detalle sin placa | P1 | `game-ui-designer` |
| Detalle de personaje | `/characters/:id` | Completa | Media | P2 | `game-ui-designer` |
| Combate local: preparación | `/play/local` | Completa | Media: slots con colores sueltos | P1 | `game-ui-designer` |
| Combate local: arena | `/play/local/battle` | Completa | Media: arena válida, HUD genérico | P1 | `game-ui-designer` + `combat-animation` |
| Wi-Fi / Online | `/play/wifi`, `/play/online` | Completa | Media: sala y versus legibles | P1 | `game-ui-designer` |
| Login | `/login` | Completa y honesta | Baja: panel corporativo | P1 | `game-ui-designer` |
| Perfil | `/profile` | Completa | Baja: lista y datos | P1 | `game-ui-designer` |
| Estadísticas | `/stats` | Completa | Media-baja: tablas sin jerarquía | P2 | `game-ui-designer` |
| Arena compartida | componente | Completa | Media: base sólida, sin tokens nuevos | P1 | `game-ui-designer` + `combat-animation` |
| Cabecera global | `app.html` | Completa | Media: marca con emoji | P2 | `frontend-angular` |

## Hallazgos transversales

1. **Las primitivas nuevas no se usan todavía.** `styles.css` ya define `.game-shell`, `.game-panel`, `.game-banner`, `.game-chip`, `.game-stat`, `.game-meter`, `.game-vs` y `.game-grid`, pero ninguna plantilla las referencia. La integración es el trabajo pendiente de `game-ui-designer`.
2. **Colores duplicados fuera de tokens.** Hay hex repetidos en CSS de páginas y componentes: `#34496e`, `#0b1426`, `#3b5379`, `#16233e`, `#0e1830`, `#2f9e63`. Deben migrarse a `--line`, `--bg-soft`, `--panel-2` o tokens nuevos justificados.
3. **Radios y sombras inconsistentes.** Conviven radios de 8, 10, 12, 14 y 999 px, y sombras de 3, 4 y 5 px. Las pantallas nuevas deben usar 12 px de panel, 8–10 px de control y `--shadow-hard`.
4. **Estados por color.** Varias tarjetas y slots marcan selección solo con borde dorado. Añadir escala, placa o marca textual.
5. **Cabecera con emoji.** `app.html` usa `⚓` como `brand__mark`. No es un personaje, pero es un icono genérico; sustituir por una marca SVG local o por una letra/insignia dibujada.
6. **Responsive razonable.** Las rejillas usan `minmax(0, 1fr)` y `auto-fit`; no se detecta scroll horizontal por CSS. Hay que verificarlo en navegador a 360 px tras aplicar el nuevo `--font-title`.
7. **Foco y reduced motion globales correctos.** `:focus-visible` y `prefers-reduced-motion` existen en `styles.css`; no eliminarlos al refactorizar.

## Pantalla por pantalla

### 1. Menú (`/`)

**Archivos:** `pages/menu/menu.html`, `menu.css`.

**Estado real:** título grande, kicker, panel «Estado», nav de botones a ancho completo. La acción «Jugar» existe y es clara. El estado del servidor y de la sesión usa `.alert`, que ocupa un panel completo antes de la acción principal.

**Problemas:**

- **P1 — jerarquía invertida.** El panel «Estado» aparece antes que «Jugar». La acción principal debe ir primero o el estado debe reducirse a chips.
- **P1 — sin escenario.** El fondo es la retícula global; no hay mar, horizonte ni viñeta de juego.
- **P2 — botones iguales.** «Jugar», «Personajes», «Estadísticas», «Perfil» y «Cerrar sesión» comparten forma y ancho; solo el tamaño de «Jugar» cambia.
- **P2 — sesión ausente.** «Iniciar sesión» compite con las opciones de juego.

**Corrección propuesta:**

```text
[game-shell]
  [game-kicker] GRAND LINE · COMBATE POR TURNOS
  [game-title] ONE PIECE <span class="game-title__accent">BATTLE ARENA</span>
  [fila de game-chip] Servidor · Sesión
  [game-button game-button--block] Jugar
  [game-grid] Personajes | Estadísticas
  [fila secundaria] Perfil / Iniciar sesión
  [fondo marino con horizonte y viñeta]
```

**Aceptación:** a 360 px, «Jugar» es el elemento más grande y visible; el estado no empuja la acción por debajo del primer viewport.

### 2. Jugar (`/play`)

**Archivos:** `pages/play/play.html`, `play.css`.

**Estado real:** tres tarjetas (`mode-card`) para local, Wi-Fi y online; la tarjeta online muestra `tag` «Requiere sesión» si no hay sesión. Funciona y es honesta.

**Problemas:**

- **P1 — tres tarjetas idénticas.** No hay jerarquía ni identidad por modo.
- **P2 — `.mode-card` no usa tokens nuevos** y el hover solo mueve 2 px.
- **P2 — sin pista de conexión** para Wi-Fi/online más allá del texto.

**Corrección:** conservar las tres rutas; añadir una letra/insignia grande por modo (L/W/O), borde y acento propios, `.game-panel` como base y `.game-chip` para el requisito de sesión. El modo online puede llevar un `game-banner--dark` «Requiere sesión» cuando corresponda.

### 3. Personajes (`/characters`)

**Archivos:** `pages/characters/characters.html`, `characters.css`, `shared/components/character-card/*`, `character-detail/*`.

**Estado real:** rejilla 2/3/4 columnas, tarjetas con retrato, nombre, arquetipo y estado; detalle lateral con stats, fruta, Haki y habilidades. Los bloqueos muestran «Bloqueado · N victorias». Buen comportamiento funcional.

**Problemas:**

- **P2 — retrato de cuerpo completo.** `.char-card__art` ya respeta la proporción 4/5 del archivo, así que no deforma ni recorta; el rostro queda pequeño frente al cuerpo. Si se quiere una ficha de selección más agresiva, recortar con `object-fit: cover` y `object-position` controlado, sin tocar los SVG.
- **P1 — selección por color.** `.char-card--selected` cambia borde y anillo; falta escala, placa o marca textual.
- **P2 — detalle sin placa de personaje.** El nombre y los tags no forman una cabecera de ficha de juego.
- **P2 — estado bloqueado** depende de `filter: grayscale` y texto rojo; añadir candado/forma.

**Corrección:** aplicar `.game-panel` al detalle, `.game-chip` a arquetipo/estado, placa de nombre y una marca de selección (esquina dorada) además del borde. Mantener el detalle accesible y sin scroll horizontal.

### 4. Combate local: preparación (`/play/local`)

**Archivos:** `pages/play/local/local-setup.html`, `local-setup.css`.

**Estado real:** dos slots de jugador, selección activa, nombre editable, rejilla de personajes y botón «Comenzar combate» deshabilitado hasta elegir ambos. Funciona.

**Problemas:**

- **P1 — `.slot--active` solo cambia color.** Añadir indicador textual «Eligiendo» y una placa.
- **P1 — colores y radios sueltos** (`#34496e`, `#16233e`); migrar a tokens.
- **P2 — el botón de comenzar** es un `.btn--block` genérico; usar `.game-button--block` y una altura de 56 px.
- **P2 — la rejilla de personajes** repite el patrón de tarjetas sin placa.

**Corrección:** slots como `.game-panel`, cabecera con `.game-chip` «Jugador 1/2», estado activo con borde + escala + texto, y el botón principal con `.game-button`.

### 5. Combate local: arena (`/play/local/battle`)

**Archivos:** `pages/play/local/local-battle.html`, `local-battle.css`, `shared/components/battle-arena/*`.

**Estado real:** la arena funciona con escenario, paneles de combatiente, menú de acciones, registro y overlay de resultado. La puerta de turno (`gate`) está implementada y enfoca el botón.

**Problemas:**

- ~~**P1 — solo tres escenarios integrados.**~~ Corregido: `battle-stage.ts` ya elige entre los ocho escenarios.
- ~~**P1 — HP sin umbral.**~~ Corregido: la barra cambia de color con umbrales alto/medio/bajo.
- **P1 — resultado genérico.** `.result` usa texto y botón, sin banner de victoria/derrota del sistema.
- **P2 — puerta de turno** repite colores y radios sueltos.
- **P2 — el registro y el menú** usan marcos 2 px con radios 12 px correctos, pero no los tokens nuevos.

**Corrección:** integrar escenarios (fuera de este alcance), añadir clases de umbral al medidor desde `fighter-panel.ts` (lógica de `frontend-angular`), y usar `.game-banner--win/--loss` en el resultado. No cambiar reglas de combate.

### 6. Wi-Fi / Online (`/play/wifi`, `/play/online`)

**Archivos:** `pages/play/remote/remote-room.html`, `remote-room.css`.

**Estado real:** creación/unión por código, matchmaking, sala con dos jugadores, estados de conexión, selección de personaje y arena. Es la pantalla funcionalmente más completa. El código de sala es grande y copiable.

**Problemas:**

- **P1 — versus sin medallón.** `.versus__mark` es texto «VS» plano; sustituir por `.game-vs`.
- **P1 — código de sala** no tiene placa ni tratamiento de marco; usar `.game-panel` y una placa.
- **P2 — tabs** con radios 999 px y borde simple; pueden ser `.game-chip` seleccionables o botones con borde inferior.
- **P2 — estados «Listo/Conectado»** usan `.tag` con color; añadir forma/icono textual.
- **P2 — formularios** repiten `.field`/`.input` con estilos propios; unificar en una primitiva si se crea.

### 7. Login (`/login`)

**Archivos:** `pages/login/login.html`, `login.css`.

**Estado real:** explica Google OAuth, distingue offline/online/configurado/no configurado, no simula credenciales. Excelente honestidad funcional.

**Problemas:**

- **P1 — visual de panel corporativo.** No hay fondo de juego, placa ni jerarquía de «puerta de entrada».
- **P2 — estado `loading`** es un `.alert`; puede ser un chip o un texto con indicador.
- **P2 — botón de Google** no tiene identidad propia; no se debe imitar el botón oficial de Google sin licencia, pero sí darle peso de acción principal.

**Corrección:** `game-shell--narrow`, `game-panel`, `game-kicker` «ACCESO», título y explicación; el botón de Google como `.game-button--block` con texto claro. Mantener los estados reales y el 503.

### 8. Perfil (`/profile`)

**Archivos:** `pages/profile/profile.html`, `profile.css`.

**Estado real:** identidad, resultados, personajes desbloqueados, logout y estados de error/carga. Honesto.

**Problemas:**

- **P1 — datos sin placa.** Nombre/email y resultados usan `dl.data` genérico.
- **P1 — progreso local/online no se distingue** en esta pantalla (solo muestra la cuenta).
- **P2 — lista de desbloqueados** es una lista con viñetas, no una rejilla de chips/retratos.

**Corrección:** cabecera de identidad con placa y avatar/marca local, resultados con `.game-stat`, desbloqueados con `.game-chip` o miniaturas, y un enlace claro a estadísticas.

### 9. Estadísticas (`/stats`)

**Archivos:** `pages/stats/stats.html`, `stats.css`.

**Estado real:** stats globales de cuenta o progreso local, historial de partidas, estados vacíos y error. Funciona.

**Problemas:**

- **P2 — jerarquía plana.** Cuatro cifras iguales; el historial no separa resultado, personaje y fecha con suficiente contraste.
- **P2 — `.tag--loss` se define solo en `stats.css`**; no es global y podría duplicarse.
- **P2 — historial local/online** comparte estructura sin etiqueta de origen.

**Corrección:** `.game-stat` para cifras, `.game-chip` para resultado, fila de historial con columnas alineadas y etiqueta «Local»/«Cuenta». Mantener los estados vacíos.

### 10. Arena compartida (`shared/components/battle-arena/`)

**Archivos:** `battle-arena.html/css`, `fighter-panel.html/css`, `action-menu.html/css`, `battle-log.html/css`.

**Estado real:** estructura sólida: escenario, sombra, paneles, banners de turno, resultado, menú de acciones y registro con `aria-live`. Ya usa `role="meter"`, `aria-valuetext` y `prefers-reduced-motion`.

**Problemas:**

- **P1 — medidor HP sin umbrales.** Ver arriba.
- **P1 — paneles de combatiente** usan `--fighter-primary` y colores fijos; el nombre y el turno pueden competir.
- **P2 — acción deshabilitada** solo baja opacidad; añadir motivo visible (coste de energía) en el marcado, no solo en el título.
- **P2 — resultado** necesita banner y placa; el overlay actual es funcional pero genérico.
- ~~**P2 — sprites de batalla**~~ Corregido: la arena usa `*-battle.svg` de cuerpo completo mediante `character-art.ts`.

### 11. Cabecera y pie (`app.html`, `app.css`)

**Estado real:** cabecera sticky, marca, navegación y pie con aviso de proyecto fan. La navegación es clara y con `routerLinkActive`.

**Problemas:**

- **P2 — marca con emoji `⚓`.** Sustituir por una insignia SVG local (ancla, timón o bandera dibujada) o por una letra con marco.
- **P2 — navegación con píldoras** coherente pero genérica; puede adoptar borde inferior dorado y tipografía de título.
- **P2 — cabecera sticky** con `backdrop-filter` puede costar rendimiento en móviles; medir antes de mantenerlo.

## Orden de trabajo recomendado

1. **P1 global:** migrar menú, login y perfil a `.game-shell`/`.game-panel`; usar `.game-button` en la acción principal.
2. **P1 arena:** umbrales de HP y resultado con banner; integrar los nuevos escenarios en `battle-stage.ts`.
3. **P1 selección:** encuadre de retratos, placa de selección y detalle con chips.
4. **P1 salas:** `.game-vs`, placa de código y estados con forma.
5. **P2:** estadísticas, cabecera, migración de hex sueltos y pulido de historial.

## Verificación exigida al cerrar cada pantalla

- Lectura a 360 px y 1280 px, sin scroll horizontal.
- Foco visible en todos los controles; teclado completo.
- Estados distinguibles sin color.
- `prefers-reduced-motion` respetado.
- `npm --prefix frontend run build` pasa.
- Captura o revisión en navegador de la pantalla real, no solo del documento.

## Evidencia de esta revisión (7 de diciembre de 2026)

- `npm --prefix frontend run build`: **pasa** (Angular 22, bundle inicial 291.75 kB, CSS 11.47 kB).
- `npm --prefix frontend test -- --watch=false`: **82 pruebas en 14 archivos, todas pasan**.
- Menú, Jugar y Personajes revisados en Chrome headless con emulación real de 360 px: `scrollWidth = innerWidth = 360` en las tres rutas, sin scroll horizontal.
- Los ocho escenarios se renderizaron a 1600 × 900 con Chrome headless; los cinco nuevos pesan entre 7.0 y 9.3 KB.
- Primitivas `.game-*` verificadas en una página de prueba a 360 px: panel, banner, chips, stats, medidores por umbral, botones y medallón VS.
- No se ha rediseñado ninguna pantalla de la aplicación: la integración de las primitivas sigue pendiente.

