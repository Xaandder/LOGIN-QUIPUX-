---
description: "Comunicación en tiempo real con Socket.IO para One Piece: Battle Arena (salas privadas, eventos, matchmaking, sincronización de turnos, desconexiones y reconexión, Wi-Fi local y online). Cárgala al diseñar o implementar multijugador."
---

# Socket.IO multiplayer

Usa esta skill para cualquier cambio de comunicación en tiempo real. El responsable es `multiplayer-engineer`. Versión instalada: Socket.IO 4.8.x en backend y `socket.io-client` 4.8.x en frontend. Mantén ambas versiones alineadas.

## Estado actual del proyecto

- Backend: `backend/src/realtime/socket.ts` crea el servidor con `initSocket(httpServer)`. Lo llama `backend/src/index.ts`.
- Frontend: `frontend/src/app/core/realtime/socket.service.ts` crea el cliente con `autoConnect: false` y conecta en el constructor.
- Al conectar, el servidor emite `server:welcome` con `{ socketId, message }`.
- No hay salas, autenticación ni estado de partida todavía.

## Convenciones de eventos

- Formato `dominio:accion`: `room:create`, `room:join`, `room:leave`, `battle:action`, `battle:state`, `player:disconnected`, `error:game`.
- Eventos del servidor al cliente: el estado se envía con nombre de estado (`room:state`, `battle:state`), no con nombres de acción.
- Define los tipos de payload en un único archivo compartido (por ejemplo `shared/realtime-contract.ts` o copia sincronizada), y úsalo en ambos lados. Si no hay carpeta compartida, duplica los tipos y añade un test que los compare.

```ts
export interface RoomJoinPayload {
  code: string;
  playerName: string;
  sessionToken: string;
}

export type GameErrorCode = 'ROOM_NOT_FOUND' | 'ROOM_FULL' | 'NOT_YOUR_TURN' | 'INVALID_ACTION';

export interface GameError {
  code: GameErrorCode;
  message: string;
}
```

## Peticiones con respuesta (acknowledgements)

Usa callbacks para saber si una acción fue aceptada, sin depender de un evento posterior:

```ts
// Servidor
socket.on('room:join', (payload: RoomJoinPayload, ack: (res: AckResponse) => void) => {
  const result = roomService.join(socket.id, payload);
  ack(result.ok ? { ok: true, state: result.state } : { ok: false, error: result.error });
});

// Cliente
this.socket.emit('room:join', payload, (res: AckResponse) => {
  if (!res.ok) this.lastError.set(res.error);
});
```

Siempre valida el payload en el servidor antes de usarlo: tipo, longitud y formato. Nunca confíes en que el cliente envía datos correctos.

## Salas

- Código de sala corto y no adivinable (por ejemplo 6 caracteres alfanuméricos generados con `crypto.randomInt` o equivalente).
- `socket.join(code)` al entrar y `socket.leave(code)` al salir. Emite a la sala con `io.to(code).emit(...)`.
- Una sala tiene estado propio: `waiting`, `in_battle`, `finished`. Limita el número de jugadores (2 para combate 1 contra 1).
- Solo el host puede iniciar la partida, si el diseño lo prevé.
- Limpia la sala cuando queda vacía, con un pequeño retardo para permitir reconexiones.

## Autoridad del servidor y sincronización

- El servidor guarda el estado completo de cada combate. Tras cada acción válida envía el estado resultante a los jugadores de la sala.
- Cada jugador recibe solo su información privada. El rival solo ve lo que ya se reveló en el turno.
- Usa el registro de eventos del combate (ver `turn-based-combat`) para enviar lo ocurrido en el turno; el cliente lo reproduce con animaciones.
- Numera los estados o turnos (`version` o `turn`). El cliente descarta estados con número inferior al último recibido.

## Turnos en red

1. Al inicio del turno, el servidor envía `battle:state` con `phase: 'selecting'` y un tiempo límite (`deadline`).
2. Cada jugador envía `battle:action`. El servidor registra la acción y responde con ack, pero no la revela.
3. Cuando ambos han actuado, o cuando vence el tiempo límite, el servidor resuelve el turno con las reglas de `turn-based-combat`.
4. Los temporizadores son del servidor. Si el jugador no actúa a tiempo, el servidor aplica la acción por defecto definida en diseño (por ejemplo, pasar turno).

## Desconexiones y reconexión

- Identifica al jugador con un `sessionToken` generado por el servidor y guardado en el cliente (`localStorage` solo para este token aleatorio, nunca datos sensibles). Asocia el token al jugador, no al `socket.id`.
- Activa la recuperación de estado de Socket.IO en el servidor (`connectionStateRecovery`, disponible desde Socket.IO 4.6). Confirma las opciones exactas en la documentación de la versión instalada antes de usarlas.
- Al desconectarse un jugador (`disconnect`), marca su estado como `disconnected` y emite `player:disconnected` al rival con el tiempo de gracia restante.
- Concede un tiempo de gracia (por ejemplo 60 s, definido en diseño). Si el jugador vuelve, emite `room:rejoin` con su token y el servidor le envía el estado completo. Si no vuelve, declara la victoria o aplica la regla de abandono.
- Al reconectar, el cliente repite la conexión y envía el token. No reenvíes acciones antiguas: el servidor decide qué sigue válido.

## Wi-Fi local (LAN)

- El servidor escucha en todas las interfaces (`httpServer.listen(port)` sin host restringido, que ya escucha en todas).
- Añade la IP de la red local al `CORS_ORIGIN` del backend cuando el frontend se sirva desde otro equipo. No uses `*` con credenciales.
- En el cliente, la URL del backend debe ser la IP de la máquina anfitriona, no `localhost`. Mantén esto en `environment.ts` de un entorno de pruebas, no en código fijo.

## Online (fase posterior)

- Servir siempre por HTTPS y WSS. Restringe CORS a los dominios reales.
- Valida la identidad en el handshake con un middleware `io.use(...)` que verifique el token de sesión (ver `authentication-security`). Nunca confíes en el `userId` que envíe el cliente.
- Añade límite de frecuencia a los eventos de acción para evitar spam.

## Matchmaking (fase posterior)

- Cola FIFO en servidor: `matchmaking:join` y `matchmaking:leave`.
- Al haber dos jugadores en cola, crea una sala privada, une a ambos y emite `matchmaking:found` con el código.
- Quita de la cola a un jugador que se desconecta antes de emparejarse.

## Errores

- Errores de juego: `socket.emit('error:game', { code, message })` o el campo `error` de un ack.
- Nunca dejes un evento sin respuesta si el cliente espera un ack: responde siempre `ok` o `error`.
- Escucha `connect_error` en el cliente y muestra un estado claro de conexión.

## Pruebas de integración

- Usa `socket.io-client` (ya instalado en el frontend) desde un script o desde pruebas de backend.
- Arranca el servidor en un puerto libre (`PORT=0` o un puerto reservado en la prueba) y cierra todo al terminar.
- Escenarios mínimos: crear sala, unirse, acción válida, acción inválida, desconexión y reconexión dentro del tiempo de gracia.

## Checklist antes de informar

1. Eventos nombrados `dominio:accion`, con payloads tipados en ambos lados.
2. Todas las entradas del cliente validadas en el servidor.
3. El estado se decide en el servidor y no se difunden datos ocultos.
4. Cada desconexión tiene un tratamiento definido.
5. Probado con al menos dos clientes reales (prueba automatizada o script) y resultado documentado.
