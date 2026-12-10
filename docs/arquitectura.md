# Arquitectura de One Piece: Battle Arena

Este documento define los contratos entre módulos. Cualquier cambio en una interfaz listada aquí debe coordinarse con el orquestador.

## Módulos y propiedad de archivos

| Carpeta | Contenido | Responsable |
| ------- | --------- | ----------- |
| `shared/` | Motor de combate, datos de personajes, progresión, contratos REST y Socket.IO | Orquestador |
| `backend/src/` (excepto `realtime/`) | Express, configuración, autenticación, REST, Prisma, persistencia | `backend-engineer` |
| `backend/src/realtime/` | Socket.IO, salas, emparejamiento, partidas en curso | `multiplayer-engineer` |
| `backend/prisma/` | Esquema y migraciones PostgreSQL | `backend-engineer` |
| `frontend/` (excepto `core/realtime/`) | Angular: pantallas, componentes, servicios HTTP y de juego local | `frontend-angular` |
| `frontend/src/app/core/realtime/` | Cliente Socket.IO | `multiplayer-engineer` |
| `docs/design/` | Reglas y verificación de canon | `game-designer` |

`shared/` se compila antes que backend y frontend (`npm run build:shared`).

## Módulos compartidos (`@obp/shared`)

- `CHARACTERS`, `getCharacter(id)`, `listCharacters()`: catálogo de 12 personajes.
- `PROGRESSION`, `getUnlockedCharacterIds(wins)`, `getNextUnlock(wins)`, `getRequiredWins(id)`: progresión.
- `createBattle(players, seed)`, `getLegalActions(state, seat)`, `applyAction(state, seat, action)`, `forfeit(state, seat, reason)`, `toPublicState(state)`: motor de combate puro. `applyAction` no modifica el estado original y lanza `BattleError` con `code` si la acción no es válida.
- `isBattleAction(value)`, `isRoomCode(value)`, `sanitizeDisplayName(value, fallback)`: validación de entradas no confiables.
- Tipos de protocolo: `protocol.ts` (Socket.IO) y `api.ts` (REST).

## Variables de entorno (backend)

Definidas en `backend/.env` (no versionado). Ejemplo en `backend/.env.example`.

| Variable | Obligatoria | Descripción |
| -------- | ----------- | ----------- |
| `PORT` | No (3000) | Puerto HTTP y Socket.IO |
| `CORS_ORIGINS` | No (`http://localhost:4200`) | Orígenes separados por coma |
| `FRONTEND_URL` | No (`http://localhost:4200`) | Redirecciones tras el login |
| `DATABASE_URL` | Sí para online | Cadena PostgreSQL |
| `JWT_SECRET` | Sí para sesiones | Mínimo 32 caracteres |
| `SUPABASE_URL` | Sí para login | URL del proyecto Supabase |
| `SUPABASE_PUBLISHABLE_KEY` | Sí para login | Publishable/anon key; es pública |
| `GOOGLE_CLIENT_ID` | Solo fallback legado | Credencial de Google (no versionada) |
| `GOOGLE_CLIENT_SECRET` | Solo fallback legado | Credencial de Google (no versionada) |
| `GOOGLE_REDIRECT_URI` | Solo fallback legado | Ej.: `http://localhost:3000/api/auth/google/callback` |

Supabase es el proveedor de identidad principal. Si faltan `SUPABASE_URL` o `SUPABASE_PUBLISHABLE_KEY`, el bridge responde `503 SUPABASE_NOT_CONFIGURED`; el OAuth propio de Google solo se usa como fallback si Supabase no está configurado. No se usa `SUPABASE_SECRET_KEY`.

## API REST (backend)

Todas las rutas empiezan por `/api`. Las respuestas siguen los tipos de `shared/src/api.ts`.

| Método | Ruta | Auth | Respuesta |
| ------ | ---- | ---- | --------- |
| GET | `/api/health` | No | `HealthResponse` |
| GET | `/api/characters` | No | `CharactersResponse` (incluye `requiredWins`) |
| GET | `/api/auth/status` | No | `{ googleConfigured: boolean, supabaseConfigured: boolean, authenticated: boolean }` |
| POST | `/api/auth/supabase` | Bearer Supabase | 200 `MeResponse` + cookie `obp_session`; 401 `INVALID_SUPABASE_TOKEN`; 503 `SUPABASE_NOT_CONFIGURED` / `PERSISTENCE_NOT_CONFIGURED` |
| GET | `/api/auth/google/login` | No | Fallback legado: 302 a Google; con Supabase activo, 503 `SUPABASE_AUTH_ENABLED` |
| GET | `/api/auth/google/callback` | No | Fallback legado: 302 a `FRONTEND_URL/menu` con cookie; en error, 302 a `FRONTEND_URL/login?error=...` |
| POST | `/api/auth/logout` | Sí | 204 y borra la cookie |
| GET | `/api/me` | Sí | `MeResponse`, 401 si no hay sesión |
| GET | `/api/me/matches` | Sí | `MatchHistoryResponse` |

- `requireAuth` acepta `Authorization: Bearer <access_token>` de Supabase (validado contra `GET ${SUPABASE_URL}/auth/v1/user`) o la cookie propia `obp_session`.
- Cookie de sesión: `obp_session`, `HttpOnly`, `SameSite=Lax`, `Secure` solo en producción, caducidad 24 horas.
- El bridge de Supabase crea/recupera el usuario de Prisma por `supabaseUserId` → email → `googleSub` y conserva el progreso. La migración `20261207000000_add_supabase_user_id` es aditiva.
- Los errores usan `ApiError` (`{ error, message }`) y nunca exponen trazas.
- Límite de peticiones: por IP, ventana de 60 s y máximo 120 peticiones (configurable en `backend/src/config.ts`).

## Funciones exportadas por el backend para realtime

Implementadas por `backend-engineer`, usadas por `multiplayer-engineer`:

- `backend/src/auth/session.ts`
  - `getSessionUserId(cookieHeader: string | undefined): string | null`
- `backend/src/auth/supabase.ts`
  - `readBearerToken(header: string | undefined): string | null`
  - `verifySupabaseAccessToken(token: string): Promise<SupabaseIdentity | null>`
- `backend/src/persistence/matches.ts`
  - `createOnlineMatch(input: { matchId: string; seed: number; participants: { userId: string; seat: 0 | 1; characterId: string }[] }): Promise<void>`
  - `finishOnlineMatch(input: { matchId: string; winnerSeat: 0 | 1 | null; reason: 'ko' | 'timeout' | 'surrender' | 'disconnect' }): Promise<boolean>` — devuelve `true` solo la primera vez (idempotente, evita duplicar recompensas).
- `backend/src/persistence/progression.ts`
  - `getUnlockedCharacterIdsForUser(userId: string): Promise<string[]>`

Si `DATABASE_URL` no está configurada, las funciones de persistencia lanzan `PersistenceUnavailableError`; el realtime debe seguir funcionando para Wi-Fi y no online.

## Inicialización del realtime

`backend/src/realtime/index.ts` exporta:

```ts
export function initRealtime(httpServer: import('node:http').Server, options: { corsOrigins: string[] }): import('socket.io').Server;
```

`backend/src/index.ts` (propiedad de `backend-engineer`) lo llama al arrancar. `multiplayer-engineer` no edita `index.ts`.

## Socket.IO

Eventos y payloads: `shared/src/protocol.ts`. Resumen:

- Cliente → servidor: `room:create`, `room:join`, `room:rejoin`, `room:select-character`, `room:ready`, `room:start`, `room:leave`, `battle:action`, `matchmaking:join`, `matchmaking:cancel`. Todos usan ack `Ack<T>`.
- Servidor → cliente: `server:welcome`, `room:state`, `room:closed`, `battle:state`, `matchmaking:status`, `error:game`.
- El modo online exige la cookie `obp_session` en el handshake (`getSessionUserId`). El bridge de Supabase deja esa cookie; no se acepta `handshake.auth.token` en esta fase.
- Wi-Fi no exige cuenta: se identifica al jugador con `sessionToken`.

## Cliente Socket.IO (frontend)

`frontend/src/app/core/realtime/game-socket.service.ts` (propiedad de `multiplayer-engineer`) expone:

- Señales de solo lectura: `connected`, `room` (`RoomView | null`), `battle` (`BattleSnapshot | null`), `matchmaking` (`MatchmakingStatus`), `error` (`GameError | null`), `closed` (`string | null`).
- Métodos que devuelven `Promise<Ack<T>>`: `createRoom`, `joinRoom`, `selectCharacter`, `setReady`, `startBattle`, `leaveRoom`, `sendAction`, `joinMatchmaking`, `cancelMatchmaking`.
- `connect(mode: 'wifi' | 'online'): Promise<void>` y `disconnect(): void`. Mantiene un token de sesión de sala en `sessionStorage` y reintenta `room:rejoin` al reconectar.

## Servicios del frontend

- `core/api/api.service.ts`: `get<T>(path)`, `post<T>(path, body?)` y `postWithBearer<T>(path, token, body?)` con `withCredentials` y `environment.apiUrl`.
- `core/auth/supabase.service.ts`: cliente de Supabase Auth con import dinámico; `isConfigured`, `signInWithGoogle(redirectTo)`, `getAccessToken()`, `signOut()`.
- `core/auth/auth.service.ts`: `refresh()`, `ensureSession()`, `loginWithGoogle(returnUrl?)`, `completeSupabaseLogin()`, `logout()`, `me()`, `status()`, `server()`, `sessionError()`; canjea el token de Supabase por la cookie propia y conserva `returnUrl` seguro.
- `pages/auth-callback`: completa el login, consume `returnUrl` y navega a `/menu` o `/login?error=auth_failed`.
- `core/auth/auth.guard.ts`: protege `/profile` y el modo online, y guarda `returnUrl` antes de redirigir a `/login`.
- `core/progress/local-progress.service.ts`: progreso local en `localStorage` (clave `obp.localProgress.v1`, formato v2) con `recordBattle(battleId, winnerSeat, characters)`. Guarda victorias, derrotas, empates e historial desde la perspectiva del Jugador 1, migra datos v1 y no cuenta dos veces la misma batalla. Solo las victorias desbloquean personajes.
- `core/game/local-battle.service.ts`: envuelve el motor de `@obp/shared` para el modo local.

## Reglas de seguridad transversales

- El cliente nunca envía daño, vida, energía ni resultados: solo intenciones (`BattleAction`).
- El servidor valida forma con `isBattleAction` y estado con el motor.
- Ningún secreto va al frontend ni al repositorio.
- Un jugador no puede estar en dos salas o en una sala y en la cola de emparejamiento a la vez.
