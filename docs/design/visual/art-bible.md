# Art bible · One Piece: Battle Arena

Documento de dirección visual para el frontend. Define la identidad 2D de lucha de anime, los tokens, las primitivas globales y las reglas de composición. No describe reglas de combate ni datos de personajes.

- **Alcance:** `frontend/src/styles.css`, escenarios de `frontend/public/assets/backgrounds/`, retratos y sprites de `frontend/public/assets/characters/`.
- **Estado:** tokens y primitivas implementados en `styles.css`; escenarios nuevos entregados; pantallas pendientes de rediseño por `game-ui-designer` y `frontend-angular`.
- **Última revisión:** 7 de diciembre de 2026.

## 1. Norte visual

**Anime shonen + arcade de lucha.** El juego debe reconocerse como un juego de lucha 2D en menos de dos segundos: marcos dorados, tinta oscura, tipografía con peso, fondos con profundidad, HUD legible y acciones contundentes.

Principios:

1. **Juego, no dashboard.** La pantalla tiene una acción principal y un escenario; no una cuadrícula de tarjetas iguales.
2. **Legibilidad primero.** HP, energía, turno y estados se leen de un vistazo, incluso a 360 px.
3. **Interfaz diegética.** Marcos, placas y banners parecen parte del juego: borde dorado, línea interior, sombra dura, esquina cortada.
4. **Profundidad.** Cielo o mar, silueta lejana, arquitectura media, suelo y primer plano. El centro queda limpio para luchadores y HUD.
5. **Originalidad.** Inspiración en el lenguaje del anime y los juegos de lucha, sin copiar capturas, logotipos ni arte oficial.
6. **Un solo sistema.** Mismos tokens, radios, sombras y tiempos en todas las pantallas.

Evitar: tarjetas blancas, sombras difusas grandes, radios de 20 px en todo, degradados pastel, iconos genéricos sin contexto, layouts de panel administrativo, emojis usados como personajes.

## 2. Paleta

Todos los tokens existentes se conservan con su nombre y valor. Los nuevos se añaden en `:root` de `frontend/src/styles.css`.

### 2.1 Tokens base (existentes, no renombrar)

| Token | Valor | Uso |
| --- | --- | --- |
| `--bg` | `#071020` | Fondo base heredado |
| `--bg-soft` | `#0b1426` | Fondo secundario |
| `--panel` | `#101f38` | Panel |
| `--panel-2` | `#16233e` | Panel elevado |
| `--text` | `#eef3fb` | Texto principal |
| `--muted` | `#a9b6cb` | Texto secundario |
| `--gold` | `#f5b82e` | Acción principal, marcos, títulos |
| `--gold-soft` | `#ffd97a` | Texto destacado y brillo |
| `--danger` | `#ff7a7a` | Error, derrota, daño |
| `--ok` | `#6fe0a1` | Éxito, vida alta |
| `--line` | `#2e4467` | Bordes y separadores |
| `--font-title` | pila local con peso | Títulos |
| `--font-body` | pila del sistema | Cuerpo |

### 2.2 Tokens nuevos

| Token | Valor | Uso | Pantallas afectadas |
| --- | --- | --- | --- |
| `--sea-900` | `#050d1b` | Fondo profundo, viñeta, medallón VS | Global |
| `--sea-700` | `#0b1c33` | Cielo/agua lejana, placas oscuras | Global, arena |
| `--sea-500` | `#163a5c` | Capa media, banners oscuros | Global, arena |
| `--frame` | `#f5b82e` | Borde de `.game-panel` y `.game-button` | Todas |
| `--ink` | `#040a14` | Sombra dura, contorno, tinta | Todas |
| `--shadow-hard` | `5px 5px 0 var(--ink)` | Sombra de paneles y botones | Todas |
| `--hp-high` | `#6fe0a1` | Vida alta | Arena, HUD |
| `--hp-mid` | `#f5c542` | Vida media | Arena, HUD |
| `--hp-low` | `#ff5d5d` | Vida baja, derrota | Arena, HUD |
| `--energy` | `#54c8ff` | Energía y Haki | Arena, HUD |
| `--flame` | `#ff7a2f` | Fuego | VFX, etiquetas elementales |
| `--thunder` | `#ffe95c` | Rayo | VFX, etiquetas elementales |
| `--ice` | `#9fe6ff` | Hielo | VFX, etiquetas elementales |
| `--sand` | `#e2b86b` | Arena | VFX, etiquetas elementales |
| `--room` | `#b48cff` | ROOM | VFX, etiquetas elementales |
| `--violet` | `#a97bff` | Acento secundario violeta | VFX, estados |

Reglas de uso:

- El dorado es para **acción y estructura**, no para párrafos largos. Nunca dorado sobre blanco.
- Los acentos elementales (`--flame`, `--thunder`, `--ice`, `--sand`, `--room`) no sustituyen a `--danger` ni a `--ok`; se usan en etiquetas y VFX, no como único indicador de estado.
- Contraste mínimo AA: texto normal 4.5:1; texto grande e interfaz 3:1. `--muted` sobre `--sea-900` cumple; `--gold` sobre `--gold-soft` no se usa.

## 3. Tipografía

```css
--font-title: 'Trebuchet MS', 'Segoe UI Black', 'Arial Black', system-ui, sans-serif;
--font-body: 'Segoe UI', system-ui, -apple-system, Roboto, sans-serif;
```

- Sin fuentes externas ni CDN: la pila es local y funciona sin red.
- Títulos con `font-weight: 800`, `line-height` 0.98–1.15, mayúsculas solo en títulos de pantalla, kickers y nombres cortos.
- Cuerpo a 16 px mínimo en móvil; `.hint` puede bajar a 14.4 px (0.9 rem).
- Números de HP, energía y estadísticas con `font-variant-numeric: tabular-nums` cuando sea posible.
- `.game-kicker` usa `letter-spacing: 0.2em` y `text-transform: uppercase`.
- El cambio de `--font-title` afecta a menú, títulos de página, nombres de tarjetas, HUD y resultados. Revisar desbordes a 360 px antes de aprobar una pantalla.

## 4. Composición y fondos

### 4.1 Capas de un escenario

```text
capa 0  cielo / mar / gradiente
capa 1  silueta lejana (montañas, islas, barcos)
capa 2  arquitectura media (murallas, coliseo, coral)
capa 3  suelo / arena / agua
capa 4  primer plano (rocas, ramas, cuerdas)
capa 5  partículas y VFX (opcional, sobre el fondo)
capa 6  personajes
capa 7  HUD
```

- Lienzo `1600 × 900` (16:9), `object-fit: cover`.
- Zona central relativamente limpia: aproximadamente `x 420–1180`, `y 260–720`. Ahí van luchadores, números de daño y HUD.
- Detalle y contraste suben hacia los bordes; las capas medias se mantienen bajas para no competir con los personajes.
- Sin texto incrustado, sin botones falsos, sin URLs externas.
- Peso objetivo < 120 KB por SVG. Los escenarios actuales pesan entre 2.4 KB y 9.6 KB.
- El suelo visual debe coincidir con el anclaje de los sprites (pie en la franja inferior).

### 4.2 Escenarios disponibles

| ID | Archivo | Estado | Motivo |
| --- | --- | --- | --- |
| `marineford` | `backgrounds/marineford.svg` | Definitivo (versión actual) | Fortaleza costera, mar agitado, murallas y patíbulo |
| `dressrosa` | `backgrounds/dressrosa.svg` | Definitivo (versión actual) | Coliseo, arcos, arena dorada y mar |
| `wano` | `backgrounds/wano.svg` | Definitivo (versión actual) | Cerezos, faroles, castillo y montaña al atardecer |
| `gyojin` | `backgrounds/gyojin.svg` | Definitivo (versión actual) | Arrecife, burbujas, coral y rayos de luz |
| `baratie` | `backgrounds/baratie.svg` | Definitivo (versión actual) | Cubierta de madera y restaurante barco |
| `isla` | `backgrounds/isla.svg` | Provisional heredado | Isla tropical al atardecer |
| `arena` | `backgrounds/arena.svg` | Provisional heredado | Desierto |
| `cielo` | `backgrounds/cielo.svg` | Provisional heredado | Islas del cielo |

La integración en `battle-stage.ts` (`STAGE_IDS`, `STAGE_LABELS`, `stageImage`) **no está hecha** en este cambio. La realiza `frontend-angular`; hasta entonces solo `isla`, `arena` y `cielo` se eligen en batalla.

## 5. Primitivas globales

Estas clases viven en `frontend/src/styles.css` y no sustituyen a las existentes. `.panel`, `.btn`, `.tag` y `.alert` siguen funcionando sin cambios de nombre.

### 5.1 `.game-shell` y `.game-shell--narrow`

Contenedor de pantalla con profundidad, ancho máximo y separación vertical.

```css
.game-shell {
  width: min(100% - 1.5rem, 1280px);
  margin-inline: auto;
  padding-block: clamp(1rem, 3vw, 2.25rem) 3rem;
  display: grid;
  gap: clamp(0.85rem, 2.4vw, 1.4rem);
  isolation: isolate;
}
.game-shell--narrow { width: min(100% - 1.5rem, 720px); }
```

- Usar `.game-shell` en menú, selección, arena, salas y estadísticas.
- Usar `.game-shell--narrow` en login, perfil y formularios.

### 5.2 `.game-panel`

Marco de juego con borde dorado, línea interior, placa de esquina y sombra dura.

```css
.game-panel {
  border: 2px solid var(--frame);
  border-radius: 12px;
  padding: clamp(0.85rem, 2.6vw, 1.25rem);
  background: radial-gradient(circle at 100% 0%, rgba(245,184,46,.1), transparent 16rem),
              linear-gradient(165deg, rgba(22,35,62,.97), rgba(8,18,33,.98));
  box-shadow: var(--shadow-hard);
}
```

- `::before`: línea interior a 5 px con `rgba(245,184,46,.18)`.
- `::after`: triángulo dorado de 2.4 rem en la esquina superior derecha.
- `.game-panel--dense` reduce padding y separación para HUD y listas.
- `.game-panel__title` usa `--gold-soft` y `--font-title`.

### 5.3 `.game-kicker` y `.game-title`

- `.game-kicker`: mayúsculas, 0.72–0.82 rem, `letter-spacing: 0.2em`, raya dorada de 1.7 rem a la izquierda.
- `.game-title`: `clamp(2rem, 6.5vw, 3.6rem)`, mayúsculas, `text-shadow: 0 4px 0 var(--ink), 0 0 28px rgba(245,184,46,.22)`.
- `.game-title--gold` para títulos de resultado; `.game-title__accent` para el subtítulo de marca.

### 5.4 `.game-button`

Comparte la base de `.btn` mediante selectores agrupados: no duplica comportamiento ni estados.

```html
<button class="game-button">Jugar</button>
<a class="game-button game-button--ghost">Personajes</a>
```

- `min-height: 46px`, borde 2 px, sombra `--shadow-hard`.
- Variantes: `.game-button--ghost`, `.game-button--danger`, `.game-button--block`.
- Estados `:hover`, `:active`, `:disabled` y `:focus-visible` heredados de la base.
- Para pantallas existentes se puede seguir usando `.btn`; no mezclar ambas en la misma fila salvo que se busque énfasis.

### 5.5 `.game-banner`

Cartel diagonal para turno, modo, victoria o derrota.

```html
<p class="game-banner game-banner--dark"><span>Turno 3 · Tu turno</span></p>
```

- `transform: skewX(-8deg)`; el contenido directo se endereza con `> *`.
- Variantes: `--dark`, `--win`, `--loss`.
- El texto debe seguir siendo legible sin el color (incluye la palabra «Victoria», «Derrota», «Turno»).

### 5.6 `.game-chip`

Etiqueta compacta con marca romboidal `::before`. Variantes: `--ok`, `--warn`, `--danger`, `--energy`, `--locked`.

- La forma (rombo) y el borde diferenciado evitan depender solo del color.
- Altura mínima 1.6 rem; no usar para párrafos.

### 5.7 `.game-stat`

Dato numérico de HUD o resultado.

```html
<div class="game-stat">
  <span class="game-stat__label">Victorias</span>
  <span class="game-stat__value">12</span>
</div>
```

- Fondo oscuro, borde `--line`, valor en `--gold-soft` con `--font-title`.
- `--ok` y `--danger` modifican el valor; el texto de la etiqueta sigue explicando el dato.

### 5.8 `.game-meter`

Barra con umbrales. El ancho se controla con la variable local `--meter-value`.

```html
<div class="game-meter game-meter--low" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="22" aria-valuetext="22 de 100">
  <span class="game-meter__fill" style="--meter-value: 22%"></span>
</div>
```

- Altura 14 px, borde 2 px `--ink`, fondo `#050b16`.
- Umbrales: `--high` (`--hp-high`), `--mid` (`--hp-mid`), `--low` (`--hp-low`), `--energy` (`--energy`).
- Marcas verticales cada 22 px en `::after`: la lectura no depende solo del color.
- Añadir siempre texto numérico o `aria-valuetext`; el color no es la única señal.
- La transición es de 480 ms y se reduce con `prefers-reduced-motion` por la regla global.

### 5.9 `.game-vs`

Medallón hexagonal para versus de salas y selección.

```html
<p class="game-vs" aria-hidden="true">VS</p>
```

- Texto real «VS», nunca emoji. 52–72 px, borde dorado simulado con `filter: drop-shadow`.
- Acompañar de nombres de jugador en texto, no solo del medallón.

### 5.10 `.game-grid`

Rejilla responsive `auto-fit` con mínimo de 220 px (`--tight` 150 px, `--wide` 300 px). Evita scroll horizontal por `min(100%, …)`.

## 6. Recetas por pantalla

Los wireframes son textuales; la implementación corresponde a `game-ui-designer` con apoyo de `frontend-angular`.

### 6.1 Menú (`/`)

```text
[header global]
[game-shell]
  [game-kicker] GRAND LINE · COMBATE POR TURNOS
  [game-title] ONE PIECE / BATTLE ARENA
  [estado compacto: chip servidor + chip sesión]
  [game-button--block] JUGAR            ← acción principal
  [game-grid 2 col] PERSONAJES · ESTADÍSTICAS
  [fila] PERFIL / INICIAR SESIÓN
  [fondo marino con horizonte y viñeta]
```

- La acción principal va antes que el estado secundario.
- El estado del servidor no debe ocupar el primer panel a tamaño completo; usar `.game-chip`.
- No mostrar «Cerrar sesión» con el mismo peso que «Jugar».

### 6.2 Selección (`/characters`, `/play/local`)

- Rejilla de retratos 2 columnas a 360 px, 3 a 600 px, 4 a 900 px.
- Tarjeta seleccionada: borde dorado + escala 1.02 + placa de nombre; no solo cambio de color.
- Bloqueada: candado visual, borde discontinuo y texto «Gana N batallas».
- Detalle: panel lateral con retrato, arquetipo, fruta, Haki, stats y habilidades.
- No recortar cabezas, sombreros ni cuernos: `object-fit: contain` o recorte controlado por `object-position`.

### 6.3 Arena (`/play/local/battle`, `/play/wifi`, `/play/online`)

- Escenario a sangre con los nuevos SVG cuando `battle-stage.ts` esté integrado.
- Rival arriba a la derecha, propio abajo a la izquierda; HUD en placas semitransparentes.
- HP con umbral y número; energía en cian; turno con texto, borde y pulso.
- Menú de acciones con coste de energía visible y motivo de deshabilitado.
- Registro breve con `aria-live="polite"`; historial completo en panel secundario.
- Resultado superpuesto con `.game-banner--win` / `--loss` y acción siguiente real.

### 6.4 Login (`/login`)

- Explicar Google OAuth y que no se guardan contraseñas.
- Estado `503 GOOGLE_NOT_CONFIGURED`: mensaje claro con qué configurar, sin simular login.
- Nunca mostrar un formulario falso de usuario/contraseña.

### 6.5 Perfil (`/profile`) y estadísticas (`/stats`)

- Identidad en placa, progreso local y online separados visualmente.
- Números grandes con `.game-stat`; historial con `.game-chip` para resultado.
- Estados vacíos honestos: «Todavía no hay partidas registradas».
- No mezclar datos locales y de cuenta en la misma tabla sin etiquetarlos.

### 6.6 Salas (`/play/wifi`, `/play/online`)

- Código de sala en placa grande, copiable y legible (`clamp(1.8rem, 8vw, 2.6rem)`).
- Dos tarjetas de jugador con `.game-vs` entre ellas.
- Estado «Listo», «Sin preparar», «Conectado», «Reconectando» con texto y forma, no solo color.
- Crear/unirse/cancelar con feedback inmediato.

## 7. Estados y accesibilidad

- **Foco visible:** `:focus-visible` global con `outline: 2px solid var(--gold)` y `outline-offset: 2px`. No eliminarlo.
- **Táctil:** mínimo 44 × 44 px en botones, enlaces de navegación y controles.
- **Contraste:** AA. El dorado sobre azul oscuro cumple; no usar `--gold` como texto sobre `--gold-soft`.
- **Estados sin color:** texto, borde, forma o marca (rombo, candado, borde discontinuo, pulso).
- **Movimiento reducido:** la regla global de `prefers-reduced-motion` reduce animaciones y transiciones; los componentes de arena ya desactivan sus animaciones.
- **Responsive:** comprobar 360 px y 1280 px; sin scroll horizontal; HUD compacto en móvil.
- **Semántica:** `role="meter"` con `aria-valuemin`, `aria-valuemax`, `aria-valuenow`, `aria-valuetext`; diálogos `role="dialog"` con `aria-modal="true"` y foco atrapado; registro `aria-live="polite"`.

## 8. Gobernanza

- `frontend/src/styles.css` es compartido. Los tokens nuevos se añaden una sola vez y se documentan aquí.
- No renombrar ni eliminar tokens existentes. No eliminar `.btn`, `.panel`, `.tag` ni `.alert`.
- Los componentes de pantalla viven en `frontend/src/app/pages/`; los compartidos en `frontend/src/app/shared/components/`.
- La arena compartida (`battle-arena/`) se coordina con `game-ui-designer` y `combat-animation`.
- Los escenarios van en `frontend/public/assets/backgrounds/`; los personajes en `frontend/public/assets/characters/`.
- `frontend/scripts/generate-assets.mjs` es una herramienta de autoría, no se ejecuta en build. Si se ejecuta, reescribe los 12 retratos y los 3 fondos heredados; no borra los 5 escenarios nuevos.

## 9. Checklist de aprobación

1. La pantalla se reconoce como videojuego de anime en menos de 2 segundos.
2. Usa tokens globales; los colores sueltos están justificados y documentados.
3. Jerarquía: acción principal > secundaria > informativa.
4. Personajes completos, sin deformación ni recortes accidentales.
5. Estados normal/hover/foco/deshabilitado/bloqueado/victoria/derrota distinguibles sin depender solo del color.
6. Funciona a 360 px y a 1280 px; sin scroll horizontal.
7. `prefers-reduced-motion` desactiva o reduce animaciones.
8. `npm --prefix frontend run build` pasa sin errores.
