# Informe de actualización · 9 de diciembre de 2026

Actualización de **One Piece: Battle Arena** centrada, por orden, en autenticación, online, modo contra CPU y rediseño visual 2D. No se reconstruyó el proyecto: se conservaron el motor compartido, los 12 personajes, Prisma, Socket.IO, las rutas y los servicios existentes.

## 1. Funcionalidades implementadas

### Autenticación y perfil

- Se conserva el flujo Supabase Auth + Google OAuth del proyecto, con cookie propia `obp_session` y validación del access token en el backend.
- **Endurecimiento de identidad Supabase:** se exige email confirmado (`email_confirmed_at`/`confirmed_at`) y el `googleSub` se obtiene de las identidades verificadas de Google, no de `user_metadata` (editable por el usuario). Sin esa comprobación no se vincula ninguna cuenta.
- **El botón de Google se deshabilita** si el backend declara `supabaseConfigured: false`, evitando el bucle callback → 503.
- **Logout corregido:** primero revoca en el servidor; si la red falla, conserva la sesión local en lugar de aparentar un cierre que no ocurrió.
- Perfil y estadísticas siguen leyendo de PostgreSQL (`/api/me`, `/api/me/matches`). El progreso local de CPU no se mezcla con la cuenta online.

### Juego online

- Se conservan las salas privadas por código, el matchmaking FIFO, la autoridad del servidor, la reconexión de 60 s, los límites de frecuencia y la persistencia idempotente de recompensas.
- **Corrección de UI:** al desconectarse el socket se limpia el estado «buscando partida», porque el servidor ya ha sacado al jugador de la cola.
- La pantalla de sala usa sprites de cuerpo completo y la selección de personajes mantiene los bloqueos de cuenta.

### Modo contra CPU

- El antiguo modo de dos jugadores en el mismo dispositivo se sustituyó por **jugador contra CPU**.
- Nueva IA en `shared/src/engine/ai.ts`, con tres dificultades:
  - **Fácil:** prioriza el ataque básico y gasta energía sin planificar.
  - **Normal:** usa especiales con criterio y decide bien la mayoría de turnos.
  - **Difícil:** administra energía, busca remates, valora estados y eficiencia.
- La IA solo elige entre las acciones que `getLegalActions` marca como disponibles. No modifica HP, energía, daño ni probabilidades.
- La CPU elige rival entre los personajes desbloqueados, evita el espejo cuando es posible y permite pedir otro rival.
- Recompensas locales: se mantiene `LocalProgressService`, con idempotencia por `battleId`; una batalla cuenta una sola vez.

### Rediseño visual 2D

- **Menú principal** con fondo ilustrado de Wano, sprites de personajes, botones con degradados de anime (dorado/rojo para CPU y azul/violeta para online), insignias dibujadas y accesos con acentos de color por categoría.
- **Pantalla Jugar** con tres modos diferenciados por color, insignia y arte.
- **Selección de personajes** con rejilla de retratos, marco de selección, candado textual, detalle con fruta, Haki, estadísticas y habilidades.
- **Preparación CPU** con versus de cuerpo completo, estadísticas, fruta, Haki, nombre local, dificultad y rejilla de desbloqueo.
- **Arena de combate** rediseñada:
  - Dos sprites de cuerpo completo visibles durante todo el combate.
  - HUD de HP y energía con umbrales de color, nombre, turno y estados.
  - Animaciones de entrada, ataque, retroceso, impacto y derrota/victoria.
  - Efectos por elemento y personaje: fuego, rayo, hielo, arena, ROOM, sombra, veneno y físico.
  - Indicador «La CPU está pensando» y overlay de resultado.
  - Menú de pausa real: detiene el temporizador de la CPU, permite continuar, abrir configuración, rendirse o salir.
  - Los efectos solo se disparan con eventos reales del motor (`action_used`, `hit`, `status_tick`, `status_applied`).
- **Fondo temático por apartado:** menú en Wano; Jugar en isla tropical; Online en Marineford; Wi-Fi en Baratie; Personajes en Dressrosa; Perfil en Arabasta; Estadísticas en Isla Gyojin; Login en Skypiea; Configuración en Baratie. Todos usan SVG locales y una capa oscura para mantener la legibilidad.
- **8 escenarios**: isla, Marineford, Dressrosa, Wano, Isla Gyojin, Baratie, Arabasta y Skypiea. En el modo contra CPU hay un selector con miniatura y nombre; cada escenario aplica su propio fondo local al combate.
- **Login, perfil, estadísticas y configuración** migrados a la misma identidad visual. Configuración permite nombre local, dificultad por defecto y reducción de animaciones.
- Se eliminó el emoji del ancla en la cabecera; ahora la marca es una insignia «OP» dibujada con CSS.

## 2. Archivos importantes modificados

### Núcleo compartido

- `shared/src/engine/ai.ts` (nuevo)
- `shared/src/engine/battle.ts` (`getLegalActions` acepta la vista pública)
- `shared/src/index.ts`
- `shared/tests/ai.test.ts` (nuevo)

### Backend

- `backend/src/auth/supabase.ts` (email confirmado e identidades verificadas)
- `backend/src/auth/supabase.test.ts`
- `backend/src/routes/auth-supabase.test.ts`
- `backend/src/routes/auth-supabase-no-persistence.test.ts`
- `backend/src/config.ts` (no carga el `.env` real durante las pruebas)

### Frontend

- `frontend/src/app/core/game/local-battle.service.ts`
- `frontend/src/app/core/game/character-art.ts` (nuevo)
- `frontend/src/app/core/game/battle-stage.ts`
- `frontend/src/app/core/auth/auth.service.ts`
- `frontend/src/app/core/realtime/game-socket.service.ts`
- `frontend/src/app/pages/play/local/local-setup.{ts,html,css,spec.ts}`
- `frontend/src/app/pages/play/local/local-battle.{ts,html,css}`
- `frontend/src/app/shared/components/battle-arena/battle-arena.{ts,html,css}`
- `frontend/src/app/shared/components/battle-arena/fighter-panel.{ts,html,css}`
- `frontend/src/app/shared/components/character-card/character-card.{html,css,spec.ts}`
- `frontend/src/app/pages/menu/*`, `pages/play/play.*`, `pages/characters/*`, `pages/profile/*`, `pages/stats/*`, `pages/login/*`, `pages/play/remote/remote-room.*`
- `frontend/src/app/pages/settings/*` (nuevo)
- `frontend/src/app/app.routes.ts`, `app.html`, `app.css`
- `frontend/src/styles.css`
- `frontend/angular.json` (presupuesto de CSS de componente ajustado para la arena)
- `frontend/src/app/core/auth/auth.service.spec.ts`

### Documentación

- `README.md`
- `docs/informe-actualizacion.md` (este archivo)

## 3. Pruebas ejecutadas y resultados

Comandos y resultados reales:

| Comando | Resultado |
| ------- | --------- |
| `npm --prefix shared test` | 7 archivos, **52 pruebas pasan** |
| `npm --prefix backend test` | 23 archivos, **251 pasan + 1 `expected fail` documentado** |
| `npm --prefix frontend test -- --watch=false` | 14 archivos, **85 pruebas pasan** |
| `npm --prefix frontend run build` | **Pasa**, sin warnings de presupuesto tras el ajuste |
| `npm --prefix backend run build` | **Pasa** (Prisma generate + tsc) |
| `npm --prefix shared run build` | **Pasa** |

Total: **388 pruebas pasan + 1 `expected fail`**.

Pruebas nuevas relevantes:

- `shared/tests/ai.test.ts`: decisión legal en las tres dificultades, prioridad del básico en fácil, remate barato en difícil y batalla completa CPU contra CPU.
- `frontend/src/app/core/game/local-battle.service.spec.ts`: decisión de CPU y reinicio de dificultad.
- `frontend/src/app/pages/play/local/local-setup.spec.ts`: CPU elige rival, dificultad se aplica y navegación al combate.
- `backend/src/auth/supabase.test.ts`: rechazo de email no confirmado y de `googleSub` tomado de `user_metadata`.

### Verificación en navegador (Chrome headless sobre el build de producción)

- Menú principal renderizado a 1280 px con fondo, sprites, acciones y chips.
- `/play/local` renderizado con versus, dificultad y rejilla de personajes.
- Flujo real: pulsar **Comenzar combate contra CPU** navega a `/play/local/battle`; la arena muestra ambos sprites, HUD, barras, registro y acciones.
- Se pulsó **Puñetazo** en el turno del jugador y la CPU respondió automáticamente. El registro llegó al turno 4 con HP 72/130 y 106/124, demostrando que la IA ejecuta acciones reales con el mismo motor.
- No se observaron excepciones de runtime en la consola del navegador.

## 4. ¿Google OAuth funciona realmente?

El código está completo y probado con dobles, pero **no se pudo verificar un login real con Google en este entorno**.

Estado comprobado con el backend en marcha:

```json
{ "googleConfigured": false, "supabaseConfigured": false, "authenticated": false }
```

El frontend tiene URL y publishable key de Supabase en `environment.ts`, pero el backend no tiene `SUPABASE_URL`/`SUPABASE_PUBLISHABLE_KEY` (ni las credenciales directas de Google). Además, la base de datos de este entorno rechazó la autenticación.

Para activarlo hay que rellenar en `backend/.env`:

```text
SUPABASE_URL=https://<ref>.supabase.co
SUPABASE_PUBLISHABLE_KEY=<publishable-key>
DATABASE_URL="postgresql://USUARIO:CONTRASEÑA@localhost:5432/one_piece_battle_arena?schema=public"
JWT_SECRET=<secreto-largo-y-aleatorio>
CORS_ORIGIN=http://localhost:4200
FRONTEND_URL=http://localhost:4200
```

Y en Supabase, **Authentication → Providers → Google**, el Client ID/Secret de Google Cloud, con redirect URL `http://localhost:4200/auth/callback`. Los pasos completos de Google Cloud están en el README.

No se inventaron credenciales ni se simuló un login exitoso. Mientras falten, `/login` muestra el aviso y el botón queda deshabilitado si el backend confirma que Supabase no está configurado.

## 5. ¿PostgreSQL quedó configurado?

El esquema, las migraciones, el seed, la persistencia de partidas, la idempotencia de recompensas y el historial están implementados y probados con PostgreSQL embebido en la suite. **La base de datos de este entorno no quedó operativa**: al arrancar el backend, Prisma devolvió:

```text
Authentication failed against the database server, the provided database credentials for `postgres` are not valid
```

Hay que corregir el usuario/contraseña de `DATABASE_URL` y ejecutar:

```bash
cd one-piece-battle-arena/backend
npm run db:migrate
npm run db:seed
```

## 6. ¿Se verificó una partida online real?

Se verificó una **partida real entre dos clientes Socket.IO** contra el backend en marcha:

- Sala creada con código `65K7QS`.
- Host `monkey-d-luffy`, invitado `roronoa-zoro`.
- Ambos listos, inicio del combate.
- **8 acciones resueltas**, turno 9 en ambos clientes, mismos HP, energía y combatientes.
- Una conexión en modo `online` sin sesión fue rechazada con `AUTH_REQUIRED`.

No se pudo verificar una partida **con dos cuentas autenticadas de Google** porque faltan credenciales de Supabase/Google y la base de datos de este entorno no conecta. Esa es la comprobación pendiente para considerar el online certificado de extremo a extremo.

## 7. Recursos gráficos provisionales

Todos los recursos gráficos son provisionales y locales:

- 12 retratos `frontend/public/assets/characters/<id>.svg`.
- 12 sprites de arena `frontend/public/assets/characters/<id>-battle.svg`.
- 8 fondos `frontend/public/assets/backgrounds/*.svg`.

Son SVG geométricos propios, no arte oficial ni sprites de un juego comercial. Para sustituirlos, usa el mismo nombre y mantén las proporciones (retrato 480 × 600, sprite 360 × 640 con pies en el borde inferior, fondo 1600 × 900). No hay URLs externas.

## 8. Limitaciones pendientes

- Login real con Google/Supabase sin verificar por falta de credenciales en el backend.
- PostgreSQL de este entorno con credenciales inválidas.
- Partida online con dos cuentas reales sin verificar.
- Salas y revocación de sesiones en memoria: un reinicio pierde partidas en curso y la lista de tokens revocados.
- La UI puede refrescar el perfil antes de que termine la persistencia asíncrona de recompensas; no hay evento `rewards:updated`.
- Sin timeout de turno ni TTL de salas; una sala terminada puede permanecer hasta que salga el último jugador.
- Sin E2E de navegador a 360 px en esta actualización; se mantuvieron las reglas responsive y `prefers-reduced-motion`.
- El modo online puede fallar en despliegues cross-site si el navegador bloquea cookies de terceros (`SameSite=Lax`).
- Los nombres de técnicas siguen con `canon.verified: false`; las frutas y el Haki están revisados según el proyecto.

## 9. Comandos exactos para iniciar

Desde `one-piece-battle-arena/`:

```bash
# 1. Dependencias (solo la primera vez)
cd shared && npm install
cd ../backend && npm install
cd ../frontend && npm install
cd ..

# 2. Base de datos (si se usa online/perfil)
cd backend
cp .env.example .env          # Windows: copy .env.example .env
# edita .env con DATABASE_URL, JWT_SECRET, SUPABASE_URL y SUPABASE_PUBLISHABLE_KEY
npm run db:migrate
npm run db:seed
cd ..

# 3. Desarrollo
npm run dev:backend           # terminal 1 · http://localhost:3000
npm run dev:frontend          # terminal 2 · http://localhost:4200

# 4. Pruebas
npm test

# 5. Build de producción
npm run build
```

Comprobaciones rápidas:

```bash
curl http://localhost:3000/api/health
curl http://localhost:3000/api/auth/status
```

Abre `http://localhost:4200`, elige **Jugar contra CPU** para jugar sin cuenta, o **Iniciar sesión** para el modo online cuando las credenciales estén configuradas.
