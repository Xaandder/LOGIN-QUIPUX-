---
description: "Pruebas unitarias, de integración, depuración y verificación de One Piece: Battle Arena (Vitest en frontend y backend, pruebas del motor de combate y de Socket.IO, reproducción de errores y evidencias). Cárgala antes de escribir pruebas, depurar un fallo o verificar que una tarea está terminada."
---

# Testing and quality

Usa esta skill para escribir pruebas, depurar y verificar cualquier tarea. Responsable principal: `qa-security`. Los demás agentes la usan para comprobar su propio trabajo.

## Regla de oro

**No declares una tarea terminada sin ejecutar la comprobación y citar su resultado real.** Un "debería funcionar" no es una verificación. Si no puedes ejecutar una comprobación, dilo explícitamente.

## Herramientas del proyecto

| Ámbito | Herramienta | Estado |
| ------ | ----------- | ------ |
| Frontend | Vitest mediante `ng test` (configuración por defecto de Angular 22) | Instalado |
| Backend | Vitest | Pendiente. Instálalo solo cuando haya una prueba que escribir, con aprobación del orquestador |
| Integración HTTP | `supertest` o `fetch` contra `createApp()` sin `listen` | Pendiente |
| Socket.IO | `socket.io-client` contra un servidor de prueba | `socket.io-client` ya instalado en el frontend |

Antes de instalar una herramienta de prueba, confirma su versión compatible con Node 24 y con TypeScript del proyecto.

## Comandos

```bash
# Raíz
npm run build               # compila backend y frontend
npm run test:frontend       # pruebas de Angular sin modo watch

# Frontend
cd frontend && npm test -- --watch=false

# Backend (cuando existan pruebas)
cd backend && npm test
```

## Estructura de pruebas

- Frontend: archivo `*.spec.ts` junto al código que prueba (`home.spec.ts` junto a `home.ts`).
- Backend: `*.test.ts` junto al código, o carpetas `tests/` por módulo para pruebas de integración.
- Un archivo de pruebas por unidad. Nombres descriptivos en español, por ejemplo `calcula daño mínimo de 1 cuando la efectividad es mayor que 0`.

## Pruebas unitarias

- Prueba funciones puras directamente: entradas, salida esperada, sin mocks de red ni de base de datos.
- Patrón **Arrange, Act, Assert**. Una idea de comportamiento por prueba.
- Casos a cubrir: valores normales, límites (0, máximo, negativo), entradas inválidas y casos de error.
- Azar: inyecta un generador con semilla o un valor fijo. Nunca dependas de `Math.random()` en una prueba.
- Tiempo: usa temporizadores simulados (`vi.useFakeTimers()` en Vitest) para cooldowns, deadlines y reconexión.

## Pruebas de componentes Angular

```ts
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

it('muestra el estado del backend', async () => {
  TestBed.configureTestingModule({
    imports: [Home],
    providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
  });
  const http = TestBed.inject(HttpTestingController);
  const fixture = TestBed.createComponent(Home);
  fixture.detectChanges();

  http.expectOne('http://localhost:3000/api/health').flush({ status: 'ok', service: 'x', timestamp: 'y' });
  fixture.detectChanges();

  expect(fixture.nativeElement.textContent).toContain('ok');
});
```

- Usa `HttpTestingController` para controlar respuestas HTTP. No hagas llamadas reales en pruebas de componentes.
- Para `SocketService`, sustitúyelo por un doble (`{ provide: SocketService, useValue: ... }`) con signals de prueba.
- Comprueba el texto visible y el estado de los signals, no detalles internos de implementación.

## Pruebas de integración HTTP

- Usa `createApp()` de `backend/src/app.ts` sin llamar a `listen()`, y envía peticiones de prueba.
- Casos mínimos para cada endpoint: respuesta correcta, cabeceras CORS para un origen permitido, rechazo para un origen no permitido, entrada inválida.

## Pruebas de Socket.IO

- Arranca el servidor en un puerto libre dentro de la prueba y ciérralo en `afterEach`.
- Conecta dos clientes con `socket.io-client`, ejecuta la secuencia y espera los eventos con una promesa y un límite de tiempo (nunca bucles infinitos).
- Escenarios: conexión y `server:welcome`, acción válida, acción inválida con error, desconexión de un jugador y notificación al rival.

## Depuración

Sigue este orden:

1. **Reproduce** el fallo con el mínimo de pasos. Anota el comando exacto y la salida.
2. **Lee el error completo**: el mensaje y la primera línea de tu código en la pila.
3. **Aísla**: comprueba si falla en `npm run build` (tipos), en la prueba unitaria (lógica) o en ejecución (entorno).
4. **Formula una hipótesis** y compruébala con un cambio mínimo o un log temporal. Elimina el log al terminar.
5. **Corrige la causa**, no el síntoma. Nunca tapes un error con `as any`, `try/catch` vacío ni desactivando una regla de lint.
6. **Añade una prueba de regresión** para el fallo corregido.

Para el backend, comprueba los logs del proceso. Para el frontend, usa la consola del navegador y revisa las peticiones de red.

## Verificación de una tarea

Antes de informar de una tarea terminada, ejecuta y registra:

1. `npm run build` en la raíz o en el proyecto afectado: sin errores de compilación.
2. Pruebas del proyecto afectado: todas en verde.
3. Para cambios de backend: arranque (`npm run dev` o `npm start`) y `GET /api/health` con respuesta `200`.
4. Para cambios de tiempo real: conexión de dos clientes y evento recibido por ambos.
5. Para cambios de interfaz: la pantalla afectada se carga sin errores en la consola.

Informa con este formato:

| Comprobación | Comando o acción | Resultado real |
| ------------ | ---------------- | -------------- |
| Build frontend | `npm run build` en `frontend/` | Compilación correcta / error con el mensaje |

## Señales de prueba frágil (evítalas)

- Dependencia del orden de ejecución entre pruebas.
- Puertos fijos ocupados entre ejecuciones.
- Esperas con `setTimeout` de tiempo fijo en lugar de esperar un evento.
- Pruebas que pasan porque no comprueban nada (sin aserciones).

## Checklist de calidad

1. Cada regla de combate tiene pruebas de casos normales, límites y errores.
2. Cada endpoint tiene pruebas de éxito y de error.
3. No hay pruebas que dependan de la red real, del reloj real ni del azar.
4. Los fallos se reproducen antes de corregirse.
5. El informe incluye comandos y resultados reales.
