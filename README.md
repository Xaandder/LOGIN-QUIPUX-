# One Piece: Battle Arena

Juego web de combate 1 contra 1 por turnos inspirado en One Piece. Incluye 12 personajes, Frutas del Diablo, Haki, estados alterados, una arena 2D, modo contra CPU, Wi-Fi local y online con cuentas.

> Proyecto de aficionados sin ánimo de lucro. One Piece pertenece a Eiichiro Oda y Shueisha. Las ilustraciones son SVG propios y no son arte oficial.

---

## Estado

| Modo | Estado | Requisitos |
| --- | --- | --- |
| Contra CPU | Funcional | Ninguno |
| Wi-Fi local | Funcional | Backend en la misma red |
| Online con cuentas | Implementado | PostgreSQL + Supabase Auth |
| Login con Google | Implementado | Supabase Auth configurado |

---

## Características principales

- 12 personajes: 4 iniciales y 8 desbloqueables por victorias.
- Combate por turnos con ataque básico, dos especiales y definitiva.
- HP, energía, ataque, defensa, velocidad, frutas, Haki y estados alterados.
- IA con tres dificultades: Fácil, Normal y Difícil.
- Arena 2D con sprites de cuerpo completo, VFX y 8 escenarios.
- Progreso local contra CPU separado del progreso online.
- Salas privadas por código, matchmaking y reconexión.
- Servidor autoritativo: el cliente nunca calcula daño ni resultados.
- Perfil, estadísticas e historial guardados en PostgreSQL.
- Fondos temáticos por sección y selector de escenario.

---

## Tecnologías

| Parte | Stack |
| --- | --- |
| Frontend | Angular 22, TypeScript, HTML y CSS puro, Socket.IO Client |
| Backend | Node.js 24, TypeScript, Express 5, Socket.IO 4 |
| Base de datos | PostgreSQL + Prisma 7 |
| Autenticación | Supabase Auth + Google OAuth |
| Núcleo compartido | `shared/`: personajes, motor, validación y progresión |
| Pruebas | Vitest + PostgreSQL embebido |

---

## Estructura

```text
one-piece-battle-arena/
├── shared/                  Motor, datos de personajes y progresión
├── backend/                 API REST, Socket.IO, Prisma y autenticación
│   ├── prisma/              Esquema y migraciones
│   └── scripts/dev-local.mjs Arranca PostgreSQL local + backend
├── frontend/                Aplicación Angular
│   └── public/assets/       Retratos, sprites y escenarios SVG
└── docs/                    Arquitectura, balance e informes
```

---

## Requisitos

- **Node.js 24** o superior.
- **npm 12** o superior.
- Un navegador moderno.
- PostgreSQL solo si quieres perfil/online con base externa.
- Credenciales de Supabase solo si quieres login con Google.

---

## Instalación

El proyecto usa `shared` como paquete local. Instala en este orden:

```bash
cd shared
npm install

cd ../backend
npm install

cd ../frontend
npm install
```

---

## Opción A · Solo jugar contra CPU

No requiere PostgreSQL, Supabase ni cuenta.

### 1. Arrancar backend

```bash
cd backend
npm run dev
```

### 2. Arrancar frontend

```bash
cd frontend
npm start
```

Abre:

```text
http://localhost:4200
```

> Para el modo CPU no necesitas login. El perfil y el online no estarán disponibles sin base de datos y Supabase.

---

## Opción B · Desarrollo completo con PostgreSQL local

El backend incluye un PostgreSQL embebido para desarrollo. Se ejecuta en el puerto `5433` y no necesita Docker ni instalar PostgreSQL.

### 1. Configurar Supabase en el backend

Copia el archivo de ejemplo:

```bash
cd backend
cp .env.example .env
```

En Windows:

```powershell
copy .env.example .env
```

Rellena en `backend/.env`:

```env
NODE_ENV=development
PORT=3000
CORS_ORIGIN=http://localhost:4200
FRONTEND_URL=http://localhost:4200

DATABASE_URL="postgresql://usuario:password@localhost:5432/one_piece_battle_arena?schema=public"
JWT_SECRET=un-secreto-largo-y-aleatorio

SUPABASE_URL=https://TU-PROYECTO.supabase.co
SUPABASE_PUBLISHABLE_KEY=TU_PUBLISHABLE_KEY
```

> `DATABASE_URL` puede quedar con cualquier valor: `dev:local` lo sustituye por el PostgreSQL embebido.

### 2. Arrancar PostgreSQL local + backend

Desde la raíz:

```bash
npm run dev:backend:local
```

Este comando:

- Inicializa PostgreSQL local si es la primera vez.
- Aplica las migraciones.
- Arranca el backend apuntando a esa base.
- Sincroniza los 12 personajes.

### 3. Arrancar frontend

En otra terminal:

```bash
npm run dev:frontend
```

Abre:

```text
http://localhost:4200
```

Los datos de usuarios, perfiles y partidas se guardan en el PostgreSQL local.

---

## Opción C · PostgreSQL externo o Supabase Database

Si quieres usar una base gestionada:

1. Crea una base PostgreSQL.
2. Pon la cadena en `backend/.env`:

```env
DATABASE_URL="postgresql://usuario:password@host:5432/one_piece_battle_arena?schema=public"
```

Para Supabase con Session Pooler suele ser:

```env
DATABASE_URL="postgresql://postgres.TU-REF:TU-PASSWORD@aws-0-REGION.pooler.supabase.com:5432/postgres?schema=public&uselibpqcompat=true&sslmode=require"
```

3. Aplica migraciones y seed:

```bash
cd backend
npm run db:migrate
npm run db:seed
```

4. Arranca backend y frontend:

```bash
npm run dev:backend
npm run dev:frontend
```

> Si usas una contraseña con `%`, `@`, `#`, `:` o `/`, debes codificarla en la URL. `%` se escribe `%25`.

---

## Configurar login con Google

### 1. Crear credenciales en Google Cloud

1. Crea un proyecto en [Google Cloud Console](https://console.cloud.google.com/).
2. Habilita Google Identity Services.
3. Configura la pantalla de consentimiento OAuth.
4. Crea un **ID de cliente OAuth** de tipo **Aplicación web**.
5. Añade como URI de redirección autorizada:

```text
https://TU-PROYECTO.supabase.co/auth/v1/callback
```

### 2. Configurar Supabase

1. Crea un proyecto en [Supabase](https://supabase.com).
2. Ve a **Authentication → Providers → Google**.
3. Activa Google y pega el Client ID y Client Secret.
4. Ve a **Authentication → URL Configuration**.
5. Configura:

```text
Site URL: http://localhost:4200
Redirect URL: http://localhost:4200/auth/callback
```

Para otro dispositivo en LAN añade también:

```text
http://TU-IP-LOCAL:4200/auth/callback
```

### 3. Configurar Angular

En `frontend/src/environments/environment.ts`:

```ts
export const environment = {
  apiUrl: '',
  apiPort: 3000,
  supabaseUrl: 'https://TU-PROYECTO.supabase.co',
  supabasePublishableKey: 'TU_PUBLISHABLE_KEY',
};
```

La publishable key es pública. Nunca pongas aquí el Client Secret de Google ni una service role key.

---

## Acceso desde otro dispositivo en la misma red

### 1. Arrancar backend local

```bash
npm run dev:backend:local
```

El script permite automáticamente orígenes como `http://TU-IP:4200`.

### 2. Arrancar frontend en LAN

```bash
npm run dev:frontend:lan
```

### 3. Abrir desde el otro dispositivo

Averigua la IPv4 de tu PC:

```powershell
ipconfig
```

Abre:

```text
http://TU-IP:4200
```

Ejemplo:

```text
http://192.168.1.10:4200
```

Si no carga, permite los puertos en el firewall de Windows:

```powershell
New-NetFirewallRule -DisplayName "OBP Frontend 4200" -Direction Inbound -Protocol TCP -LocalPort 4200 -Action Allow
New-NetFirewallRule -DisplayName "OBP Backend 3000" -Direction Inbound -Protocol TCP -LocalPort 3000 -Action Allow
```

---

## Scripts

Desde la raíz:

| Comando | Función |
| --- | --- |
| `npm run dev:backend` | Backend con la base indicada en `.env` |
| `npm run dev:backend:local` | PostgreSQL local + backend |
| `npm run dev:frontend` | Angular en localhost |
| `npm run dev:frontend:lan` | Angular accesible desde la red |
| `npm test` | Pruebas de shared, backend y frontend |
| `npm run build` | Build de producción completo |
| `npm run db:migrate` | Aplica migraciones |
| `npm run db:seed` | Carga los 12 personajes |

---

## Pruebas y build

```bash
npm test
npm run build
```

Resultado actual:

- Shared: **52 pruebas**.
- Backend: **251 pruebas + 1 expected fail documentado**.
- Frontend: **85 pruebas**.
- Total: **388 pruebas pasan + 1 expected fail**.

---

## Variables de entorno del backend

| Variable | Obligatoria | Uso |
| --- | --- | --- |
| `PORT` | No | Puerto del backend, por defecto `3000` |
| `CORS_ORIGIN` | Sí en LAN/producción | Orígenes del frontend separados por coma |
| `FRONTEND_URL` | Recomendada | URL del frontend para redirecciones |
| `DATABASE_URL` | Online/perfil | Conexión PostgreSQL |
| `JWT_SECRET` | Sí | Firma de la cookie de sesión |
| `SUPABASE_URL` | Login | URL del proyecto Supabase |
| `SUPABASE_PUBLISHABLE_KEY` | Login | Publishable key de Supabase |
| `GOOGLE_CLIENT_ID` | Solo fallback | OAuth directo sin Supabase |
| `GOOGLE_CLIENT_SECRET` | Solo fallback | OAuth directo sin Supabase |
| `GOOGLE_REDIRECT_URI` | Solo fallback | Callback del backend |

No subas `backend/.env` al repositorio.

---

## Problemas comunes

### El botón de Google está deshabilitado

Revisa:

```bash
curl http://localhost:3000/api/auth/status
```

Debe mostrar:

```json
{ "supabaseConfigured": true }
```

Si no, faltan `SUPABASE_URL` o `SUPABASE_PUBLISHABLE_KEY` en `backend/.env`, o el backend no se reinició.

### `28P01 password authentication failed`

La contraseña de PostgreSQL no coincide. Si usas Supabase, resetea la contraseña de la base de datos, no la de tu cuenta.

### `SELF_SIGNED_CERT_IN_CHAIN`

En Supabase con Session Pooler añade a la URL:

```text
&uselibpqcompat=true&sslmode=require
```

### `redirect_uri_mismatch`

Revisa la redirect URL de Supabase y la URI autorizada de Google Cloud.

### El login funciona pero el perfil da error

El backend no puede guardar en PostgreSQL. Ejecuta:

```bash
npm run db:migrate
npm run db:seed
```

---

## Arte y recursos

Todos los recursos son locales:

- 12 retratos: `frontend/public/assets/characters/<id>.svg`
- 12 sprites de arena: `frontend/public/assets/characters/<id>-battle.svg`
- 8 fondos: `frontend/public/assets/backgrounds/*.svg`

Son SVG provisionales propios. Para reemplazarlos, conserva los nombres y proporciones.

---

## Seguridad

- Las acciones, daño, energía y resultados se calculan en el backend.
- La cookie de sesión es `httpOnly` y `SameSite=Lax`.
- Los secretos viven solo en `backend/.env`.
- Las recompensas son idempotentes: una partida cuenta una sola vez.
- No se aceptan identidades enviadas por el cliente.

---

## Documentación adicional

- [`docs/arquitectura.md`](docs/arquitectura.md)
- [`docs/design/balance-combate.md`](docs/design/balance-combate.md)
- [`docs/informe-actualizacion.md`](docs/informe-actualizacion.md)
