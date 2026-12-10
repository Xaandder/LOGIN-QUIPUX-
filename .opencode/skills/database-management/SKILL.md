---
description: "Persistencia de One Piece: Battle Arena con PostgreSQL y Prisma (modelos, relaciones, migraciones, seeds, transacciones e índices). Cárgala al diseñar o cambiar el esquema de datos. Aún no hay base de datos configurada."
---

# Database management

Usa esta skill para cualquier trabajo con PostgreSQL y Prisma. Ahora mismo el proyecto **no tiene base de datos**. Configúrala solo cuando el orquestador lo pida. Responsable: `backend-engineer`.

## Antes de empezar

1. Confirma la versión de Prisma que se va a instalar y consulta su documentación oficial para la versión concreta. Prisma ha cambiado la configuración del generador, del datasource y de los drivers entre versiones; no copies ejemplos antiguos sin verificarlos.
2. Comprueba la versión instalada con `npx prisma --version` dentro de `backend/`.
3. Pide al orquestador que apruebe las dependencias nuevas (`prisma`, `@prisma/client` y el driver de PostgreSQL si la versión lo requiere).

## Configuración local

- PostgreSQL local (instalación nativa o contenedor). Documenta en el `README.md` cómo levantarla, pero sin credenciales reales.
- La conexión va en `DATABASE_URL`, definida en `backend/.env` (no versionado).
- `backend/.env.example` contiene solo un ejemplo con marcadores: `DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/one_piece_battle_arena"`.
- Nunca ejecutes migraciones contra una base de datos que no sea la de desarrollo sin confirmación explícita.

## Organización

```text
backend/
├── prisma/
│   ├── schema.prisma      Modelos y datasource
│   ├── migrations/        Migraciones generadas (no editar a mano las ya aplicadas)
│   └── seed.ts            Datos iniciales del catálogo (idempotente)
└── src/
    └── persistence/       Repositorios o funciones de acceso a datos
```

Crea `backend/src/persistence/` solo cuando haya un modelo que usar.

## Diseño de modelos

Entidades previstas (confirmar con `game-designer` y el orquestador antes de crearlas):

| Modelo | Tipo | Notas |
| ------ | ---- | ----- |
| `User` | Datos de jugador | Identificador externo de Google, nombre visible, fechas |
| `Character` | Catálogo | Datos canónicos y de juego, sin datos de usuario |
| `DevilFruit` | Catálogo | Categoría como `enum` |
| `Skill` | Catálogo | Coste, potencia, prioridad, enfriamiento |
| `Team` | Datos de usuario | Pertenece a un `User` |
| `TeamMember` | Tabla de unión | Relación M:N entre `Team` y `Character` con `position` |
| `Match` | Datos de partida | Estado como `enum`, jugadores, ganador |
| `MatchEvent` | Registro | Eventos de combate en orden (`sequence`) |
| `RefreshToken` | Seguridad | Solo hash del token, expiración, revocación |

Reglas de diseño:

- Separa catálogo (inmutable en runtime) de datos de usuario (mutables).
- Usa `enum` de Prisma para estados cerrados (`MatchStatus`, `FruitCategory`).
- Las relaciones M:N con datos propios (posición, orden) usan modelo de unión explícito.
- Claves primarias: `String @id @default(uuid())` o `cuid()`, según la versión de Prisma. No uses IDs secuenciales expuestos en la API.
- Añade `createdAt DateTime @default(now())` y `updatedAt DateTime @updatedAt` en modelos de usuario y partida.
- Claves naturales únicas: `@unique` en `email` o en el identificador externo de Google, y `slug` en catálogos.

Ejemplo orientativo (verifica la sintaxis de tu versión de Prisma):

```prisma
enum MatchStatus {
  WAITING
  IN_PROGRESS
  FINISHED
}

model Match {
  id        String      @id @default(uuid())
  status    MatchStatus @default(WAITING)
  createdAt DateTime    @default(now())
  updatedAt DateTime    @updatedAt
  events    MatchEvent[]
}
```

## Índices

- Crea `@@index` en claves foráneas usadas para buscar (por ejemplo `Team.userId`, `MatchEvent.matchId`).
- Añade índices compuestos solo para consultas reales que lo necesiten. Documenta por qué.

## Migraciones

- Desarrollo: `npx prisma migrate dev --name descripcion-corta` dentro de `backend/`. Revisa el SQL generado antes de aceptarlo.
- Producción o entornos compartidos: `npx prisma migrate deploy`.
- No uses `prisma db push` en entornos compartidos ni para cambios que deban quedar versionados.
- No edites una migración que ya se aplicó. Crea una nueva.
- Revisa cada migración por pérdida de datos (columnas eliminadas, tipos cambiados, `NOT NULL` sin valor por defecto).
- Valida el esquema con `npx prisma validate` y genera el cliente con `npx prisma generate` después de cada cambio.

## Seeds

- `prisma/seed.ts` inserta el catálogo de personajes, frutas y habilidades.
- Debe ser **idempotente**: usa `upsert` por `slug` o `id` estable. Ejecutarlo dos veces no duplica datos.
- Carga los datos desde archivos versionados (JSON o TypeScript tipado) que haya revisado `one-piece-catalog`.

## Acceso a datos

- Usa `prisma.$transaction` para escrituras que deben ser atómicas (por ejemplo, guardar el resultado de una partida y las estadísticas del jugador).
- Selecciona solo los campos necesarios (`select`) en endpoints públicos. No devuelvas modelos completos con datos internos.
- Traduce errores de Prisma a códigos HTTP en la capa de rutas:
  - `P2002` (violación de unicidad) → `409`.
  - `P2025` (registro no encontrado) → `404`.
- Nunca construyas consultas concatenando texto del usuario. Usa siempre el cliente de Prisma o parámetros.

## Pruebas

- Usa una base de datos separada para pruebas (`DATABASE_URL` de test en un `.env.test` no versionado o variable de entorno del proceso).
- Limpia las tablas entre pruebas en un orden que respete las claves foráneas, o usa transacciones de prueba.
- Prueba las migraciones en una base vacía antes de darlas por buenas.

## Checklist antes de informar

1. `npx prisma validate` sin errores.
2. Migración generada, revisada y aplicada en desarrollo con `migrate dev`.
3. `npx prisma generate` ejecutado y el backend compila con `npm run build`.
4. Seed idempotente: se ejecuta dos veces sin duplicados.
5. Ninguna credencial real en el repositorio ni en el informe.
