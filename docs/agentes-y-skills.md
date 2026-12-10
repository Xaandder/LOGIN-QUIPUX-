# Agentes y skills de OpenCode

Este documento explica el equipo de agentes y las skills que se usan para desarrollar **One Piece: Battle Arena** con OpenCode.

Todo está configurado en el proyecto y se carga automáticamente al abrir OpenCode desde la carpeta `one-piece-battle-arena/`.

## Archivos de configuración

```text
one-piece-battle-arena/
├── opencode.jsonc                      Agente por defecto y permisos globales
└── .opencode/
    ├── agents/                         Un archivo Markdown por agente
    │   ├── orchestrator.md
    │   ├── frontend-angular.md
    │   ├── backend-engineer.md
    │   ├── game-designer.md
    │   ├── multiplayer-engineer.md
    │   ├── qa-security.md
    │   ├── visual-director.md
    │   ├── character-artist.md
    │   ├── combat-animation.md
    │   └── game-ui-designer.md
    └── skills/                         Una carpeta por skill con SKILL.md
        ├── angular-development/
        ├── ui-game-design/
        ├── turn-based-combat/
        ├── one-piece-catalog/
        ├── socketio-multiplayer/
        ├── authentication-security/
        ├── database-management/
        ├── testing-quality/
        ├── game-art-direction/
        ├── 2d-character-sprites/
        ├── 2d-combat-animation/
        ├── anime-game-interface/
        └── game-backgrounds-and-vfx/
```

Formato usado (según la documentación oficial de OpenCode V2):

- **Agentes**: frontmatter con `description`, `mode`, `color` y `permissions` (lista de reglas `action`, `resource`, `effect`). El cuerpo del Markdown es el prompt del agente.
- **Skills**: `SKILL.md` con `name` y `description`. El ID de la skill es el nombre de su carpeta.
- **Permisos**: reglas ordenadas; gana la última regla que coincide.

## Verificación de la instalación

Desde `one-piece-battle-arena/`:

```bash
opencode debug agents      # lista los agentes cargados, con su prompt y permisos
opencode debug config      # muestra qué archivos de configuración se han cargado
```

Dentro de OpenCode, `/agents` (o `Ctrl+X` y luego `A`) muestra los agentes disponibles.

Para comprobar una skill, pide al agente que la cargue, por ejemplo: `Usa la herramienta skill con el id testing-quality`.

## Agentes

| Agente | Modo | Responsabilidad | Puede editar | Puede delegar |
| ------ | ---- | --------------- | ------------ | ------------- |
| `orchestrator` | `primary` (por defecto) | Coordina el proyecto, reparte tareas, mantiene la arquitectura y comprueba la integración | Todo el proyecto (con las reglas de coordinación de abajo) | Sí: los 9 especialistas y `explore` |
| `frontend-angular` | `subagent` | Angular, TypeScript, HTML, CSS, componentes standalone, rutas, servicios, responsive y animaciones | `frontend/*` salvo `frontend/src/app/core/realtime/*` | No |
| `backend-engineer` | `subagent` | Node.js, Express, API REST, validaciones, PostgreSQL, Prisma, Google OAuth y JWT | `backend/*` salvo `backend/src/realtime/*` | No |
| `game-designer` | `subagent` | Personajes, estadísticas, habilidades, frutas del Diablo, Haki, tipos, estados alterados y equilibrio | Solo `docs/design/*` | No |
| `visual-director` | `subagent` | Identidad visual, paleta, tipografía, escenarios y coherencia entre pantallas | `docs/design/visual/*`, `frontend/src/styles.css`, `frontend/public/assets/_preview.html` y `frontend/public/assets/backgrounds/*` | No |
| `character-artist` | `subagent` | Retratos, sprites, escalado, orientación, anclajes y recursos provisionales | `frontend/public/assets/characters/*`, `frontend/scripts/generate-assets.mjs` y el inventario visual | No |
| `combat-animation` | `subagent` | Animaciones, impacto, retroceso y VFX de la arena sincronizados con el motor | `frontend/src/app/shared/components/battle-arena/*`, `frontend/src/app/core/game/combat-*`, `frontend/public/assets/vfx/*` y `local-battle.css` | No |
| `game-ui-designer` | `subagent` | Menús, HUD, login, perfil, estadísticas y salas: markup, CSS y presentación | `frontend/src/app/pages/*` y `frontend/src/app/shared/*`; no auth ni realtime | No |
| `multiplayer-engineer` | `subagent` | Socket.IO, salas, Wi-Fi local, online, matchmaking, sincronización, turnos en red y reconexión | `backend/src/realtime/*` y `frontend/src/app/core/realtime/*` | No |
| `qa-security` | `subagent` | Pruebas, detección de errores, validación de movimientos, seguridad, permisos y comprobación de compilación | Solo archivos de prueba (`*.spec.ts`, `*.test.ts`, `*/tests/*`) | No |

Además existe el agente `explore` (incluido en OpenCode) para búsquedas de solo lectura, que el orquestador sí puede lanzar. El agente `general` (incluido en OpenCode) no puede lanzarlo el orquestador, porque la regla `subagent` lo deniega: tiene acceso amplio y evitaría los límites de cada especialista.

## Cómo invocar cada agente

### Agente principal

`orchestrator` es el agente por defecto (`default_agent` en `opencode.jsonc`). Al abrir OpenCode desde el proyecto, ya está activo.

Para cambiar de agente dentro de la sesión: `/agents`, `Ctrl+X` y luego `A`, o `Shift+Tab` para ciclar entre agentes.

### Subagentes

Los especialistas se ejecutan en sesiones hijas con contexto propio. Hay dos formas de usarlos:

1. **Pedirlo en lenguaje natural**, nombrando al especialista:

   ```text
   Usa el subagente backend-engineer para añadir el endpoint GET /api/version con el número de versión del paquete.
   ```

2. **Dejar que el orquestador decida**: al recibir una tarea especializada, el orquestador lanza al subagente adecuado con la herramienta `subagent`.

Un encargo bien formado incluye: objetivo, archivos permitidos, skills que debe cargar, criterios de aceptación y comprobaciones que debe ejecutar. El orquestador se encarga de escribirlo así.

Un subagente solo informa cuando termina su trabajo. Si su tarea requiere un permiso que está en `ask`, OpenCode te pedirá la decisión a ti.

## Skills

| Skill | Cuándo se usa | Agentes que la cargan |
| ----- | ------------- | --------------------- |
| `angular-development` | Componentes, servicios, rutas, estado y organización del frontend | `frontend-angular`, `qa-security` |
| `ui-game-design` | Menús, escenarios, combate estilo Pokémon, estética One Piece, responsive y accesibilidad | `frontend-angular`, `game-designer` |
| `turn-based-combat` | Motor de combate, daño, energía, habilidades, turnos y estados alterados | `backend-engineer`, `game-designer`, `multiplayer-engineer`, `qa-security` |
| `one-piece-catalog` | Datos fieles del universo: personajes, frutas del Diablo, Haki y técnicas | `backend-engineer`, `game-designer` |
| `socketio-multiplayer` | Eventos, salas, matchmaking, sincronización, desconexiones y reconexión | `multiplayer-engineer` |
| `authentication-security` | Google OAuth, OpenID Connect, JWT, sesiones y protección de endpoints | `backend-engineer`, `qa-security` |
| `database-management` | PostgreSQL, Prisma, modelos, relaciones, migraciones y persistencia | `backend-engineer` |
| `testing-quality` | Pruebas unitarias, de integración, depuración y verificación | `qa-security`, y todos los agentes para comprobar su trabajo |
| `game-art-direction` | Identidad visual, paleta, tipografía, composición y coherencia entre pantallas | `visual-director`, `character-artist`, `game-ui-designer` |
| `2d-character-sprites` | Retratos, sprites, lienzo, escalado, orientación, anclajes y estados visuales | `character-artist`, `visual-director` |
| `2d-combat-animation` | Eventos del motor, impacto, retroceso, VFX, tiempos, capas y rendimiento | `combat-animation`, `visual-director` |
| `anime-game-interface` | HUD, menús, selección, componentes, barras, turnos, responsive y accesibilidad | `game-ui-designer`, `visual-director`, `frontend-angular` |
| `game-backgrounds-and-vfx` | Escenarios, capas, profundidad, fuego, rayo, arena, cortes, ROOM y optimización | `visual-director`, `combat-animation`, `character-artist` |

### Cómo se usan

- OpenCode anuncia las skills al modelo por nombre y descripción. El contenido completo solo se carga cuando se necesita.
- Un agente la carga con la herramienta `skill` y el ID exacto. Por ejemplo `skill` con `id: "angular-development"`.
- Tú también puedes cargarla mencionándola en el mensaje como `@angular-development`.
- Las skills contienen instrucciones, no solo descripciones: reglas, plantillas de código, procedimientos y checklists.

### Nomenclatura solicitada vs. IDs instalados

Para no duplicar agentes ni skills con la misma responsabilidad, se reutilizan los IDs ya verificados. La equivalencia es:

| Nombre solicitado | ID instalado | Estado |
| ----------------- | ------------ | ------ |
| `visual-director` | `visual-director` | Creado |
| `2d-game-artist` | `character-artist` | Cubierto por el mismo rol |
| `combat-animator` | `combat-animation` | Cubierto por el mismo rol |
| `game-ui-designer` | `game-ui-designer` | Creado |
| `2d-art-direction` (skill) | `game-art-direction` | Cubierta por la misma skill |
| `character-sprites` (skill) | `2d-character-sprites` | Cubierta por la misma skill |
| `combat-animation` (skill) | `2d-combat-animation` | Cubierta por la misma skill |
| `fighting-game-ui` (skill) | `anime-game-interface` | Cubierta por la misma skill |
| — | `game-backgrounds-and-vfx` | Skill adicional para escenarios y VFX |

No se crean archivos alias porque OpenCode los trataría como agentes o skills distintos y volvería a existir duplicación. Si en el futuro se prefiere la nomenclatura nueva, hay que renombrar los archivos y actualizar `orchestrator.md` y esta tabla en el mismo cambio.

## Qué delega el orquestador y qué hace él

| Delegar en un especialista | Hacer el orquestador |
| -------------------------- | -------------------- |
| Implementar componentes, rutas, servicios o CSS | Decidir qué se hace y en qué orden |
| Implementar endpoints, validaciones, Prisma o autenticación | Cambios triviales (un texto, una línea de configuración) |
| Diseñar reglas de combate o datos de personajes (`game-designer`) | Definir el alcance y los archivos de cada encargo |
| Definir paleta, tipografía y coherencia visual (`visual-director`) | Coordinar archivos compartidos |
| Crear retratos, sprites y assets provisionales (`character-artist`) | Comprobar la integración entre módulos |
| Animar la arena y los impactos (`combat-animation`) | Verificar la compilación y los resultados antes de informar |
| Rediseñar menús, HUD, login, perfil y salas (`game-ui-designer`) | Aprobar o rechazar el resultado visual |
| Implementar eventos o salas de Socket.IO | Decidir qué se hace y en qué orden |
| Escribir pruebas, revisar seguridad o validar movimientos | Comprobar que el motor y la auth no cambiaron |
| Búsquedas amplias de código (`explore`) | |

No se usan varios agentes para modificar el mismo archivo a la vez. Las carpetas de tiempo real tienen un único responsable (`multiplayer-engineer`).

### Flujo visual (en secuencia)

1. **`visual-director`** audita las pantallas y fija tokens, paleta, tipografía y criterios. Escribe en `docs/design/visual/` y, si hace falta, en `frontend/src/styles.css`.
2. **`character-artist`** produce o revisa retratos y sprites en `frontend/public/assets/characters/` y actualiza el inventario.
3. **`game-ui-designer`** rediseña el markup y CSS de menús, selección, login, perfil, estadísticas y salas.
4. **`combat-animation`** añade entrada, ataque, impacto, estados y VFX a la arena, con el HUD ya maquetado.
5. **`frontend-angular`** conecta la lógica, rutas, servicios y el estado real del motor cuando el cambio lo requiera.
6. **`qa-security`** ejecuta pruebas, build y regresión de motor/auth.

`game-ui-designer` y `frontend-angular` comparten `frontend/src/app/pages/`: el primero es dueño de la presentación; el segundo, de la lógica. La arena compartida (`shared/components/battle-arena/`) se modifica por turnos entre `game-ui-designer` y `combat-animation`.

## Permisos y seguridad

Reglas globales (`opencode.jsonc`):

- **Secretos**: ningún agente puede leer ni modificar `.env` ni variantes como `.env.local`. `.env.example` sí se puede leer y editar.
- **Shell**: por defecto pide confirmación. Están permitidos sin preguntar: `npm run *`, `npm test *`, `npx ng *`, `npx tsc *`, y los comandos de solo lectura de Git (`git status`, `git diff`, `git log`).
- **Operaciones destructivas bloqueadas**: `rm`, `del`, `rmdir`, `Remove-Item`, `git push`, `git reset --hard`, `git clean` y `npm publish`.
- **Fuera del proyecto**: el acceso a directorios externos pide confirmación.

Reglas por agente:

- Los especialistas solo pueden editar su carpeta y no pueden lanzar subagentes.
- `qa-security` solo puede editar archivos de prueba: es un agente de revisión, no de modificación.
- `game-designer` solo escribe en `docs/design/`; `visual-director`, en `docs/design/visual/`.
- `visual-director` solo toca además `frontend/src/styles.css`, `frontend/public/assets/_preview.html` y `frontend/public/assets/backgrounds/`.
- `character-artist` solo toca `frontend/public/assets/characters/` y `frontend/scripts/generate-assets.mjs`.
- `combat-animation` solo toca la arena compartida, `frontend/src/app/core/game/combat-*`, `frontend/public/assets/vfx/` y el CSS de la batalla local.
- `game-ui-designer` no puede editar `frontend/src/app/core/auth/` ni `frontend/src/app/core/realtime/`.
- Ningún agente visual toca `shared/`, `backend/`, el motor, las estadísticas, la autenticación ni la persistencia.
- Ningún agente puede editar `.opencode/` salvo el orquestador.

Los permisos de OpenCode no son una sandbox del sistema operativo. Son reglas de la herramienta: un comando puede tener efectos que el analizador no detecte. Por eso las operaciones destructivas siguen requiriendo tu confirmación.

## Reglas de trabajo para el equipo

1. Antes de delegar, el orquestador define los archivos que tocará cada agente.
2. Los cambios en archivos compartidos (`app.routes.ts`, `app.config.ts`, `backend/src/index.ts`, `package.json`, `README.md`) se coordinan con el orquestador.
3. Ningún agente declara una tarea terminada sin ejecutar y reportar sus comprobaciones.
4. Las decisiones de arquitectura (Angular standalone con CSS puro, Express con Socket.IO, PostgreSQL con Prisma, Google OAuth con JWT) no cambian sin consultar al usuario.
5. Ningún agente publica código, sube cambios a un repositorio remoto ni maneja credenciales reales.

## Limitaciones de la versión instalada

Versión verificada: OpenCode v2.4.5.

- **Ubicación**: los agentes y las skills del proyecto solo se cargan cuando OpenCode se abre dentro de `one-piece-battle-arena/` (o una subcarpeta). Abrirlo en la carpeta padre `One piece Batltle arena` no las carga. Esto se comprobó: la herramienta `skill` falla desde la carpeta padre y funciona desde el proyecto.
- **Listado de skills**: no hay un subcomando de la CLI que liste las skills. La forma de comprobarlas es cargarlas con la herramienta `skill`. `opencode debug agents` sí lista los agentes.
- **Modelo**: los agentes no tienen modelo propio configurado y heredan el de la sesión. Si quieres que un especialista use otro modelo, configúralo en su frontmatter con `model`.
- **Profundidad de subagentes**: por defecto un subagente no puede lanzar otros subagentes (`subagent_depth` es 1). La delegación es de un solo nivel: el orquestador delega y los especialistas informan.
- **Aprobaciones**: si una regla está en `ask`, la decisión la toma el usuario, también cuando la acción la pide un subagente.
- **Campos no usados**: no se usan `tools`, `temperature`, `prompt` ni `maxSteps` porque son campos heredados de V1 o no aplicables en V2. Tampoco se usa `request` porque el runner de V2 aún no lo envía a los modelos.
- **Agente `build`**: sigue disponible como agente primario de OpenCode, sin las restricciones de los agentes del proyecto. Úsalo solo si lo necesitas; las reglas globales (secretos y comandos destructivos) se le aplican igualmente.
