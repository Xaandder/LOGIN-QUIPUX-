---
description: "Autenticación y seguridad para One Piece: Battle Arena (Google OAuth 2.0 con OpenID Connect, JWT, sesiones, protección de endpoints y de Socket.IO, gestión de secretos). Cárgala al diseñar o revisar login, permisos o protección de la API. Aún no hay autenticación implementada."
---

# Authentication and security

Usa esta skill para cualquier trabajo de autenticación, sesiones, permisos o secretos. Ahora mismo el proyecto **no tiene autenticación**: esta skill define cómo debe implementarse cuando el orquestador lo pida. No implementes nada de esto antes de esa orden.

## Principios

1. **Mínimo privilegio**: cada endpoint y evento declara quién puede usarlo.
2. **Nada de secretos en el repositorio**: ni en código, ni en `README.md`, ni en logs, ni en el informe.
3. **Validar en el servidor**: el cliente nunca decide su identidad ni sus permisos.
4. **Defensa en profundidad**: CORS restrictivo, cookies seguras, límites de frecuencia y cabeceras HTTP.

## Google OAuth 2.0 con OpenID Connect

Flujo recomendado: **Authorization Code con PKCE**, en el backend.

1. El frontend pide `GET /api/auth/google`. El backend genera `state` y `nonce` aleatorios y un `code_verifier` PKCE, los guarda en una cookie `httpOnly` de corta duración y redirige a Google.
2. Scopes mínimos: `openid email profile`.
3. Google redirige a `GET /api/auth/google/callback?code=...&state=...`. El backend comprueba que `state` coincide con la cookie y elimina la cookie temporal.
4. El backend intercambia el `code` por tokens en el servidor, usando el `client_secret` de una variable de entorno.
5. Verifica el `id_token`: firma (claves públicas de Google), `iss` (`https://accounts.google.com` o `accounts.google.com`), `aud` (tu client ID), `exp` y `nonce`. Puedes usar la librería `google-auth-library` si el orquestador la aprueba, verificando su versión y documentación antes de instalarla.
6. Crea o actualiza el usuario en la base de datos (ver `database-management`) usando el `sub` de Google como identificador externo. No uses el email como clave primaria.

No almacenes el `access_token` de Google salvo que una función lo necesite. No devuelvas tokens de Google al frontend.

## Sesión propia con JWT

- Tras el login, el backend emite su propio JWT de **corta duración** (por ejemplo 15 minutos) firmado con un secreto fuerte (`JWT_SECRET`, mínimo 32 bytes aleatorios) o con un par de claves asimétricas.
- Claims mínimos: `sub` (ID interno del usuario), `iat`, `exp`. Nunca incluyas email, nombres ni datos de juego sensibles.
- Para renovar la sesión, usa un **refresh token opaco** de larga duración: guárdalo en base de datos solo como hash, rótalo en cada uso y revócalo al cerrar sesión.
- Almacenamiento: cookie `httpOnly`, `Secure` (en HTTPS) y `SameSite=Lax` (o `Strict` si no hay flujos entre sitios). **No guardes JWT en `localStorage`**.
- Cierra sesión borrando la cookie y revocando el refresh token en servidor.

```ts
res.cookie('access_token', token, {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  maxAge: 15 * 60 * 1000,
});
```

## Protección de endpoints

- Middleware `requireAuth` en Express: lee la cookie, verifica el JWT, comprueba `exp` y adjunta `req.user = { id }`. Responde `401` si falta o no es válido.
- Autorización por recurso: verifica que el usuario es dueño o participante antes de devolver o modificar datos (por ejemplo, solo un jugador de una partida puede enviar su acción). Responde `403` si no lo es.
- No reveles si un recurso existe a quien no tiene permiso: en ese caso devuelve `404`.
- Valida los parámetros y el cuerpo de cada petición antes de usarlos.

## Socket.IO

- Autentica el handshake con un middleware:

```ts
io.use((socket, next) => {
  const token = socket.handshake.auth?.token;
  const user = verifySessionToken(token);
  if (!user) return next(new Error('UNAUTHORIZED'));
  socket.data.userId = user.id;
  next();
});
```

- La identidad de un socket sale de `socket.data.userId`, nunca de lo que envía el cliente en el payload.
- Si el token caduca durante una partida, desconecta o pide renovación; no dejes sockets autenticados indefinidamente.

## CORS, cabeceras y CSRF

- CORS: lista blanca de orígenes desde `CORS_ORIGIN`. Nunca `origin: '*'` combinado con `credentials: true`.
- Cabeceras: usa `helmet` si el orquestador lo aprueba como dependencia.
- CSRF: con cookies y peticiones que cambian estado (`POST`, `PUT`, `DELETE`), valida además la cabecera `Origin` o usa un token CSRF. `SameSite=Lax` mitiga, no sustituye.
- Límite de frecuencia en login, refresh y acciones de juego (`express-rate-limit` u otra solución aprobada).

## Gestión de secretos

- Variables en `backend/.env` (no versionado; ya está en `backend/.gitignore`).
- `backend/.env.example` solo contiene nombres y valores de ejemplo, por ejemplo `GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com`.
- Nunca imprimas tokens, contraseñas ni `client_secret` en logs. Registra solo el ID de usuario y el tipo de error.
- Si un secreto se expone, considéralo comprometido: rótalo y repórtalo al usuario.
- Ningún agente lee `.env` ni copia secretos a informes. Trabaja con nombres de variables.

## Errores que no debes cometer

- Confiar en `userId` enviado por el cliente.
- Guardar JWT en `localStorage` o en la URL.
- Usar `jwt.decode` en lugar de `jwt.verify`.
- Aceptar `alg: none` o no fijar el algoritmo esperado al verificar.
- Mensajes de error que revelan si un email existe o detalles internos.

## Checklist antes de informar

1. Login con `state`, `nonce` y PKCE verificados.
2. `id_token` verificado (firma, `iss`, `aud`, `exp`, `nonce`).
3. JWT de corta duración en cookie `httpOnly`; refresh token hasheado y rotado.
4. Endpoints y eventos protegidos, con comprobación de permisos.
5. CORS con lista blanca y sin secretos en el repositorio.
6. Pruebas: acceso sin token (401), token manipulado (401), recurso ajeno (403/404).
